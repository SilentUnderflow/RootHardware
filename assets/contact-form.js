// Root Hardware — lead capture form. Submits through the submit-lead Edge
// Function (rate-limited by IP server-side), not a direct table insert —
// anon no longer has INSERT on public.leads at all.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = 'https://gajohipwceotdshtjrna.supabase.co';
const SUPABASE_KEY = 'sb_publishable__wk5MsnEub-WgUoCyTopug_U43D-Nml';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const MESSAGES = {
  sending: { pt: 'Enviando...', en: 'Sending...' },
  ok: { pt: 'Recebido! A gente te chama em breve.', en: "Got it! We'll reach out soon." },
  err: { pt: 'Não deu pra enviar agora. Tenta de novo ou chama no WhatsApp.', en: "Couldn't send right now. Try again or message us on WhatsApp." },
  limited: { pt: 'Muitos envios seguidos. Espera um pouco e tenta de novo.', en: 'Too many submissions in a row. Wait a bit and try again.' },
  missing: { pt: 'Preenche seu nome e um jeito de te chamar.', en: 'Fill in your name and a way to reach you.' },
};

function currentLang() {
  return document.documentElement.getAttribute('data-lang') === 'en' ? 'en' : 'pt';
}

function setStatus(el, kind, text) {
  el.textContent = text;
  el.className = 'lead-form-status' + (kind ? ' ' + kind : '');
}

document.addEventListener('DOMContentLoaded', function () {
  document.querySelectorAll('.lead-form').forEach(function (form) {
    const status = form.querySelector('.lead-form-status');
    const submitBtn = form.querySelector('button[type="submit"]');

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      const lang = currentLang();

      const name = form.querySelector('[name="name"]').value.trim();
      const service = form.querySelector('[name="service"]').value;
      const contact_method = form.querySelector('[name="contact_method"]').value;
      const contact_value = form.querySelector('[name="contact_value"]').value.trim();
      const message = form.querySelector('[name="message"]') ? form.querySelector('[name="message"]').value.trim() : '';
      const source_page = form.getAttribute('data-source-page') || window.location.pathname;

      if (!name || !contact_value) {
        setStatus(status, 'err', MESSAGES.missing[lang]);
        return;
      }

      submitBtn.disabled = true;
      setStatus(status, '', MESSAGES.sending[lang]);

      const { data, error } = await supabase.functions.invoke('submit-lead', {
        body: {
          name: name,
          service: service,
          contact_method: contact_method,
          contact_value: contact_value,
          message: message || null,
          source_page: source_page,
        },
      });

      submitBtn.disabled = false;

      if (error || !data || !data.ok) {
        const status429 = error && error.context && error.context.status === 429;
        setStatus(status, 'err', status429 ? MESSAGES.limited[lang] : MESSAGES.err[lang]);
        return;
      }

      setStatus(status, 'ok', MESSAGES.ok[lang]);
      form.reset();
    });
  });
});
