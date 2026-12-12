import { renderShell, sb, currentUser, requireAuth, esc, money, toast, formatDate } from './core.js';
import { confirmDialog, barChart, groupDaily, translateDom } from './ui.js';

const root = document.getElementById('reseller-root');
const $ = (id) => document.getElementById(id);
const fail = (e) => toast((e && e.message) || String(e), 'error');
const sum = (a, f) => a.reduce((s, x) => s + Number(f(x) || 0), 0);
const pill = (s, label) => `<span class="pill ${['approved', 'paid', 'delivered', 'completed', 'claimed', 'active'].includes(s) ? 'paid' : ['rejected', 'suspended', 'cancelled', 'out', 'reversed'].includes(s) ? 'rejected' : 'pending'}">${esc(label || s)}</span>`;
const table = (head, rows, empty) => rows.length ? `<div class="table-wrap"><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>` : `<div class="empty-state"><p>${empty}</p></div>`;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const LOW = 5;

let uid = null, profile = null, app = null, tab = 'overview', buying = null, timer = null;
let wallet = { balance: 0, frozen: false }, txs = [], orders = [], catalog = [], stock = {}, feed = [], phase = null, cash = [], phases = [], alerts = new Set();
let clientEmail = '', search = '', filter = 'all', feedAt = new Date();

async function init() {
  await renderShell('');
  if (!(await requireAuth())) return;
  if (!sb) { root.innerHTML = '<div class="card panel">Connection failed. Refresh the page.</div>'; return; }
  uid = (await currentUser()).id;
  const [p, a] = await Promise.all([
    sb.from('reseller_profiles').select('*').eq('user_id', uid).maybeSingle(),
    sb.from('reseller_applications').select('*').eq('user_id', uid).maybeSingle(),
  ]);
  if (p.error || a.error) {
    root.innerHTML = `<div class="card panel"><h2>Reseller system is not set up yet</h2><p class="muted">Run the seller/reseller SQL (setup-seller.html) in Supabase first.</p><p class="small muted">${esc((p.error || a.error).message)}</p></div>`;
    return;
  }
  profile = p.data; app = a.data;
  if (profile) { await loadAll(); draw(); } else renderApply();
}

/* ---------------- application ---------------- */
function renderApply() {
  if (app && app.status === 'pending') {
    root.innerHTML = `<div class="card panel"><div class="empty-state"><div class="big">⏳</div><h2>Application under review</h2><p class="muted">Business: <strong>${esc(app.business_name)}</strong>. An admin will review it soon.</p></div></div>`;
    translateDom(root); return;
  }
  const a = app || {};
  root.innerHTML = `<div class="card panel" style="max-width:720px;margin:auto"><h2>Become a reseller</h2>
    <p class="muted">Buy products at wholesale prices from your wallet and resell them to your own customers. An admin must approve your application.</p>
    ${a.status === 'rejected' ? `<div class="notice"><strong>Your last application was rejected.</strong><br>${esc(a.reject_reason || '')}</div>` : ''}
    <div class="form-grid">
      <div class="field"><label>Business name</label><input class="input" id="a-name" maxlength="60" value="${esc(a.business_name || '')}"></div>
      <div class="field"><label>Contact (email / Discord)</label><input class="input" id="a-contact" maxlength="120" value="${esc(a.contact || '')}"></div>
      <div class="field"><label>Phone</label><input class="input" id="a-phone" maxlength="30" value="${esc(a.phone || '')}"></div>
      <div class="field full"><label>About your business</label><textarea class="input" id="a-about" rows="3">${esc(a.about || '')}</textarea></div>
    </div><button class="btn" id="a-submit">Submit application</button></div>`;
  translateDom(root);
  $('a-submit').onclick = async () => {
    const v = (id) => $(id).value.trim();
    const row = { business_name: v('a-name'), contact: v('a-contact'), phone: v('a-phone'), about: v('a-about'), status: 'pending', reject_reason: '' };
    if (row.business_name.length < 2 || row.contact.length < 3 || row.phone.length < 6) return toast('Please fill every field correctly', 'error');
    const { error } = await (app ? sb.from('reseller_applications').update(row).eq('user_id', uid) : sb.from('reseller_applications').insert({ ...row, user_id: uid }));
    if (error) return fail(error);
    toast('Application submitted', 'success');
    app = (await sb.from('reseller_applications').select('*').eq('user_id', uid).maybeSingle()).data; renderApply();
  };
}

