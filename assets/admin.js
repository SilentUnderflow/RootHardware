// Root Hardware — admin panel (leads + appointments). Moved out of an
// inline <script> so the page's CSP doesn't need 'unsafe-inline' on
// script-src — the page holding every client's contact data is the one
// most worth hardening.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabase = createClient(
  'https://gajohipwceotdshtjrna.supabase.co',
  'sb_publishable__wk5MsnEub-WgUoCyTopug_U43D-Nml'
);

const loginView = document.getElementById('login-view');
const leadsView = document.getElementById('leads-view');
const logoutBtn = document.getElementById('logout-btn');
const loginForm = document.getElementById('login-form');
const loginStatus = document.getElementById('login-status');
const tbody = document.getElementById('leads-tbody');
const emptyState = document.getElementById('empty-state');
const statTotal = document.getElementById('stat-total');
const statNovo = document.getElementById('stat-novo');

const apptTbody = document.getElementById('appointments-tbody');
const apptEmptyState = document.getElementById('appt-empty-state');
const statApptTotal = document.getElementById('stat-appt-total');
const statApptNovo = document.getElementById('stat-appt-novo');

const tabLeadsBtn = document.getElementById('tab-leads-btn');
const tabAppointmentsBtn = document.getElementById('tab-appointments-btn');
const tabLeads = document.getElementById('tab-leads');
const tabAppointments = document.getElementById('tab-appointments');

const STATUS_OPTIONS = ['novo', 'contatado', 'fechado', 'perdido'];
const PERIOD_LABELS = { manha: 'Manhã', tarde: 'Tarde', noite: 'Noite' };

function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

async function loadLeads() {
  const { data, error } = await supabase
    .from('leads')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    tbody.innerHTML = '';
    emptyState.style.display = 'block';
    emptyState.textContent = 'Erro ao carregar leads: ' + error.message;
    return;
  }

  statTotal.textContent = data.length;
  statNovo.textContent = data.filter((l) => l.status === 'novo').length;

  if (data.length === 0) {
    tbody.innerHTML = '';
    emptyState.style.display = 'block';
    emptyState.textContent = 'Nenhum lead ainda.';
    return;
  }
  emptyState.style.display = 'none';

  tbody.innerHTML = data.map((lead) => `
    <tr data-id="${lead.id}">
      <td>${formatDate(lead.created_at)}</td>
      <td>${escapeHtml(lead.name)}</td>
      <td>${escapeHtml(lead.service)}</td>
      <td>${escapeHtml(lead.contact_method)}<br><span style="color:var(--muted);">${escapeHtml(lead.contact_value)}</span></td>
      <td style="max-width:220px;">${escapeHtml(lead.message || '—')}</td>
      <td>${escapeHtml(lead.source_page || '—')}</td>
      <td>
        <select data-id="${lead.id}" class="status-select">
          ${STATUS_OPTIONS.map((s) => `<option value="${s}" ${s === lead.status ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </td>
    </tr>
  `).join('');

  tbody.querySelectorAll('.status-select').forEach((sel) => {
    sel.addEventListener('change', async (e) => {
      const id = e.target.getAttribute('data-id');
      const newStatus = e.target.value;
      await supabase.from('leads').update({ status: newStatus }).eq('id', id);
      loadLeads();
    });
  });
}

function formatDateOnly(iso) {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

async function loadAppointments() {
  const { data, error } = await supabase
    .from('appointments')
    .select('*')
    .order('preferred_date', { ascending: true });

  if (error) {
    apptTbody.innerHTML = '';
    apptEmptyState.style.display = 'block';
    apptEmptyState.textContent = 'Erro ao carregar agendamentos: ' + error.message;
    return;
  }

  statApptTotal.textContent = data.length;
  statApptNovo.textContent = data.filter((a) => a.status === 'novo').length;

  if (data.length === 0) {
    apptTbody.innerHTML = '';
    apptEmptyState.style.display = 'block';
    apptEmptyState.textContent = 'Nenhum agendamento ainda.';
    return;
  }
  apptEmptyState.style.display = 'none';

  apptTbody.innerHTML = data.map((a) => `
    <tr data-id="${a.id}">
      <td>${formatDate(a.created_at)}</td>
      <td>${escapeHtml(a.name)}</td>
      <td>${escapeHtml(a.service)}</td>
      <td>${formatDateOnly(a.preferred_date)}<br><span style="color:var(--muted);">${escapeHtml(PERIOD_LABELS[a.preferred_period] || a.preferred_period)}</span></td>
      <td>${escapeHtml(a.address_area || '—')}</td>
      <td>${escapeHtml(a.contact_method)}<br><span style="color:var(--muted);">${escapeHtml(a.contact_value)}</span></td>
      <td style="max-width:200px;">${escapeHtml(a.notes || '—')}</td>
      <td>
        <select data-id="${a.id}" class="appt-status-select">
          ${STATUS_OPTIONS.map((s) => `<option value="${s}" ${s === a.status ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </td>
    </tr>
  `).join('');

  apptTbody.querySelectorAll('.appt-status-select').forEach((sel) => {
    sel.addEventListener('change', async (e) => {
      const id = e.target.getAttribute('data-id');
      const newStatus = e.target.value;
      await supabase.from('appointments').update({ status: newStatus }).eq('id', id);
      loadAppointments();
    });
  });
}

function escapeHtml(str) {
  if (str == null) return '';
  return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

async function showLeadsView() {
  loginView.style.display = 'none';
  leadsView.style.display = 'block';
  logoutBtn.style.display = 'block';
  await loadLeads();
  await loadAppointments();
}

function showLoginView() {
  loginView.style.display = 'flex';
  leadsView.style.display = 'none';
  logoutBtn.style.display = 'none';
}

const { data: { session } } = await supabase.auth.getSession();
if (session) {
  showLeadsView();
} else {
  showLoginView();
}

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  loginStatus.textContent = '';
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    loginStatus.textContent = error.message;
    return;
  }
  showLeadsView();
});

logoutBtn.addEventListener('click', async () => {
  await supabase.auth.signOut();
  showLoginView();
});

document.getElementById('refresh-btn').addEventListener('click', loadLeads);
document.getElementById('refresh-appt-btn').addEventListener('click', loadAppointments);

tabLeadsBtn.addEventListener('click', () => {
  tabLeadsBtn.classList.add('active');
  tabAppointmentsBtn.classList.remove('active');
  tabLeads.style.display = 'block';
  tabAppointments.style.display = 'none';
});

tabAppointmentsBtn.addEventListener('click', () => {
  tabAppointmentsBtn.classList.add('active');
  tabLeadsBtn.classList.remove('active');
  tabAppointments.style.display = 'block';
  tabLeads.style.display = 'none';
});
