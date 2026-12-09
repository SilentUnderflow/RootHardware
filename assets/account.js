// Root Hardware — client account: signup, login, password reset.
// Shared by every page under /conta/. Loaded as a module (imports supabase-js).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = 'https://gajohipwceotdshtjrna.supabase.co';
const SUPABASE_KEY = 'sb_publishable__wk5MsnEub-WgUoCyTopug_U43D-Nml';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// Where the "forgot password" email link lands. No custom domain yet —
// update this (and the Supabase Auth redirect-URL allowlist) once there is one.
export const RESET_PASSWORD_URL = 'https://silentunderflow.github.io/RootHardware/conta/redefinir-senha.html';

function currentLang() {
  return document.documentElement.getAttribute('data-lang') === 'en' ? 'en' : 'pt';
}

export function setFormStatus(el, kind, text) {
  el.textContent = text;
  el.className = 'lead-form-status' + (kind ? ' ' + kind : '');
}

// Redirects to /conta/ if nobody is logged in. Used by pages that require a
// session (the checkout page). Returns the session if there is one.
export async function requireSession(loginUrl) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    window.location.href = loginUrl;
    return null;
  }
  return session;
}

document.addEventListener('DOMContentLoaded', function () {
  // --- login form (conta/index.html) ---
  const loginForm = document.getElementById('login-form');
  if (loginForm) {
    const status = loginForm.querySelector('.lead-form-status');
    loginForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      const lang = currentLang();
      const email = loginForm.querySelector('[name="email"]').value.trim();
      const password = loginForm.querySelector('[name="password"]').value;
      setFormStatus(status, '', lang === 'en' ? 'Signing in...' : 'Entrando...');
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setFormStatus(status, 'err', error.message);
        return;
      }
      window.location.href = loginForm.getAttribute('data-redirect') || '../checkout/';
    });
  }

  // --- signup form (conta/cadastro.html) ---
  const signupForm = document.getElementById('signup-form');
  if (signupForm) {
    const status = signupForm.querySelector('.lead-form-status');
    signupForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      const lang = currentLang();
      const name = signupForm.querySelector('[name="name"]').value.trim();
      const email = signupForm.querySelector('[name="email"]').value.trim();
      const password = signupForm.querySelector('[name="password"]').value;
      if (password.length < 6) {
        setFormStatus(status, 'err', lang === 'en' ? 'Password needs at least 6 characters.' : 'A senha precisa ter pelo menos 6 caracteres.');
        return;
      }
      setFormStatus(status, '', lang === 'en' ? 'Creating account...' : 'Criando conta...');
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { name: name } },
      });
      if (error) {
        setFormStatus(status, 'err', error.message);
        return;
      }
      if (data.session) {
        // email confirmation is off in this project — already logged in
        window.location.href = '../checkout/';
        return;
      }
      setFormStatus(status, 'ok', lang === 'en'
        ? 'Account created! Check your e-mail to confirm it, then sign in.'
        : 'Conta criada! Confirma seu e-mail e depois é só entrar.');
      signupForm.reset();
    });
  }

  // --- forgot password request (conta/esqueci-senha.html) ---
  const forgotForm = document.getElementById('forgot-form');
  if (forgotForm) {
    const status = forgotForm.querySelector('.lead-form-status');
    forgotForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      const lang = currentLang();
      const email = forgotForm.querySelector('[name="email"]').value.trim();
      setFormStatus(status, '', lang === 'en' ? 'Sending...' : 'Enviando...');
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: RESET_PASSWORD_URL,
      });
      if (error) {
        setFormStatus(status, 'err', error.message);
        return;
      }
      setFormStatus(status, 'ok', lang === 'en'
        ? "If that e-mail has an account, we've sent a reset link."
        : 'Se esse e-mail tiver conta, mandamos um link de redefinição.');
      forgotForm.reset();
    });
  }

  // --- set new password (conta/redefinir-senha.html) ---
  const resetForm = document.getElementById('reset-form');
  if (resetForm) {
    const status = resetForm.querySelector('.lead-form-status');
    resetForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      const lang = currentLang();
      const password = resetForm.querySelector('[name="password"]').value;
      if (password.length < 6) {
        setFormStatus(status, 'err', lang === 'en' ? 'Password needs at least 6 characters.' : 'A senha precisa ter pelo menos 6 caracteres.');
        return;
      }
      setFormStatus(status, '', lang === 'en' ? 'Saving...' : 'Salvando...');
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setFormStatus(status, 'err', error.message);
        return;
      }
      setFormStatus(status, 'ok', lang === 'en' ? 'Password updated! Redirecting...' : 'Senha atualizada! Redirecionando...');
      setTimeout(function () { window.location.href = '../checkout/'; }, 1500);
    });
  }

  // --- logout links, if any page has one ---
  document.querySelectorAll('[data-account-logout]').forEach(function (btn) {
    btn.addEventListener('click', async function () {
      await supabase.auth.signOut();
      window.location.href = '../conta/';
    });
  });
});