/* ---------------- data ---------------- */
async function loadAll() {
  const r = await Promise.all([
    sb.from('wallets').select('balance,frozen').eq('user_id', uid).maybeSingle(),
    sb.from('wallet_transactions').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(100),
    sb.rpc('my_reseller_orders'),
    sb.from('product_wholesale').select('wholesale_price,reseller_enabled,warranty_days,products!inner(id,name_en,desc_en,price,image_url,category,seller_id,seller_name,is_active,approval_status)').eq('reseller_enabled', true),
    sb.from('product_stock').select('product_id,available'),
    sb.rpc('reseller_feed'),
    sb.rpc('my_reseller_phase'),
    sb.from('reseller_cashback').select('*').eq('reseller_id', uid).order('created_at', { ascending: false }).limit(100),
    sb.from('reseller_phases').select('*').order('phase'),
    sb.from('stock_alerts').select('product_id').eq('user_id', uid),
  ]);
  const [w, t, o, c, s, f, ph, cb, pl, al] = r;
  r.slice(0, 5).forEach((x) => x.error && fail(x.error));
  wallet = w.data || { balance: 0, frozen: false }; txs = t.data || []; orders = o.data || [];
  catalog = (c.data || []).filter((x) => x.products && x.products.is_active && x.products.approval_status === 'approved');
  stock = Object.fromEntries((s.data || []).map((x) => [x.product_id, x.available]));
  feed = f.data || []; phase = (ph.data || [])[0] || null; cash = cb.data || []; phases = pl.data || [];
  alerts = new Set((al.data || []).map((x) => x.product_id)); feedAt = new Date();
}
const live = () => orders.filter((o) => o.status !== 'cancelled');
const profit = (o) => o.mode === 'customer' ? (Number(o.resale_price) - Number(o.unit_price)) * o.quantity : 0;
const monthStart = () => { const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); return d; };
const stockPill = (n) => n <= 0 ? pill('out', 'Out of stock') : n <= LOW ? pill('pending', 'Low stock') : pill('paid', 'In stock');

/* ---------------- shell: slide-in menu + top bar ---------------- */
const NAV = [['overview', '📊', 'Overview'], ['catalog', '📦', 'Product Catalog'], ['orders', '🧾', 'Orders'], ['wallet', '👛', 'Balance & Deposits'],
  ['dropship', '🚚', 'Dropshipping'], ['calc', '🧮', 'Margin Calculator'], ['cashback', '🎁', 'Cashback & Rewards'], ['alerts', '🔔', 'Stock Notifications']];

