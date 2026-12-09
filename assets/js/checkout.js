import {
  renderShell, sb, currentUser, currentProfile, getProducts, getCart, getSettings, getWallet, clearCart,
  copyText, localized, t, money, esc, localized as loc,
} from './core.js';
import { PAYMENT_METHODS, isConfigured } from './config.js';

let user = null;
let profile = null;
let settings = {};
let catalog = [];
let walletBalance = 0;
let method = 'bkash';
let couponCode = '';
let couponPct = 0;
let submitting = false;

function cartItems() {
  return getCart().map((i) => ({ ...i, product: catalog.find((p) => p.id === i.id) })).filter((i) => i.product);
}

function currentTotal() {
  const subtotal = cartItems().reduce((s, i) => s + i.product.price * i.qty, 0);
  return subtotal - subtotal * couponPct / 100;
}

function paymentDetail() {
  if (method === 'wallet') {
    const enough = walletBalance >= currentTotal();
    return `<div class="pay-details">
      <div class="small muted">${esc(t('walletBalance'))}</div>
      <div class="value mt-1">${money(walletBalance)}</div>
      <p class="small mt-2" style="margin:0;color:${enough ? 'var(--success)' : 'var(--danger)'}">
        ${enough ? `✓ ${esc(t('payWithWallet'))}` : esc(t('insufficientBalance'))}</p>
    </div>`;
  }
  const key = {
    bkash: 'bkash_number', nagad: 'nagad_number', rocket: 'rocket_number',
    ltc: 'ltc_address', usdt: 'usdt_address',
  }[method];
  const value = settings[key] || '—';
  const extra = method === 'usdt' && settings.usdt_network ? ` (${esc(settings.usdt_network)})` : '';
  return `<div class="pay-details">
    <div class="small muted">${esc(t('paymentInfo'))}</div>
    <div class="value mt-1">${esc(value)}${extra}</div>
    ${value !== '—' ? `<button type="button" class="btn btn-sm btn-outline mt-2" data-copy="${esc(value)}">${esc(t('copyAddress'))}</button>` : ''}
  </div>`;
}

function render() {
  const root = document.getElementById('checkout-root');
  const items = cartItems();
  if (!items.length) {
    root.innerHTML = `<div class="card empty-state"><div class="big">🛒</div><h2>${esc(t('invalidCart'))}</h2><a class="btn" href="index.html#products">${esc(t('backToShop'))}</a></div>`;
    return;
  }

  const subtotal = items.reduce((s, i) => s + i.product.price * i.qty, 0);
  const discount = subtotal * couponPct / 100;
  const total = subtotal - discount;

  root.innerHTML = `
    <div class="checkout-layout">
      <div class="stack">
        <div class="card panel">
          <h3>${esc(t('contactInfo'))}</h3>
          <div class="field"><label>${esc(t('email'))}</label><input class="input" value="${esc(user.email)}" disabled></div>
          <div class="field"><label>${esc(t('name'))}</label><input class="input" id="full-name" value="${esc(profile?.full_name || user.user_metadata?.full_name || '')}" placeholder="${esc(t('name'))}"></div>
        </div>

        <div class="card panel">
          <h3>${esc(t('paymentMethod'))}</h3>
          <div class="pay-methods">
            ${PAYMENT_METHODS.map((m) => `
              <button type="button" class="pay-method ${method === m.id ? 'active' : ''}" data-method="${m.id}">
                <span class="pay-dot" style="background:${m.badge}"></span>${esc(loc(m.label))}
              </button>`).join('')}
          </div>
          ${paymentDetail()}
          ${method === 'wallet' ? '' : `<div class="field mt-3"><label>${esc(t('txid'))} *</label>
            <input class="input" id="txid" data-i18n-placeholder="txidPlaceholder" placeholder="Enter TXID" autocomplete="off"></div>`}
          <p class="small muted" style="margin:0">${esc(t('orderNote'))}</p>
        </div>

        <div class="card panel">
          <h3>${esc(t('coupon'))}</h3>
          <div class="row" style="flex-wrap:nowrap">
            <input class="input" id="coupon" value="${esc(couponCode)}" data-i18n-placeholder="couponPlaceholder" placeholder="Coupon code">
            <button type="button" class="btn btn-outline" id="apply-coupon">${esc(t('apply'))}</button>
          </div>
          ${couponPct ? `<p class="small mt-2" style="color:var(--success);margin:0">${couponPct}% ${esc(t('discount'))} ✓</p>` : ''}
        </div>
      </div>

      <aside class="card summary">
        <h3>${esc(t('summary'))}</h3>
        ${items.map(({ product: p, qty }) => `<div class="summary-line"><span>${esc(localized({ en: p.name_en, bn: p.name_bn }))} × ${qty}</span><strong>${money(p.price * qty)}</strong></div>`).join('')}
        <div class="summary-line"><span>${esc(t('subtotal'))}</span><strong>${money(subtotal)}</strong></div>
        ${couponPct ? `<div class="summary-line" style="color:var(--success)"><span>${esc(t('discount'))} (${couponPct}%)</span><strong>− ${money(discount)}</strong></div>` : ''}
        <div class="summary-line total-line"><span>${esc(t('total'))}</span><strong>${money(total)}</strong></div>
        <button class="btn btn-block mt-2" id="place-order" ${submitting ? 'disabled' : ''}>
          ${submitting ? `<span class="spinner"></span> ${esc(t('processing'))}` : esc(t('orderNow'))}
        </button>
        <p class="small muted mt-2" style="margin:0">${esc(t('placeOrderNote'))}</p>
      </aside>
    </div>`;

  root.querySelectorAll('[data-method]').forEach((b) => b.addEventListener('click', () => { method = b.dataset.method; render(); }));
  root.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', () => copyText(b.dataset.copy)));
  document.getElementById('apply-coupon')?.addEventListener('click', applyCoupon);
  document.getElementById('place-order')?.addEventListener('click', placeOrder);
}

