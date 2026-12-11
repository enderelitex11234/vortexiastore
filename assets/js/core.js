// ============================================================
// Vortexia Store — shared core
// ============================================================
import { SUPABASE_URL, SUPABASE_ANON_KEY, SITE_NAME, CATEGORIES, isConfigured } from './config.js';
import { t, getLang, setLang, initI18n, localized } from './i18n.js';

export { t, getLang, setLang, initI18n, localized, isConfigured, SITE_NAME, CATEGORIES };

// Load the SDK only when keys are configured, so the storefront also works
// as a plain static preview before Supabase is connected.
export let sb = null;
// Try several CDNs so one blocked/slow host cannot break the whole site.
const SDK_URLS = [
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm',
  'https://esm.sh/@supabase/supabase-js@2.45.4',
  'https://fastly.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm',
  'https://gcore.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm',
];
async function loadSdk() {
  for (const url of SDK_URLS) {
    try {
      return await Promise.race([
        import(url),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 15000)),
      ]);
    } catch (e) { console.warn('Supabase SDK failed to load from', url, e); }
  }
  return null;
}
async function loadCategories() {
  try {
    const { data, error } = await sb.from('categories').select('*').order('sort');
    if (!error && data && data.length) {
      CATEGORIES.splice(0, CATEGORIES.length, ...data.map((r) => ({ id: r.id, en: r.name_en, bn: r.name_bn, icon: r.icon })));
    }
  } catch (e) { /* keep defaults */ }
}
if (isConfigured()) {
  const mod = await loadSdk();
  if (mod && mod.createClient) {
    sb = mod.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
  }
  if (sb) await loadCategories();
}

// Email confirmation links use ?token_hash=...&type=email_confirmation (PKCE).
// Verify it on whatever page the user lands on, then clean the URL.
export async function handleAuthCallback() {
  if (!sb || typeof window === 'undefined') return false;
  const url = new URL(window.location.href);
  const tokenHash = url.searchParams.get('token_hash') || url.searchParams.get('token');
  const type = url.searchParams.get('type');
  if (!tokenHash || !type) return false;
  const { error } = await sb.auth.verifyOtp({ token_hash: tokenHash, type });
  if (error) { console.error('Email verification failed:', error); return false; }
  ['token_hash', 'token', 'type'].forEach((k) => url.searchParams.delete(k));
  window.history.replaceState({}, document.title, url.pathname + url.search + url.hash);
  try { sessionStorage.setItem('vx_verified', '1'); } catch (_) { /* private mode */ }
  return true;
}

/* ------------------------------------------------------------
   Helpers
   ------------------------------------------------------------ */
export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function money(value) {
  const n = Number(value) || 0;
  return '৳' + new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(n);
}

export function formatDate(value, withTime = false) {
  if (!value) return '—';
  const d = new Date(value);
  return new Intl.DateTimeFormat(getLang() === 'bn' ? 'bn-BD' : 'en-GB', {
    year: 'numeric', month: 'short', day: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(d);
}

export function toast(message, type = 'info') {
  let host = document.getElementById('toast-host');
  if (!host) {
    host = document.createElement('div');
    host.id = 'toast-host';
    host.className = 'toast-host';
    document.body.appendChild(host);
  }
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  host.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = '.25s'; setTimeout(() => el.remove(), 260); }, 3600);
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
  }
  toast(t('copied'), 'success');
}

export function categoryInfo(id) {
  return CATEGORIES.find((c) => c.id === id) || { id: 'other', en: 'Other', bn: 'অন্যান্য', icon: '📦' };
}

export function productVisual(product, extraClass = '') {
  const glyph = categoryInfo(product.category).icon;
  if (product.image_url) {
    return `<div class="product-visual ${extraClass}"><img src="${esc(product.image_url)}" alt="" loading="lazy"></div>`;
  }
  return `<div class="product-visual ${extraClass}"><span class="glyph">${glyph}</span></div>`;
}

/* ------------------------------------------------------------
   Catalog (Supabase + local preview fallback)
   ------------------------------------------------------------ */