function draw() {
  clearInterval(timer);
  const initials = ((profile.business_name || 'R').match(/\b\w/g) || ['R']).slice(0, 2).join('').toUpperCase();
  root.innerHTML = `${profile.status !== 'approved' ? '<div class="notice">Your reseller account is suspended. Contact support.</div>' : ''}${wallet.frozen ? '<div class="notice">Your wallet is frozen. Contact support.</div>' : ''}
    <div class="rs-wrap"><div class="rs-shade" id="rs-shade"></div>
    <aside class="rs-drawer card" id="rs-drawer"><div class="rs-brand"><strong>${esc(profile.business_name)}</strong><small>RESELLER · ${esc(phase ? phase.phase_name : 'Phase 1')}</small></div>
      ${NAV.map(([k, i, l]) => `<button class="${k === tab ? 'active' : ''}" data-tab="${k}"><span>${i}</span>${l}</button>`).join('')}
      <div class="rs-user"><span class="rs-avatar">${esc(initials)}</span><div><div class="small">${esc(profile.business_name)}</div><a class="small" href="support.html">Support</a> · <a class="small" href="notifications.html">Notifications</a></div></div></aside>
    <div class="rs-main"><div class="rs-top card"><button class="rs-burger" id="rs-burger" aria-label="Menu">☰</button><strong>Resellers Panel</strong><span style="flex:1"></span><span class="rs-avatar">${esc(initials)}</span></div>
      <div id="r-panel"></div></div></div>`;
  const drawer = $('rs-drawer'), shade = $('rs-shade');
  const close = () => { drawer.classList.remove('open'); shade.classList.remove('open'); };
  $('rs-burger').onclick = () => { drawer.classList.add('open'); shade.classList.add('open'); };
  shade.onclick = close;
  root.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => { tab = b.dataset.tab; buying = null; close(); draw(); });
  translateDom($('rs-drawer'));
  ({ overview: vOverview, catalog: vCatalog, orders: vOrders, wallet: vWallet, dropship: vDropship, calc: vCalc, cashback: vCashback, alerts: vAlerts })[tab]();
}
const panel = (h) => { $('r-panel').innerHTML = h; translateDom($('r-panel')); };
const head = (t, sub) => `<div class="rs-head"><h1>${t}</h1><p class="muted">${sub}</p></div>`;
const stat = (l, v) => `<div class="card stat rs-stat"><div class="label">${l}</div><div class="value">${v}</div></div>`;

/* ---------------- overview + live stock feed ---------------- */
function feedHtml() {
  return `<div class="spread" style="margin-bottom:10px"><h3 style="margin:0">Live Stock Feed</h3><span class="muted small">Updated ${feedAt.toLocaleTimeString()} · auto-refresh 30s</span></div>
    <div class="rs-feed">${feed.map((f) => `<div class="rs-feed-row"><div><strong>${esc(f.name)}</strong><div class="muted small">restocked ${f.last_restock ? formatDate(f.last_restock, true) : '—'}</div></div><div class="rs-feed-n"><b>${f.available}</b> ${stockPill(Number(f.available))}</div></div>`).join('') || '<p class="muted">No resellable products yet.</p>'}</div>`;
}
function vOverview() {
  const L = live(), m0 = monthStart(), M = L.filter((o) => new Date(o.created_at) >= m0);
  panel(`${head('Overview', 'Your account, sales and live stock.')}
    <div class="stat-grid rs-stats">${stat('Phase', esc(phase ? phase.phase_name : 'Phase 1'))}${stat('Account Status', profile.status === 'approved' ? 'Active' : 'Suspended')}
      ${stat('Monthly Orders', M.length)}${stat('Total Orders', L.length)}${stat('Monthly Sales', money(sum(M, (o) => o.total)))}${stat('Wallet Balance', money(wallet.balance))}
      ${stat('Est. Monthly Profit', money(sum(M, profit)))}${stat('Cashback Earned', money(phase ? phase.cashback_earned : 0))}${stat('Cashback Available', money(phase ? phase.cashback_available : 0))}</div>
    <div class="card panel" style="margin:14px 0"><h3 style="margin-top:0">Spending, last 14 days</h3>${barChart(groupDaily(L, 'created_at', (o) => o.total, 14))}</div>
    <div class="card panel" id="feed-card">${feedHtml()}</div>`);
  timer = setInterval(async () => {
    const { data } = await sb.rpc('reseller_feed');
    if (!data || !$('feed-card')) return clearInterval(timer);
    feed = data; feedAt = new Date(); $('feed-card').innerHTML = feedHtml();
  }, 30000);
}

