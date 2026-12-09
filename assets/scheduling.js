// Root Hardware — online scheduling for house-call hardware visits (table: appointments).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = 'https://anwkavzeweqbfkuxajgl.supabase.co';
const SUPABASE_KEY = 'sb_publishable_zMY8y2WodoYU3RrR13tLyQ_wqF4YtGI';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const MESSAGES = {
  sending: { pt: 'Enviando...', en: 'Sending...' },
  ok: { pt: 'Agendamento recebido! A gente confirma o horário com você.', en: 'Booking received! We\'ll confirm the time with you.' },
  err: { pt: 'Não deu pra enviar agora. Tenta de novo ou chama no WhatsApp.', en: "Couldn't send right now. Try again or message us on WhatsApp." },
  missing: { pt: 'Preenche nome, data, um jeito de te chamar e a cidade/bairro.', en: 'Fill in your name, date, a way to reach you, and your city/area.' },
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

      if (!name || !preferred_date || !contact_value || !address_area) {
        setStatus(status, 'err', MESSAGES.missing[lang]);
        return;
      }

      submitBtn.disabled = true;
      setStatus(status, '', MESSAGES.sending[lang]);

      const { error } = await supabase.from('appointments').insert({
        name: name,
        service: service,
        preferred_date: preferred_date,
        preferred_period: preferred_period,
        address_area: address_area,
        contact_method: contact_method,
        contact_value: contact_value,
        notes: notes || null,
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