const SAMPLE_PRODUCTS = [
  { id: 'local-nitro-basic', name_en: 'Discord Nitro Basic', name_bn: 'ডিসকর্ড নাইট্রো বেসিক', desc_en: '1 month Nitro Basic subscription key. Instant delivery.', desc_bn: '১ মাসের নাইট্রো বেসিক সাবস্ক্রিপশন কী। তাৎক্ষণিক ডেলিভারি।', category: 'nitro', price: 199, badge: 'BEST SELLER', image_url: '', available: 12, created_at: '2026-01-01' },
  { id: 'local-nitro-boost', name_en: 'Discord Nitro Boost', name_bn: 'ডিসকর্ড নাইট্রো বুস্ট', desc_en: 'Full Nitro with 2 server boosts and HD streaming.', desc_bn: 'ফুল নাইট্রো — ২টি সার্ভার বুস্ট ও HD স্ট্রিমিং সহ।', category: 'nitro', price: 449, badge: 'HOT', image_url: '', available: 7, created_at: '2026-01-02' },
  { id: 'local-steam-acc', name_en: 'Steam Account — Mixed Games', name_bn: 'স্টিম অ্যাকাউন্ট — মিক্সড গেম', desc_en: 'Ready-to-use Steam account with a library of popular games.', desc_bn: 'জনপ্রিয় গেমের লাইব্রেরি সহ ব্যবহার-ready স্টিম অ্যাকাউন্ট।', category: 'accounts', price: 599, badge: '', image_url: '', available: 4, created_at: '2026-01-03' },
  { id: 'local-spotify', name_en: 'Spotify Premium 12 Months', name_bn: 'স্পটিফাই প্রিমিয়াম ১২ মাস', desc_en: '12-month Premium key, ad-free music and offline downloads.', desc_bn: '১২ মাসের প্রিমিয়াম কী — বিজ্ঞাপনমুক্ত সঙ্গীত ও অফলাইন ডাউনলোড।', category: 'accounts', price: 399, badge: '', image_url: '', available: 9, created_at: '2026-01-04' },
  { id: 'local-gift-10', name_en: 'Steam Wallet Gift Card $10', name_bn: 'স্টিম ওয়ালেট গিফট কার্ড $10', desc_en: '$10 Steam wallet code, delivered instantly.', desc_bn: '$10 স্টিম ওয়ালেট কোড, তাৎক্ষণিক ডেলিভারি।', category: 'gift-cards', price: 1090, badge: '', image_url: '', available: 15, created_at: '2026-01-05' },
  { id: 'local-psn', name_en: 'PSN Gift Card $20', name_bn: 'PSN গিফট কার্ড $20', desc_en: 'PlayStation Store card for games and add-ons.', desc_bn: 'গেম ও অ্যাড-অনের জন্য PlayStation Store কার্ড।', category: 'gift-cards', price: 2190, badge: 'NEW', image_url: '', available: 6, created_at: '2026-01-06' },
  { id: 'local-office', name_en: 'Microsoft Office 2021 Pro', name_bn: 'Microsoft Office 2021 Pro', desc_en: 'Lifetime activation key for Word, Excel, PowerPoint and more.', desc_bn: 'Word, Excel, PowerPoint সহ লাইফটাইম অ্যাক্টিভেশন কী।', category: 'software', price: 899, badge: '', image_url: '', available: 11, created_at: '2026-01-07' },
  { id: 'local-win11', name_en: 'Windows 11 Pro Key', name_bn: 'Windows 11 Pro কী', desc_en: 'Genuine Windows 11 Pro activation key.', desc_bn: 'অরিজিনাল Windows 11 Pro অ্যাক্টিভেশন কী।', category: 'software', price: 749, badge: '', image_url: '', available: 8, created_at: '2026-01-08' },
];

export async function getProducts() {
  if (!sb) return SAMPLE_PRODUCTS.map((p) => ({ ...p }));
  let { data: products, error } = await sb.from('products')
    .select('*').eq('is_active', true).eq('approval_status', 'approved').order('created_at', { ascending: false });
  if (error) { // seller migration not applied yet: fall back to the old query
    ({ data: products, error } = await sb.from('products').select('*').eq('is_active', true).order('created_at', { ascending: false }));
  }
  if (error) { console.error(error); return []; }
  const { data: stock } = await sb.from('product_stock').select('*');
  const stockMap = Object.fromEntries((stock || []).map((s) => [s.product_id, s.available]));
  return (products || []).map((p) => ({ ...p, available: stockMap[p.id] ?? 0 }));
}

export async function getProduct(id) {
  if (!sb) return SAMPLE_PRODUCTS.find((p) => p.id === id) || null;
  let { data, error } = await sb.from('products').select('*').eq('id', id).eq('approval_status', 'approved').maybeSingle();
  if (error) ({ data, error } = await sb.from('products').select('*').eq('id', id).maybeSingle());
  if (error || !data) return null;
  // Customers cannot read stock_keys (admin-only). Use the public counter view instead.
  const { data: st } = await sb.from('product_stock').select('available').eq('product_id', id).maybeSingle();
  return { ...data, available: st?.available ?? 0 };
}

export async function getSettings() {
  const fallback = {
    bkash_number: '', nagad_number: '', rocket_number: '',
    ltc_address: '', usdt_address: '', usdt_network: 'TRC20', support_email: 'vortexiastore15@gmail.com', discord_url: '',
  };
  if (!sb) return fallback;
  const { data } = await sb.from('settings').select('key, value');
  (data || []).forEach((row) => { fallback[row.key] = row.value; });
  return fallback;
}