/* ---------------- catalog ---------------- */
function vCatalog() {
  if (buying) return vBuy();
  const q = search.toLowerCase();
  const list = catalog.filter((x) => (filter === 'all' || (filter === 'own' ? !x.products.seller_id : !!x.products.seller_id)) && x.products.name_en.toLowerCase().includes(q));
  panel(`${head('Product Catalog', 'Wholesale pricing and live stock.')}
    <div class="card panel" style="margin-bottom:14px"><h3 style="margin-top:0">Place a Reseller Order</h3>
      <div class="field"><label>Client email for dropshipping (optional)</label><input class="input" id="cl-email" type="email" placeholder="client@example.com" value="${esc(clientEmail)}"></div>
      <div class="row"><input class="input" id="cat-q" placeholder="Search products…" value="${esc(search)}">
      <select class="input" id="cat-f"><option value="all">All resellable products</option><option value="own" ${filter === 'own' ? 'selected' : ''}>VORTEXIA products</option><option value="sellers" ${filter === 'sellers' ? 'selected' : ''}>Other seller products</option></select></div>
      <p class="muted small" style="margin:6px 0 0">With a client email the order is delivered to your customer (dropshipping). Leave it empty to buy for yourself.</p></div>
    <div class="rs-grid">${list.map((x) => { const p = x.products, st = stock[p.id] || 0; return `<div class="card rs-card"><h4>${esc(p.name_en)}</h4>
      <div>${st > 0 ? pill(st <= LOW ? 'pending' : 'paid', `${st} in stock`) : pill('out', '0 in stock')}</div>
      <p class="muted small rs-desc">${esc(p.desc_en || '')}</p>
      <div class="rs-line"><span>Wholesale</span><b>${money(x.wholesale_price)}</b></div><div class="rs-line"><span>Retail</span><b>${money(p.price)}</b></div>
      <div class="rs-line"><span>Potential profit</span><b>${money(Number(p.price) - Number(x.wholesale_price))}</b></div><div class="rs-line"><span>Warranty</span><b>${x.warranty_days} days</b></div>
      <button class="btn" data-buy="${p.id}" ${st > 0 ? '' : 'disabled'}>📦 Place Order</button></div>`; }).join('') || '<p class="muted">No resellable products found.</p>'}</div>`);
  $('cl-email').oninput = (e) => { clientEmail = e.target.value.trim(); };
  $('cat-q').oninput = (e) => { search = e.target.value; vCatalog(); $('cat-q').focus(); $('cat-q').setSelectionRange(search.length, search.length); };
  $('cat-f').onchange = (e) => { filter = e.target.value; vCatalog(); };
  document.querySelectorAll('[data-buy]').forEach((b) => b.onclick = () => { buying = catalog.find((x) => x.products.id === b.dataset.buy); vCatalog(); });
}

