import {
  renderShell, sb, currentUser, currentProfile, signOut, getWallet, handleAuthCallback, formatDate, copyText,
  t, money, esc, localized, toast,
} from './core.js';
import { PAYMENT_METHODS } from './config.js';

let user = null;
let profile = null;
let orders = [];
let wallet = { balance: 0 };
let walletTx = [];
let activeTab = 'orders';

const statusClass = (s) => ({ pending: 'pending', paid: 'paid', rejected: 'rejected', refunded: 'rejected' }[s] || 'pending');
const statusLabel = (s) => s === 'refunded' ? 'Refunded' : t({ pending: 'statusPending', paid: 'statusPaid', rejected: 'statusRejected' }[s] || 'statusPending');

function renderOrders() {
  const panel = document.getElementById('account-panel');
  if (!orders.length) {
    panel.innerHTML = `<div class="empty-state"><div class="big">📦</div><h2>${esc(t('noOrders'))}</h2><a class="btn" href="index.html#products">${esc(t('backToShop'))}</a></div>`;
    return;
  }
  panel.innerHTML = orders.map((o) => {
    const items = o.order_items || [];
    return `<div class="order-card">
      <div class="order-head">
        <div><span class="order-id">#${esc(o.id.slice(0, 8).toUpperCase())}</span>
          <div class="small muted">${formatDate(o.created_at, true)} · ${esc(t('payment'))}: ${esc(o.payment_method)}</div>
          ${o.txid ? `<div class="small muted">TXID: ${esc(o.txid)}</div>` : ''}</div>
        <div class="row"><span class="pill ${statusClass(o.status)}">${esc(statusLabel(o.status))}</span><strong>${money(o.total)}</strong></div>
      </div>
      <div class="stack" style="gap:8px">
        ${items.map((it) => `
          <div class="spread">
            <span>${esc(localized({ en: it.products?.name_en, bn: it.products?.name_bn }) || 'Product')} × ${it.quantity}</span>
            <span class="muted small">${money(it.price * it.quantity)}</span>
          </div>
          ${(it.key_texts || []).map((k) => `<div class="key-box"><span>${esc(k)}</span><button class="btn btn-sm btn-outline" data-copy-key="${esc(k)}">${esc(t('copyKey'))}</button></div>`).join('')}
        `).join('')}
      </div>
    </div>`;
  }).join('');
  panel.querySelectorAll('[data-copy-key]').forEach((b) => b.addEventListener('click', () => copyText(b.dataset.copyKey)));
}

function renderKeys() {
  const panel = document.getElementById('account-panel');
  const keys = orders.flatMap((o) => (o.order_items || []).flatMap((it) => (it.key_texts || []).map((k) => ({ key: k, order: o.id }))));
  if (!keys.length) {
    panel.innerHTML = `<div class="empty-state"><div class="big">🔑</div><h2>${esc(t('noKeys'))}</h2></div>`;
    return;
  }
  panel.innerHTML = `<h3>${esc(t('keys'))} (${keys.length})</h3>` + keys.map(({ key, order }) => `
    <div class="key-box"><span>${esc(key)}</span><span class="row"><span class="small muted">#${esc(order.slice(0, 6).toUpperCase())}</span>
    <button class="btn btn-sm btn-outline" data-copy-key="${esc(key)}">${esc(t('copyKey'))}</button></span></div>`).join('');
  panel.querySelectorAll('[data-copy-key]').forEach((b) => b.addEventListener('click', () => copyText(b.dataset.copyKey)));
}