export async function getWallet() {
  if (!sb) return { balance: 0 };
  const user = await currentUser();
  if (!user) return { balance: 0 };
  const { data } = await sb.from('wallets').select('balance').eq('user_id', user.id).maybeSingle();
  return data || { balance: 0 };
}

export async function getBanners() {
  if (!sb) return [];
  const { data } = await sb.from('banners').select('*').eq('active', true).order('created_at', { ascending: false });
  return data || [];
}

export async function getRatings() {
  if (!sb) return [];
  const { data } = await sb.from('product_ratings').select('*');
  return data || [];
}

/* ------------------------------------------------------------
   Cart (localStorage)
   ------------------------------------------------------------ */
const CART_KEY = 'vortexia_cart';
export function getCart() {
  try { return JSON.parse(localStorage.getItem(CART_KEY)) || []; } catch { return []; }
}
function saveCart(cart) { localStorage.setItem(CART_KEY, JSON.stringify(cart)); updateCartBadge(); }
export function addToCart(id, qty = 1) {
  const cart = getCart();
  const item = cart.find((i) => i.id === id);
  if (item) item.qty = Math.min(99, item.qty + qty);
  else cart.push({ id, qty: Math.max(1, Math.min(99, qty)) });
  saveCart(cart);
  toast(`${t('addToCart')} ✓`, 'success');
}
export function setCartQty(id, qty) {
  const cart = getCart();
  const item = cart.find((i) => i.id === id);
  if (!item) return;
  if (qty <= 0) saveCart(cart.filter((i) => i.id !== id));
  else { item.qty = Math.min(99, qty); saveCart(cart); }
}
export function removeFromCart(id) { saveCart(getCart().filter((i) => i.id !== id)); }
export function clearCart() { saveCart([]); }
export function cartCount() { return getCart().reduce((sum, i) => sum + i.qty, 0); }
export function updateCartBadge() {
  document.querySelectorAll('[data-cart-count]').forEach((el) => { el.textContent = cartCount(); });
}

/* ------------------------------------------------------------
   Auth
   ------------------------------------------------------------ */
export async function currentUser() {
  if (!sb) return null;
  const { data } = await sb.auth.getUser();
  return data?.user || null;
}
export async function currentProfile() {
  const user = await currentUser();
  if (!user || !sb) return null;
  const { data } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
  return data || { id: user.id, email: user.email, role: 'customer' };
}
export async function isAdmin() {
  const profile = await currentProfile();
  return profile?.role === 'admin';
}
export async function requireAuth() {
  const user = await currentUser();
  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search);
    location.href = `login.html?next=${next}`;
    return false;
  }
  return true;
}
export async function signOut() {
  if (!sb) return;
  await sb.auth.signOut();
  location.href = 'index.html';
}

/* ------------------------------------------------------------
   Site shell (header + footer)
   ------------------------------------------------------------ */