function vBuy() {
  const x = buying, p = x.products, st = stock[p.id] || 0, isCust = EMAIL.test(clientEmail);
  panel(`${head('Place Order', esc(p.name_en))}<div class="card panel"><p class="muted">Wholesale <strong>${money(x.wholesale_price)}</strong> per unit · ${st} in stock · wallet <strong>${money(wallet.balance)}</strong> · warranty ${x.warranty_days} days</p>
    <div class="form-grid">
      <div class="field"><label>Purchase type</label><select class="input" id="b-mode"><option value="self" ${isCust ? '' : 'selected'}>Buy for myself</option><option value="customer" ${isCust ? 'selected' : ''}>Buy for a customer (dropshipping)</option></select></div>
      <div class="field"><label>Quantity</label><input class="input" id="b-qty" type="number" min="1" max="${Math.min(50, st)}" value="1"></div>
      <div class="field cust"><label>Customer email</label><input class="input" id="b-email" type="email" value="${esc(clientEmail)}"></div>
      <div class="field cust"><label>Your selling price (৳ per unit)</label><input class="input" id="b-resale" type="number" min="1" step="0.01" value="${p.price}"></div>
      <div class="field full cust"><label>Delivery details (what the customer needs)</label><textarea class="input" id="b-info" rows="2" maxlength="500"></textarea></div>
    </div><div class="notice" id="b-sum"></div>
    <div class="row"><button class="btn" id="b-go">Pay from wallet</button><button class="btn btn-outline" id="b-back">Back</button></div>
    <p class="muted small">For customer orders the supplier delivers directly to your customer and you are notified when it is done.</p></div>`);
  const key = (crypto.randomUUID && crypto.randomUUID()) || String(Date.now()) + Math.random();
  const calc = () => {
    const mode = $('b-mode').value, q = Math.max(1, Number($('b-qty').value) || 1);
    document.querySelectorAll('.cust').forEach((e) => { e.style.display = mode === 'customer' ? '' : 'none'; });
    $('b-sum').innerHTML = `Total to pay: <strong>${money(x.wholesale_price * q)}</strong>${mode === 'customer' ? ` · Estimated profit: <strong>${money((Number($('b-resale').value) - x.wholesale_price) * q)}</strong>` : ''}`;
  };
  ['b-mode', 'b-qty', 'b-resale'].forEach((id) => $(id).addEventListener('input', calc)); calc();
  $('b-back').onclick = () => { buying = null; vCatalog(); };
  $('b-go').onclick = async () => {
    const mode = $('b-mode').value, qty = Number($('b-qty').value);
    if (!(await confirmDialog(`Pay ${money(x.wholesale_price * qty)} from your wallet?`, 'Pay'))) return;
    $('b-go').disabled = true;
    const { error } = await sb.rpc('reseller_buy', { p_product: p.id, p_qty: qty, p_mode: mode, p_customer_email: mode === 'customer' ? $('b-email').value : null, p_delivery: $('b-info').value, p_resale: mode === 'customer' ? Number($('b-resale').value) : null, p_key: key });
    if (error) { $('b-go').disabled = false; return fail(error); }
    toast('Order placed', 'success'); buying = null; tab = 'orders'; await loadAll(); draw();
  };
}

