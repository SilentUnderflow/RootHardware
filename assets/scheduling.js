// Root Hardware — online scheduling for house-call hardware visits. Submits
// through the submit-appointment Edge Function (rate-limited by IP
// server-side), not a direct table insert — anon no longer has INSERT on
// public.appointments at all.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = 'https://gajohipwceotdshtjrna.supabase.co';
const SUPABASE_KEY = 'sb_publishable__wk5MsnEub-WgUoCyTopug_U43D-Nml';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const MESSAGES = {
  sending: { pt: 'Enviando...', en: 'Sending...' },
  ok: { pt: 'Agendamento recebido! A gente confirma o horário com você.', en: 'Booking received! We\'ll confirm the time with you.' },
  err: { pt: 'Não deu pra enviar agora. Tenta de novo ou chama no WhatsApp.', en: "Couldn't send right now. Try again or message us on WhatsApp." },
  limited: { pt: 'Muitos envios seguidos. Espera um pouco e tenta de novo.', en: 'Too many submissions in a row. Wait a bit and try again.' },
  missing: { pt: 'Preenche nome, data e um jeito de te chamar.', en: 'Fill in your name, date and a way to reach you.' },
};

function currentLang() {
  return document.documentElement.getAttribute('data-lang') === 'en' ? 'en' : 'pt';
}

function setStatus(el, kind, text) {
  el.textContent = text;
  el.className = 'lead-form-status' + (kind ? ' ' + kind : '');
}

document.addEventListener('DOMContentLoaded', function () {
  // set min date on any booking date input to today, so people can't pick the past
  document.querySelectorAll('.booking-form input[type="date"]').forEach(function (input) {
    const today = new Date().toISOString().split('T')[0];
    input.setAttribute('min', today);
  });

  document.querySelectorAll('.booking-form').forEach(function (form) {
    const status = form.querySelector('.lead-form-status');
    const submitBtn = form.querySelector('button[type="submit"]');

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      const lang = currentLang();

      const name = form.querySelector('[name="name"]').value.trim();
      const service = form.querySelector('[name="service"]').value;
      const preferred_date = form.querySelector('[name="preferred_date"]').value;
      const preferred_period = form.querySelector('[name="preferred_period"]').value;
      const address_area = form.querySelector('[name="address_area"]').value.trim();
      const contact_method = form.querySelector('[name="contact_method"]').value;
      const contact_value = form.querySelector('[name="contact_value"]').value.trim();
      const notes = form.querySelector('[name="notes"]') ? form.querySelector('[name="notes"]').value.trim() : '';

      if (!name || !preferred_date || !contact_value) {
        setStatus(status, 'err', MESSAGES.missing[lang]);
        return;
      }

      submitBtn.disabled = true;
      setStatus(status, '', MESSAGES.sending[lang]);

      const { data, error } = await supabase.functions.invoke('submit-appointment', {
        body: {
          name: name,
          service: service,
          preferred_date: preferred_date,
          preferred_period: preferred_period,
          address_area: address_area,
          contact_method: contact_method,
          contact_value: contact_value,
          notes: notes || null,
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