function renderWallet() {
  const panel = document.getElementById('account-panel');
  const txStatus = (s) => `<span class="pill ${({ pending: 'pending', completed: 'paid', rejected: 'rejected' }[s] || 'pending')}">${esc(s)}</span>`;
  panel.innerHTML = `
    <div class="spread">
      <div><h3>${esc(t('wallet'))}</h3><div style="font-size:2rem;font-weight:800;color:var(--brand)">${money(wallet.balance)}</div></div>
      <span class="pill paid">${esc(t('balance'))}</span>
    </div>
    <div class="card panel mt-3" style="box-shadow:none;background:#f8fafc">
      <h3>${esc(t('topup'))}</h3>
      <div class="field"><label>${esc(t('amount'))} (৳)</label><input class="input" id="topup-amount" type="number" min="10" step="1" placeholder="500"></div>
      <div class="field"><label>${esc(t('paymentMethod'))}</label><select class="input" id="topup-method">
        ${PAYMENT_METHODS.map((m) => `<option value="${m.id}">${esc(localized(m.label))}</option>`).join('')}
      </select></div>
      <div class="field"><label>${esc(t('txid'))}</label><input class="input" id="topup-txid"></div>
      <button class="btn" id="submit-topup">${esc(t('topup'))}</button>
      <p class="small muted mt-2" style="margin:0">${esc(t('topupNote'))}</p>
    </div>
    <h3 class="mt-3">${esc(t('transactions'))}</h3>
    <div class="table-wrap"><table><thead><tr><th>${esc(t('date'))}</th><th>${esc(t('type'))}</th><th>${esc(t('amount'))}</th><th>${esc(t('status'))}</th></tr></thead><tbody>
      ${walletTx.length ? walletTx.map((tx) => `<tr>
        <td>${formatDate(tx.created_at, true)}</td>
        <td>${esc(tx.type)}${tx.txid ? `<br><span class="small muted">${esc(tx.txid)}</span>` : ''}</td>
        <td><strong style="color:${tx.amount < 0 ? 'var(--danger)' : 'var(--success)'}">${tx.amount > 0 ? '+' : ''}${money(tx.amount)}</strong></td>
        <td>${txStatus(tx.status)}</td>
      </tr>`).join('') : `<tr><td colspan="4" class="muted text-center">${esc(t('noTransactions'))}</td></tr>`}
    </tbody></table></div>`;

  document.getElementById('submit-topup')?.addEventListener('click', async () => {
    const amount = Number(document.getElementById('topup-amount').value);
    const method = document.getElementById('topup-method').value;
    const txid = document.getElementById('topup-txid').value.trim();
    if (!amount || !txid) return;
    const { error } = await sb.rpc('wallet_topup', { p_amount: amount, p_method: method, p_txid: txid });
    if (error) { alert(error.message); return; }
    toast(t('pendingReview'), 'success');
    document.getElementById('topup-amount').value = '';
    document.getElementById('topup-txid').value = '';
  });
}

function renderProfile() {
  const panel = document.getElementById('account-panel');
  panel.innerHTML = `
    <h3>${esc(t('profile'))}</h3>
    <div class="field mt-3"><label>${esc(t('email'))}</label><input class="input" value="${esc(user.email)}" disabled></div>
    <div class="field"><label>${esc(t('name'))}</label><input class="input" id="profile-name" value="${esc(profile?.full_name || '')}"></div>
    <div class="row"><button class="btn" id="save-profile">${esc(t('save'))}</button>
      <button class="btn btn-outline" id="logout-btn">${esc(t('logout'))}</button></div>`;
  document.getElementById('save-profile')?.addEventListener('click', async () => {
    const fullName = document.getElementById('profile-name').value.trim();
    const { error } = await sb.from('profiles').update({ full_name: fullName }).eq('id', user.id);
    if (error) alert(error.message); else location.reload();
  });
  document.getElementById('logout-btn')?.addEventListener('click', signOut);
}

function renderPanel() {
  document.querySelectorAll('.side-nav button').forEach((b) => b.classList.toggle('active', b.dataset.tab === activeTab));
  if (activeTab === 'orders') renderOrders();
  if (activeTab === 'keys') renderKeys();
  if (activeTab === 'wallet') renderWallet();
  if (activeTab === 'profile') renderProfile();
}

async function init() {
  await renderShell('account');
  if (await handleAuthCallback()) toast(t('emailVerified'), 'success');
  user = await currentUser();
  if (!user) { location.href = `login.html?next=${encodeURIComponent('account.html')}`; return; }
  profile = await currentProfile();

  const welcome = document.getElementById('welcome-text');
  if (welcome) welcome.textContent = `${t('welcome')}, ${profile?.full_name || user.email.split('@')[0]}`;

  if (sb) {
    const { data, error } = await sb.from('orders')
      .select('*, order_items(id, product_id, quantity, price, key_texts, products(name_en, name_bn))')
      .eq('user_id', user.id).order('created_at', { ascending: false });
    if (error) console.error(error);
    orders = data || [];
    wallet = await getWallet();
    const { data: tx } = await sb.from('wallet_transactions').select('*')
      .eq('user_id', user.id).order('created_at', { ascending: false });
    walletTx = tx || [];
  }

  document.querySelectorAll('.side-nav button').forEach((b) => b.addEventListener('click', () => {
    activeTab = b.dataset.tab; renderPanel();
  }));

  const placed = new URLSearchParams(location.search).get('placed');
  if (placed) {
    activeTab = 'orders';
    const el = document.createElement('div');
    el.className = 'notice';
    el.textContent = `${t('orderNow')} ✓ #${placed.slice(0, 8).toUpperCase()}`;
    document.querySelector('main .container')?.prepend(el);
  }

  renderPanel();
  document.addEventListener('languagechange', renderPanel);
}

init();