/* ---------------- orders / dropshipping / wallet ---------------- */
const keyCell = (o) => {
  if (o.mode === 'customer' && o.status === 'processing') return '<span class="muted small">Waiting for the supplier. The keys appear here when the order is delivered.</span>';
  const msg = `Your ${o.product_name}:\n${o.key_texts.join('\n')}${o.supplier_note ? '\n' + o.supplier_note : ''}`;
  return `${o.key_texts.map((k) => `<code>${esc(k)}</code>`).join('<br>')}${o.supplier_note ? `<div class="muted small">${esc(o.supplier_note)}</div>` : ''}${o.key_texts.length ? `<div style="margin-top:6px"><button class="btn btn-sm btn-outline" data-copy="${encodeURIComponent(msg)}">Copy for customer</button></div>` : ''}`;
};
function bindCopy() {
  document.querySelectorAll('[data-copy]').forEach((b) => b.onclick = async () => {
    try { await navigator.clipboard.writeText(decodeURIComponent(b.dataset.copy)); toast('Copied. Paste it to your customer.', 'success'); } catch (e) { toast('Copy failed', 'error'); }
  });
}
function ordersTable(list, empty) {
  return table(['Date', 'Product', 'Qty', 'Wholesale total', 'Type', 'Customer', 'Est. profit', 'Status', 'Keys / note'], list.map((o) => `<tr><td>${formatDate(o.created_at, true)}</td><td>${esc(o.product_name)}</td><td>${o.quantity}</td><td>${money(o.total)}</td><td>${o.mode === 'self' ? 'Self' : 'Customer'}</td><td>${esc(o.customer_email || '')}</td><td>${o.mode === 'customer' && o.status !== 'cancelled' ? money(profit(o)) : '—'}</td><td>${pill(o.status)}</td>
    <td style="white-space:normal;max-width:260px">${keyCell(o)}</td></tr>`), empty);
}
function vOrders() { panel(`${head('Orders', 'Everything you bought.')}<div class="card panel">${ordersTable(orders, 'No orders yet.')}</div>`); bindCopy(); }
function vDropship() {
  const d = orders.filter((o) => o.mode === 'customer');
  panel(`${head('Dropshipping', 'We deliver straight to your customer.')}<div class="card panel"><div class="notice"><strong>How delivery works (manual):</strong> enter your customer's email in <strong>Product Catalog</strong> and place the order. Your wholesale price is taken from your wallet and the order is <em>Processing</em>. When the supplier marks it <em>Delivered</em>, the keys appear in the last column here. Press <strong>Copy for customer</strong> and send them to your customer yourself (WhatsApp, Discord, email…). The site does not send emails.</div>
    ${ordersTable(d, 'No dropshipping orders yet.')}</div>`); bindCopy();
}
function vWallet() {
  panel(`${head('Balance & Deposits', 'Top up your wallet and see every transaction.')}<div class="card panel"><div class="notice">Balance: <strong>${money(wallet.balance)}</strong>${wallet.frozen ? ' · <strong>frozen</strong>' : ''}</div>
    <h3>Add funds</h3><p class="muted small">Send money to the store's bKash / Nagad / Rocket number (shown at checkout), then submit the details. An admin verifies it before your wallet is credited.</p>
    <div class="form-grid"><div class="field"><label>Amount (৳)</label><input class="input" id="d-amt" type="number" min="50" step="0.01"></div>
      <div class="field"><label>Method</label><select class="input" id="d-method"><option>bkash</option><option>nagad</option><option>rocket</option></select></div>
      <div class="field"><label>Sender number</label><input class="input" id="d-sender" maxlength="30"></div>
      <div class="field"><label>Transaction ID</label><input class="input" id="d-tx" maxlength="60"></div></div>
    <button class="btn" id="d-go">Submit deposit</button>
    <h3 style="margin-top:22px">Transactions</h3>${table(['Date', 'Type', 'Amount', 'Status', 'Note'], txs.map((x) => `<tr><td>${formatDate(x.created_at, true)}</td><td>${esc(x.type)}</td><td>${money(x.amount)}</td><td>${pill(x.status)}</td><td>${esc(x.note || x.txid || '')}</td></tr>`), 'No transactions yet.')}</div>`);
  $('d-go').onclick = async () => {
    const { error } = await sb.rpc('reseller_deposit', { p_amount: Number($('d-amt').value), p_method: $('d-method').value, p_sender: $('d-sender').value, p_txid: $('d-tx').value });
    if (error) return fail(error);
    toast('Deposit submitted. Waiting for admin verification.', 'success'); await loadAll(); vWallet();
  };
}

/* ---------------- margin calculator ---------------- */
function vCalc() {
  panel(`${head('Margin Calculator', 'Check your profit before you buy.')}<div class="card panel"><div class="form-grid">
    <div class="field"><label>Wholesale price (৳)</label><input class="input" id="m-w" type="number" min="0" step="0.01" value="100"></div>
    <div class="field"><label>Your selling price (৳)</label><input class="input" id="m-s" type="number" min="0" step="0.01" value="150"></div>
    <div class="field"><label>Quantity</label><input class="input" id="m-q" type="number" min="1" value="1"></div>
    <div class="field"><label>Extra costs (% of selling price)</label><input class="input" id="m-f" type="number" min="0" max="100" step="0.1" value="0"></div></div>
    <div class="stat-grid rs-stats" id="m-out"></div><p class="muted small">Profit is an estimate, not guaranteed income.</p></div>`);
  const calc = () => {
    const w = Number($('m-w').value) || 0, s = Number($('m-s').value) || 0, q = Math.max(1, Number($('m-q').value) || 1), f = Number($('m-f').value) || 0;
    const rev = s * q, cost = w * q + rev * f / 100, pr = rev - cost;
    $('m-out').innerHTML = `${stat('Revenue', money(rev))}${stat('Total cost', money(cost))}${stat('Profit', money(pr))}${stat('Margin', (rev ? (pr / rev * 100) : 0).toFixed(1) + '%')}${stat('ROI', (cost ? (pr / cost * 100) : 0).toFixed(1) + '%')}`;
  };
  ['m-w', 'm-s', 'm-q', 'm-f'].forEach((id) => $(id).addEventListener('input', calc)); calc();
}

