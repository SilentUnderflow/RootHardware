// Root Hardware — client checkout. Requires a logged-in session; calls the
// create-checkout-session Edge Function and redirects to Stripe.
import { supabase, requireSession, setFormStatus } from './account.js';

function currentLang() {
  return document.documentElement.getAttribute('data-lang') === 'en' ? 'en' : 'pt';
}

function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString(currentLang() === 'en' ? 'en-US' : 'pt-BR');
}

const STATUS_LABEL = {
  pendente: { pt: 'Aguardando pagamento', en: 'Awaiting payment' },
  pago: { pt: 'Pago', en: 'Paid' },
  cancelado: { pt: 'Cancelado', en: 'Canceled' },
  expirado: { pt: 'Expirado', en: 'Expired' },
};

async function loadOrders(user) {
  const list = document.getElementById('orders-list');
  const empty = document.getElementById('orders-empty');
  if (!list) return;
  const { data, error } = await supabase
    .from('orders')
    .select('id, created_at, service, amount, currency, status')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });
  if (error || !data || data.length === 0) {
    if (empty) empty.style.display = 'block';
    return;
  }
  if (empty) empty.style.display = 'none';
  const lang = currentLang();
  list.innerHTML = '';
  data.forEach(function (order) {
    const row = document.createElement('div');
    row.className = 'card';
    row.style.cssText = 'padding:16px 18px; display:flex; justify-content:space-between; align-items:center; gap:12px; margin-bottom:10px;';
    const statusLabel = (STATUS_LABEL[order.status] || { pt: order.status, en: order.status })[lang];
    row.innerHTML =
      '<div>' +
        '<div style="font-weight:600;">' + order.service + '</div>' +
        '<div style="color:var(--muted); font-size:13px;">' + formatDate(order.created_at) + ' &middot; ' + order.currency.toUpperCase() + ' ' + Number(order.amount).toFixed(2) + '</div>' +
      '</div>' +
      '<span class="tag ' + (order.status === 'pago' ? 'novo' : 'contatado') + '">' + statusLabel + '</span>';
    list.appendChild(row);
  });
}

function showReturnBanner() {
  const params = new URLSearchParams(window.location.search);
  const status = params.get('status');
  const banner = document.getElementById('checkout-banner');
  if (!banner || !status) return;
  const lang = currentLang();
  if (status === 'sucesso') {
    banner.className = 'lead-form-status ok';
    banner.textContent = lang === 'en'
      ? 'Payment confirmed! We’ll be in touch to get started.'
      : 'Pagamento confirmado! A gente já entra em contato pra começar.';
  } else if (status === 'cancelado') {
    banner.className = 'lead-form-status err';
    banner.textContent = lang === 'en'
      ? 'Checkout canceled — no charge was made.'
      : 'Pagamento cancelado — nada foi cobrado.';
  }
}

document.addEventListener('DOMContentLoaded', async function () {
  const session = await requireSession('../conta/');
  if (!session) return;

  const user = session.user;
  const whoEl = document.getElementById('account-email');
  if (whoEl) whoEl.textContent = user.email;

  showReturnBanner();
  await loadOrders(user);

  const payForm = document.getElementById('checkout-form');
  if (!payForm) return;
  const status = payForm.querySelector('.lead-form-status');
  const submitBtn = payForm.querySelector('button[type="submit"]');

  payForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    const lang = currentLang();
    const service = payForm.querySelector('input[name="service"]:checked');
    if (!service) {
      setFormStatus(status, 'err', lang === 'en' ? 'Choose a service.' : 'Escolhe um serviço.');
      return;
    }
    submitBtn.disabled = true;
    setFormStatus(status, '', lang === 'en' ? 'Preparing checkout...' : 'Preparando pagamento...');

    const { data, error } = await supabase.functions.invoke('create-checkout-session', {
      body: { service: service.value },
    });

    submitBtn.disabled = false;

    if (error || !data || !data.url) {
      setFormStatus(status, 'err', lang === 'en'
        ? "Couldn't start the payment. Try again in a moment."
        : 'Não deu pra iniciar o pagamento agora. Tenta de novo em instantes.');
      return;
    }
    window.location.href = data.url;
  });
});