export async function renderShell(active = '') {
  initI18n();
  const user = await currentUser();
  const profile = user && sb ? (await sb.from('profiles').select('role').eq('id', user.id).maybeSingle()).data : null;

  let seller = null; let reseller = null; let unread = 0;
  if (user && sb) { try { seller = (await sb.from('seller_profiles').select('status').eq('user_id', user.id).maybeSingle()).data; } catch (e) { /* seller tables not installed yet */ } }
  if (user && sb) {
    try { reseller = (await sb.from('reseller_profiles').select('status').eq('user_id', user.id).maybeSingle()).data; } catch (e) { /* not installed */ }
    try { unread = (await sb.from('notifications').select('id', { count: 'exact', head: true }).eq('read', false)).count || 0; } catch (e) { /* not installed */ }
  }

  // Discord invite link comes from Admin > Settings (only discord.gg / discord.com links are accepted)
  let discord = '';
  try {
    const st = await getSettings();
    if (/^https:\/\/(discord\.gg|discord\.com|www\.discord\.com|discordapp\.com)\//i.test(st.discord_url || '')) discord = st.discord_url;
  } catch (e) { console.warn(e); }

  const header = document.getElementById('site-header');
  if (header) {
    header.innerHTML = `
      <div class="container header-inner">
        <button class="menu-toggle" id="menu-toggle" aria-label="Menu">☰</button>
        <a class="brand" href="index.html">
          <img class="brand-logo" src="assets/logo.png" alt="">
          <span>${esc(SITE_NAME)}<small data-i18n="home">Home</small></span>
        </a>
        <nav class="main-nav" id="main-nav">
          <a href="index.html" class="${active === 'home' ? 'active' : ''}" data-i18n="home">Home</a>
          <a href="index.html#products" class="${active === 'shop' ? 'active' : ''}" data-i18n="shop">Shop</a>
          <a href="cart.html" class="${active === 'cart' ? 'active' : ''}" data-i18n="cart">Cart</a>
          <a href="account.html" class="${active === 'account' ? 'active' : ''}" data-i18n="account">My Account</a>
          ${profile?.role === 'admin' ? `<a href="admin.html" class="${active === 'admin' ? 'active' : ''}" data-i18n="admin">Admin</a>` : ''}
          ${discord ? `<a href="${esc(discord)}" target="_blank" rel="noopener">💬 Discord</a>` : ''}
          ${profile?.role === 'admin' ? `<a href="marketplace.html">Marketplace</a>` : ''}
          ${user ? `<a href="seller.html">${seller && seller.status === 'approved' ? 'Seller dashboard' : 'Sell with us'}</a>` : ''}
          ${user ? `<a href="reseller.html">${reseller && reseller.status === 'approved' ? 'Reseller dashboard' : 'Become a reseller'}</a>` : ''}
          ${user ? `<a href="notifications.html">🔔${unread ? ` <strong>${unread}</strong>` : ''}</a>` : ''}
        </nav>
        <div class="header-actions">
          <button class="lang-btn" id="lang-toggle" title="Language">${esc(t('lang'))}</button>
          <a class="cart-btn" href="cart.html" aria-label="Cart">🛒<span class="cart-count" data-cart-count>0</span></a>
          ${user
            ? `<a class="btn btn-sm btn-light" href="account.html">${esc((user.email || '').split('@')[0])}</a>`
            : `<a class="btn btn-sm btn-light" href="login.html" data-i18n="login">Sign in</a>`}
        </div>
      </div>`;
  }

  const footer = document.getElementById('site-footer');
  if (footer) {
    footer.innerHTML = `
      <div class="container">
        <div class="footer-grid">
          <div>
            <a class="brand" href="index.html"><img class="brand-logo" src="assets/logo.png" alt=""><span>${esc(SITE_NAME)}</span></a>
            <p class="small mt-2" data-i18n="aboutText">Digital goods marketplace.</p>
          </div>
          <div><h3 data-i18n="quickLinks">Quick links</h3>
            <a href="index.html" data-i18n="home">Home</a>
            <a href="index.html#products" data-i18n="shop">Shop</a>
            <a href="cart.html" data-i18n="cart">Cart</a>
            <a href="account.html" data-i18n="account">My Account</a>
          </div>
          <div><h3 data-i18n="support">Support</h3>
            <a href="account.html">${esc(t('orders'))}</a>
            <a href="login.html">${esc(t('login'))}</a>
            ${profile?.role === 'admin' ? '<a href="admin.html" data-i18n="admin">Admin</a>' : ''}
          </div>
          <div><h3 data-i18n="contact">Contact</h3>
            <a href="mailto:vortexiastore15@gmail.com">vortexiastore15@gmail.com</a>
            ${user ? `<a href="support.html">🎫 Support tickets</a>` : ''}
            ${discord ? `<a href="${esc(discord)}" target="_blank" rel="noopener">💬 Discord</a>` : ''}
            <p class="small mt-2" data-i18n="disclaimer">Digital products only.</p>
          </div>
        </div>
        <div class="footer-bottom">
          <span>© ${new Date().getFullYear()} ${esc(SITE_NAME)}. <span data-i18n="copyright">All rights reserved.</span></span>
          <span>bKash · Nagad · Rocket · LTC · USDT</span>
        </div>
      </div>`;
  }

  setLang(getLang());
  updateCartBadge();

  // dark / light mode
  const applyTheme = (m) => { document.documentElement.dataset.theme = m; };
  applyTheme(localStorage.getItem('vx-theme') || 'light');
  const langBtn = document.getElementById('lang-toggle');
  if (langBtn && !document.getElementById('theme-toggle')) {
    const tb = document.createElement('button');
    tb.className = 'lang-btn'; tb.id = 'theme-toggle'; tb.title = 'Dark / light mode';
    tb.textContent = document.documentElement.dataset.theme === 'dark' ? '☀️' : '🌙';
    tb.addEventListener('click', () => {
      const m = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      localStorage.setItem('vx-theme', m); applyTheme(m); tb.textContent = m === 'dark' ? '☀️' : '🌙';
    });
    langBtn.after(tb);
  }
  document.getElementById('lang-toggle')?.addEventListener('click', () => {
    setLang(getLang() === 'bn' ? 'en' : 'bn');
    const btn = document.getElementById('lang-toggle');
    if (btn) btn.textContent = t('lang');
  });
  document.getElementById('menu-toggle')?.addEventListener('click', () => {
    document.getElementById('main-nav')?.classList.toggle('open');
  });
  document.querySelectorAll('#main-nav a').forEach((a) => a.addEventListener('click', () => {
    document.getElementById('main-nav')?.classList.remove('open');
  }));
}