async function applyCoupon() {
  const code = (document.getElementById('coupon')?.value || '').trim().toUpperCase();
  if (!code) { couponCode = ''; couponPct = 0; render(); return; }
  if (!sb) { couponCode = code; couponPct = 0; render(); return; }
  const { data } = await sb.from('coupons').select('discount_percent, active, expires_at').eq('code', code).maybeSingle();
  if (!data || !data.active || (data.expires_at && new Date(data.expires_at) < new Date())) {
    couponCode = ''; couponPct = 0;
    render();
    document.getElementById('coupon')?.focus();
    return;
  }
  couponCode = code;
  couponPct = Number(data.discount_percent) || 0;
  render();
}

async function placeOrder() {
  if (submitting) return;
  const txid = (document.getElementById('txid')?.value || '').trim();
  if (method !== 'wallet' && !txid) { document.getElementById('txid')?.focus(); return; }

  if (!sb || !isConfigured()) { alert(t('setupNeeded')); return; }

  submitting = true;
  const btn = document.getElementById('place-order');
  if (btn) { btn.disabled = true; btn.innerHTML = `<span class="spinner"></span> ${t('processing')}`; }

  const fullName = (document.getElementById('full-name')?.value || '').trim();
  if (fullName && profile) {
    await sb.from('profiles').update({ full_name: fullName }).eq('id', user.id);
  }

  const items = cartItems().map((i) => ({ id: i.id, qty: i.qty, price: Number(i.product.price) }));
  const { data, error } = method === 'wallet'
    ? await sb.rpc('create_wallet_order', { p_items: items, p_coupon: couponCode || null })
    : await sb.rpc('create_order', {
        p_method: method, p_txid: txid, p_items: items, p_coupon: couponCode || null,
      });

  if (error) {
    submitting = false;
    render();
    alert(error.message);
    return;
  }
  clearCart();
  location.href = `account.html?placed=${encodeURIComponent(data)}`;
}

async function init() {
  await renderShell('cart');
  user = await currentUser();
  if (!user) { location.href = `login.html?next=${encodeURIComponent('checkout.html')}`; return; }
  profile = await currentProfile();
  settings = await getSettings();
  catalog = await getProducts();
  walletBalance = Number((await getWallet()).balance) || 0;
  render();
  document.addEventListener('languagechange', () => {
    const txid = document.getElementById('txid')?.value || '';
    const coupon = document.getElementById('coupon')?.value || '';
    render();
    const tx = document.getElementById('txid'); if (tx) tx.value = txid;
    const cp = document.getElementById('coupon'); if (cp) cp.value = coupon;
  });
}

init();
