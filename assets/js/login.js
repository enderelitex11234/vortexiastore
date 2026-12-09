import { renderShell, sb, currentUser, handleAuthCallback, t, esc, toast } from './core.js';
import { isConfigured } from './config.js';

let mode = 'login';
const next = new URLSearchParams(location.search).get('next') || 'account.html';

function renderMode() {
  const isLogin = mode === 'login';
  document.getElementById('name-field')?.classList.toggle('hidden', isLogin);
  document.getElementById('tab-login')?.classList.toggle('active', isLogin);
  document.getElementById('tab-register')?.classList.toggle('active', !isLogin);
  document.getElementById('form-title').textContent = t(isLogin ? 'loginTitle' : 'signUp');
  document.getElementById('form-sub').textContent = t(isLogin ? 'loginSub' : 'heroCta2');
  document.getElementById('submit-btn').textContent = t(isLogin ? 'signIn' : 'signUp');
  const switchText = document.getElementById('switch-text');
  switchText.innerHTML = `${esc(t(isLogin ? 'noAccount' : 'haveAccount'))} <a href="#" id="switch-link" style="color:var(--brand);font-weight:700">${esc(t(isLogin ? 'signUp' : 'signIn'))}</a>`;
  document.getElementById('switch-link')?.addEventListener('click', (e) => {
    e.preventDefault(); mode = isLogin ? 'register' : 'login'; renderMode();
  });
  document.getElementById('password').autocomplete = isLogin ? 'current-password' : 'new-password';
}

function friendly(error) {
  const m = String((error && error.message) || '');
  if (/invalid login credentials/i.test(m)) return 'ইমেইল বা পাসওয়ার্ড ভুল। (Wrong email or password)';
  if (/email not confirmed/i.test(m)) return 'ইমেইল কনফার্ম হয়নি — মেইলের লিংকে ক্লিক করুন। (Confirm your email first)';
  if (/rate limit|too many/i.test(m)) return 'অনেকবার চেষ্টা হয়েছে, কিছুক্ষণ পর আবার করুন। (Too many attempts, wait a bit)';
  if (/already registered/i.test(m)) return 'এই ইমেইলে অ্যাকাউন্ট আছে — Sign in করুন। (Already registered)';
  if (/database error/i.test(m)) return 'ডাটাবেস সেটআপ হয়নি — schema.sql রান করুন। (Database not set up)';
  return m || t('loginFailed');
}

async function forgot(e) {
  e.preventDefault();
  const email = document.getElementById('email').value.trim();
  const message = document.getElementById('auth-message');
  if (!sb) { message.textContent = 'সংযোগ ব্যর্থ — রিফ্রেশ করুন।'; message.style.color = 'var(--danger)'; return; }
  if (!email) { message.textContent = 'আগে ইমেইল লিখুন। (Type your email first)'; message.style.color = 'var(--danger)'; return; }
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: new URL('login.html', window.location.href).href });
  message.textContent = error ? friendly(error) : 'রিসেট লিংক পাঠানো হয়েছে (ইনবক্স/স্প্যাম দেখুন)। (Reset link sent)';
  message.style.color = error ? 'var(--danger)' : 'var(--success)';
}

async function submit(e) {
  e.preventDefault();
  const message = document.getElementById('auth-message');
  message.textContent = '';
  if (!isConfigured()) { message.textContent = t('setupNeeded'); message.style.color = 'var(--warn)'; return; }
  if (!sb) { message.textContent = 'সংযোগ ব্যর্থ — ইন্টারনেট/ভিপিএন চেক করে পেজ রিফ্রেশ করুন. (Connection failed: check internet/VPN and refresh.)'; message.style.color = 'var(--danger)'; return; }

  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  const name = document.getElementById('name').value.trim();
  const btn = document.getElementById('submit-btn');
  btn.disabled = true;

  try {
    if (mode === 'login') {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
      location.href = next;
    } else {
      const { data, error } = await sb.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: name },
          // Always use the current site (hosted domain or localhost), never a hardcoded one.
          emailRedirectTo: new URL('account.html', window.location.href).href,
        },
      });
      if (error) throw error;
      if (data.session) location.href = next;
      else { message.textContent = t('checkEmail'); message.style.color = 'var(--success)'; }
    }
  } catch (error) {
    const msg = friendly(error);
    message.textContent = msg;
    message.style.color = 'var(--danger)';
    toast(msg, 'error');
  } finally {
    btn.disabled = false;
  }
}

async function init() {
  // Attach handlers FIRST so the form works even if the header/profile fetch fails.
  document.getElementById('tab-login')?.addEventListener('click', () => { mode = 'login'; renderMode(); });
  document.getElementById('tab-register')?.addEventListener('click', () => { mode = 'register'; renderMode(); });
  document.getElementById('auth-form')?.addEventListener('submit', submit);
  document.getElementById('forgot-link')?.addEventListener('click', forgot);
  document.addEventListener('languagechange', renderMode);
  try { await renderShell(''); } catch (e) { console.error('renderShell failed', e); }
  try { renderMode(); } catch (e) { console.error(e); }
  try {
    if (sb) {
      sb.auth.onAuthStateChange(async (event) => {
        if (event !== 'PASSWORD_RECOVERY') return;
        const p = prompt('নতুন পাসওয়ার্ড দিন (কমপক্ষে ৬ অক্ষর) / New password (min 6)');
        if (!p || p.length < 6) return toast('Password too short', 'error');
        const { error } = await sb.auth.updateUser({ password: p });
        if (error) toast(friendly(error), 'error'); else location.href = 'account.html';
      });
    }
    if (await handleAuthCallback()) location.href = 'account.html';
    const user = await currentUser();
    if (user && new URLSearchParams(location.search).has('next')) location.href = next;
  } catch (e) { console.error(e); }
}

init();
