// Root Hardware — lead capture form, writes straight to Supabase (table: leads).
// Loaded as a module so we can import supabase-js from the CDN.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = 'https://anwkavzeweqbfkuxajgl.supabase.co';
const SUPABASE_KEY = 'sb_publishable_zMY8y2WodoYU3RrR13tLyQ_wqF4YtGI';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const MESSAGES = {
  sending: { pt: 'Enviando...', en: 'Sending...' },
  ok: { pt: 'Recebido! A gente te chama em breve.', en: "Got it! We'll reach out soon." },
  err: { pt: 'Não deu pra enviar agora. Tenta de novo ou chama no WhatsApp.', en: "Couldn't send right now. Try again or message us on WhatsApp." },
  missing: { pt: 'Preenche nome, serviço e um jeito de te chamar.', en: 'Fill in your name, service and a way to reach you.' },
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

      if (!name || !service || !contact_value) {
        setStatus(status, 'err', MESSAGES.missing[lang]);
        return;
      }

      submitBtn.disabled = true;
      setStatus(status, '', MESSAGES.sending[lang]);

      const { error } = await supabase.from('leads').insert({
        name: name,
        service: service,
        contact_method: contact_method,
        contact_value: contact_value,
        message: message || null,
        source_page: source_page,
      });

      submitBtn.disabled = false;

      if (error) {
        setStatus(status, 'err', MESSAGES.err[lang]);
        return;
      }

      setStatus(status, 'ok', MESSAGES.ok[lang]);
      form.reset();
    });
  });
});
