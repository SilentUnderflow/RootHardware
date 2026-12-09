// Root Hardware — creates a Stripe Checkout session for a logged-in client.
// The price is looked up here, server-side, from PRICES — the client can
// only pick a *service name*, never an amount, so there's no way to tamper
// with what gets charged.
//
// Required secrets (set in the Supabase dashboard, Edge Functions > Secrets):
//   STRIPE_SECRET_KEY        the Stripe account's secret key (sk_live_... / sk_test_...)
// Supplied automatically by Supabase, no setup needed:
//   SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

// No custom domain yet — update this (and the Supabase Auth redirect-URL
// allowlist, and the webhook's view of things, and ALLOWED_ORIGIN below)
// once there is one.
const SITE_URL = "https://silentunderflow.github.io/RootHardware";
// Origin header browsers send is scheme+host+port only, no path.
const ALLOWED_ORIGIN = "https://silentunderflow.github.io";

// cents, in the currency given — the only prices this function will ever charge.
const PRICES: Record<string, { amount: number; currency: string; label: string }> = {
  "Landing Page": { amount: 30000, currency: "usd", label: "Landing Page — Root Hardware" },
};

// How many pending orders one user can rack up in a short window before we
// start saying no — a cheap guard against someone hammering this endpoint
// (each call also hits the Stripe API and writes a DB row).
const MAX_PENDING_PER_WINDOW = 5;
const WINDOW_MINUTES = 5;

const corsHeaders = {
  "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Vary": "Origin",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "Método não permitido." }, 405);
  }

  const STRIPE_SECRET_KEY = Deno.env.get("STRIPE_SECRET_KEY");
  if (!STRIPE_SECRET_KEY) {
    return json({ error: "Stripe ainda não está configurado neste projeto (falta STRIPE_SECRET_KEY)." }, 500);
  }

  let service: unknown;
  try {
    const body = await req.json();
    service = body?.service;
  } catch {
    return json({ error: "Corpo da requisição inválido." }, 400);
  }

  const price = typeof service === "string" ? PRICES[service] : undefined;
  if (!price) {
    return json({ error: "Serviço inválido ou ainda não disponível pra compra online." }, 400);
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return json({ error: "Não autenticado." }, 401);
  }

  // Client bound to the caller's own JWT, only to resolve who they are.
  const callerClient = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } } },
  );
  const { data: userData, error: userError } = await callerClient.auth.getUser();
  if (userError || !userData?.user) {
    return json({ error: "Não autenticado." }, 401);
  }
  const user = userData.user;

  // Service-role client to write the order row regardless of RLS.
  const adminClient = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  // Basic abuse guard: don't let one account spin up unlimited pending
  // orders (and unlimited Stripe sessions) in a short window.
  const windowStart = new Date(Date.now() - WINDOW_MINUTES * 60 * 1000).toISOString();
  const { count: pendingCount, error: countError } = await adminClient
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("status", "pendente")
    .gte("created_at", windowStart);
  if (countError) {
    console.error("pending-order count failed", countError);
  } else if ((pendingCount ?? 0) >= MAX_PENDING_PER_WINDOW) {
    return json({ error: "Muitos pedidos pendentes seguidos. Espera alguns minutos e tenta de novo." }, 429);
  }

  const { data: order, error: insertError } = await adminClient
    .from("orders")
    .insert({
      user_id: user.id,
      service,
      amount: price.amount / 100,
      currency: price.currency,
      status: "pendente",
    })
    .select("id")
    .single();

  if (insertError || !order) {
    console.error("order insert failed", insertError);
    return json({ error: "Não deu pra registrar o pedido." }, 500);
  }

  const params = new URLSearchParams();
  params.set("mode", "payment");
  params.set("success_url", `${SITE_URL}/checkout/?status=sucesso`);
  params.set("cancel_url", `${SITE_URL}/checkout/?status=cancelado`);
  params.set("customer_email", user.email ?? "");
  params.set("client_reference_id", order.id);
  params.set("metadata[order_id]", order.id);
  params.set("line_items[0][quantity]", "1");
  params.set("line_items[0][price_data][currency]", price.currency);
  params.set("line_items[0][price_data][unit_amount]", String(price.amount));
  params.set("line_items[0][price_data][product_data][name]", price.label);

  const stripeResp = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${STRIPE_SECRET_KEY}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
  });

  const session = await stripeResp.json();
  if (!stripeResp.ok) {
    console.error("stripe session creation failed", session);
    await adminClient.from("orders").update({ status: "cancelado" }).eq("id", order.id);
    return json({ error: "Não deu pra iniciar o pagamento na Stripe." }, 502);
  }

  await adminClient
    .from("orders")
    .update({ stripe_checkout_session_id: session.id })
    .eq("id", order.id);

  return json({ url: session.url });
});