/* ---------------- cashback & rewards ---------------- */
function vCashback() {
  const ph = phase || { phase_name: 'Phase 1', cashback_percent: 0, month_spend: 0, cashback_available: 0, cashback_earned: 0 };
  const pct = ph.next_threshold ? Math.min(100, Math.round((ph.month_spend / ph.next_threshold) * 100)) : 100;
  panel(`${head('Cashback & Rewards', 'Spend more each month to unlock a higher phase.')}
    <div class="stat-grid rs-stats">${stat('Current phase', esc(ph.phase_name))}${stat('Cashback rate', `${ph.cashback_percent}%`)}${stat('Spent this month', money(ph.month_spend))}${stat('Cashback available', money(ph.cashback_available))}${stat('Cashback earned', money(ph.cashback_earned))}</div>
    <div class="card panel" style="margin:14px 0"><div class="spread"><strong>${ph.next_name ? `Next: ${esc(ph.next_name)} at ${money(ph.next_threshold)} / month` : 'You are in the top phase'}</strong><span class="muted small">${pct}%</span></div>
      <div class="rs-bar"><div style="width:${pct}%"></div></div>
      <button class="btn" id="cb-claim" style="margin-top:12px" ${Number(ph.cashback_available) > 0 ? '' : 'disabled'}>Claim ${money(ph.cashback_available)} to wallet</button></div>
    <div class="card panel"><h3 style="margin-top:0">Phases</h3>${table(['Phase', 'Monthly spend needed', 'Cashback'], phases.map((p) => `<tr><td>${esc(p.name)}</td><td>${money(p.min_monthly_spend)}</td><td>${p.cashback_percent}%</td></tr>`), 'No phases set.')}
    <h3>Cashback history</h3>${table(['Date', 'Rate', 'Amount', 'Status'], cash.map((c) => `<tr><td>${formatDate(c.created_at, true)}</td><td>${c.percent}%</td><td>${money(c.amount)}</td><td>${pill(c.status)}</td></tr>`), 'No cashback yet.')}
    <p class="muted small">Cashback is a percentage of each order and depends on how much you spent this month. If an order is cancelled, its unclaimed cashback is removed.</p></div>`);
  $('cb-claim').onclick = async () => { const { data, error } = await sb.rpc('claim_cashback'); if (error) return fail(error); toast(`${money(data)} added to your wallet`, 'success'); await loadAll(); vCashback(); };
}

/* ---------------- stock notifications ---------------- */
function vAlerts() {
  panel(`${head('Stock Notifications', 'Get a notification when a sold-out product is back.')}<div class="card panel">${table(['Product', 'Stock', ''], catalog.map((x) => { const p = x.products, st = stock[p.id] || 0; return `<tr><td>${esc(p.name_en)}</td><td>${stockPill(st)}</td><td>${alerts.has(p.id) ? `<button class="btn btn-sm btn-outline" data-al="${p.id}|off">✓ Notifying · Cancel</button>` : `<button class="btn btn-sm" data-al="${p.id}|on">Notify me</button>`}</td></tr>`; }), 'No resellable products yet.')}
    <p class="muted small">You will be notified once when the product is restocked. Notifications appear under 🔔.</p></div>`);
  document.querySelectorAll('[data-al]').forEach((b) => b.onclick = async () => {
    const [id, s] = b.dataset.al.split('|');
    const { error } = s === 'on' ? await sb.from('stock_alerts').insert({ user_id: uid, product_id: id }) : await sb.from('stock_alerts').delete().eq('user_id', uid).eq('product_id', id);
    if (error) return fail(error);
    if (s === 'on') alerts.add(id); else alerts.delete(id);
    vAlerts();
  });
}

init();
