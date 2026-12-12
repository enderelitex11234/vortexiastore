import { renderShell, sb, isAdmin, requireAuth, esc, money, toast, formatDate, CATEGORIES } from './core.js';
import { confirmDialog, promptDialog, infoDialog, downloadCsv, barChart, groupDaily, translateDom } from './ui.js';

const root = document.getElementById('mp-root');
const fail = (e) => toast((e && e.message) || String(e), 'error');
const sum = (a, f) => a.reduce((s, x) => s + Number(f(x) || 0), 0);
const pill = (s) => `<span class="pill ${['approved', 'paid', 'delivered', 'completed', 'answered', 'closed'].includes(s) ? 'paid' : ['rejected', 'suspended', 'cancelled', 'refunded'].includes(s) ? 'rejected' : 'pending'}">${esc(s)}</span>`;
const table = (head, rows, empty) => rows.length ? `<div class="table-wrap"><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>` : `<div class="empty-state"><p>${empty}</p></div>`;
const pendingFirst = (key) => (a, b) => (a[key] === 'pending' ? -1 : 1) - (b[key] === 'pending' ? -1 : 1);
const num = (c) => (c.trim() === '' ? null : Number(c));

let tab = 'overview';
let apps = [], rapps = [], sellers = [], resellers = [], prods = [], wds = [], earns = [];
const of = { status: '', seller: '', q: '' };

async function init() {
  await renderShell('');
  if (!(await requireAuth())) return;
  if (!sb || !(await isAdmin())) { root.innerHTML = '<div class="card panel"><h2>Admins only</h2></div>'; return; }
  await load(); draw();
}
async function load() {
  const r = await Promise.all([
    sb.from('seller_applications').select('*').order('created_at', { ascending: false }).limit(300),
    sb.from('reseller_applications').select('*').order('created_at', { ascending: false }).limit(300),
    sb.from('seller_profiles').select('*').order('created_at', { ascending: false }),
    sb.from('reseller_profiles').select('*').order('created_at', { ascending: false }),
    sb.from('products').select('id,name_en,price,approval_status,reject_reason,seller_id,seller_name,image_url,desc_en,category,created_at').not('seller_id', 'is', null).order('created_at', { ascending: false }).limit(500),
    sb.from('seller_withdrawals').select('*').order('created_at', { ascending: false }).limit(300),
    sb.from('seller_earnings').select('seller_id,gross,commission,net,refunded,created_at').limit(5000),
  ]);
  r.forEach((x) => x.error && fail(x.error));
  [apps, rapps, sellers, resellers, prods, wds, earns] = r.map((x) => x.data || []);
}
async function emailMap(ids) {
  const u = [...new Set(ids.filter(Boolean))]; if (!u.length) return {};
  const { data } = await sb.from('profiles').select('id,email').in('id', u);
  return Object.fromEntries((data || []).map((x) => [x.id, x.email]));
}
const shop = (id) => (sellers.find((s) => s.user_id === id) || {}).shop_name || 'Unknown';
const biz = (id) => (resellers.find((s) => s.user_id === id) || {}).business_name || 'Unknown';
const liveEarn = () => earns.filter((x) => !x.refunded);

const TABS = () => [
  ['overview', '📊 Overview'], ['apps', `📝 Applications${cnt(apps) + cnt(rapps) ? ` (${cnt(apps) + cnt(rapps)})` : ''}`], ['sellers', '🏪 Sellers'], ['resellers', '🔁 Resellers'],
  ['products', `📦 Product approvals${prods.filter((x) => x.approval_status === 'pending').length ? ` (${prods.filter((x) => x.approval_status === 'pending').length})` : ''}`],
  ['pricing', '🏷️ Reseller pricing'], ['phases', '🏅 Phases & cashback'], ['orders', '🧾 Orders'], ['rorders', '🔄 Reseller orders'], ['deposits', '💳 Deposits'], ['wallets', '👛 Wallets'],
  ['wd', `🏦 Withdrawals${wds.filter((x) => x.status === 'pending').length ? ` (${wds.filter((x) => x.status === 'pending').length})` : ''}`],
  ['cats', '🗂️ Categories'], ['tickets', '🎫 Tickets'], ['logs', '📜 Activity log'], ['reports', '📈 Reports'],
];
const cnt = (a) => a.filter((x) => x.status === 'pending').length;

function draw() {
  root.innerHTML = `<div class="section-head"><div><h1>Marketplace admin</h1><p class="muted">Sellers, resellers, orders, wallets and reports. <a href="admin.html">← Store admin</a></p></div></div>
    <div class="account-layout"><aside class="card side-nav">${TABS().map(([k, l]) => `<button data-tab="${k}" class="${k === tab ? 'active' : ''}">${l}</button>`).join('')}</aside><div class="card panel" id="mp-panel"><p class="muted">Loading…</p></div></div>`;
  root.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => { tab = b.dataset.tab; draw(); });
  translateDom(root);
  const v = { overview: vOverview, apps: vApps, sellers: vSellers, resellers: vResellers, products: vProducts, pricing: vPricing, phases: vPhases, orders: vOrders, rorders: vROrders, deposits: vDeposits, wallets: vWallets, wd: vWd, cats: vCats, tickets: vTickets, logs: vLogs, reports: vReports }[tab];
  Promise.resolve(v()).catch(fail);
}
const panel = (h) => { const p = document.getElementById('mp-panel'); p.innerHTML = h; translateDom(p); };
const on = (sel, key, f) => document.querySelectorAll(sel).forEach((b) => b.onclick = () => f(b.dataset[key]));
async function act(fn, args, okMsg) {
  const { error } = await sb.rpc(fn, args);
  if (error) return fail(error);
  toast(okMsg, 'success'); await load(); draw();
}
const percent = async (msg) => {
  const c = await promptDialog(msg, { placeholder: 'e.g. 8 (empty = default)' });
  if (c === null) return undefined;
  if (c !== '' && !(Number(c) >= 0 && Number(c) <= 100)) { toast('Enter a number from 0 to 100', 'error'); return undefined; }
  return num(c);
};

/* ---------- overview ---------- */
async function vOverview() {
  const { data: s } = await sb.from('settings').select('value').eq('key', 'default_commission').maybeSingle();
  const stat = (l, v, i) => `<div class="card stat"><span class="icon">${i}</span><div class="label">${l}</div><div class="value">${v}</div></div>`;
  const L = liveEarn();
  panel(`<div class="stat-grid">${stat('Sellers', sellers.length, '🏪')}${stat('Resellers', resellers.length, '🔁')}${stat('Pending applications', cnt(apps) + cnt(rapps), '📝')}
    ${stat('Products to approve', prods.filter((x) => x.approval_status === 'pending').length, '📦')}${stat('Pending withdrawals', wds.filter((x) => x.status === 'pending').length, '🏦')}
    ${stat('Seller sales (gross)', money(sum(L, (x) => x.gross)), '💵')}${stat('Commission revenue', money(sum(L, (x) => x.commission)), '🏷️')}${stat('Paid out', money(sum(wds.filter((x) => x.status === 'paid'), (x) => x.amount)), '✅')}</div>
    <h3>Commission revenue, last 14 days</h3>${barChart(groupDaily(L, 'created_at', (x) => x.commission, 14))}
    <h3>Default commission</h3><div class="row"><input class="input" id="dc" type="number" min="0" max="100" step="0.01" value="${s && s.value ? esc(s.value) : 10}"><button class="btn" id="dc-save">Save commission</button></div>
    <p class="muted small">Applies to sellers without their own commission. Each sale uses the rate at the time of the sale. VORTEXIA's own products pay no commission.</p>`);
  document.getElementById('dc-save').onclick = () => act('set_default_commission', { p_percent: Number(document.getElementById('dc').value) }, 'Default commission saved');
}

/* ---------- applications ---------- */
function vApps() {
  const sTable = table(['Date', 'Shop', 'Contact', 'Phone', 'Payout', 'About', 'Status', ''], [...apps].sort(pendingFirst('status')).map((a) => `<tr><td>${formatDate(a.created_at)}</td><td>${esc(a.shop_name)}</td><td>${esc(a.contact)}</td><td>${esc(a.phone)}</td><td>${esc(a.payout_method)} ${esc(a.payout_number)}</td><td style="white-space:normal;max-width:200px">${esc(a.about)}</td><td>${pill(a.status)}${a.reject_reason ? `<div class="small muted">${esc(a.reject_reason)}</div>` : ''}</td>
    <td>${a.status === 'pending' ? `<button class="btn btn-sm btn-success" data-appok="${a.id}">Approve</button> <button class="btn btn-sm btn-danger" data-appno="${a.id}">Reject</button>` : ''}</td></tr>`), 'No seller applications.');
  const rTable = table(['Date', 'Business', 'Contact', 'Phone', 'About', 'Status', ''], [...rapps].sort(pendingFirst('status')).map((a) => `<tr><td>${formatDate(a.created_at)}</td><td>${esc(a.business_name)}</td><td>${esc(a.contact)}</td><td>${esc(a.phone)}</td><td style="white-space:normal;max-width:200px">${esc(a.about)}</td><td>${pill(a.status)}${a.reject_reason ? `<div class="small muted">${esc(a.reject_reason)}</div>` : ''}</td>
    <td>${a.status === 'pending' ? `<button class="btn btn-sm btn-success" data-rok="${a.id}">Approve</button> <button class="btn btn-sm btn-danger" data-rno="${a.id}">Reject</button>` : ''}</td></tr>`), 'No reseller applications.');
  panel(`<h2>Seller applications</h2>${sTable}<h2 style="margin-top:26px">Reseller applications</h2>${rTable}`);
  on('[data-appok]', 'appok', async (id) => { const c = await percent('Commission % for this seller (leave empty for the default):'); if (c !== undefined) act('review_seller_application', { p_id: id, p_approve: true, p_reason: '', p_commission: c }, 'Seller approved'); });
  on('[data-appno]', 'appno', async (id) => { const r = await promptDialog('Rejection reason (shown to the applicant):', { multiline: true }); if (r) act('review_seller_application', { p_id: id, p_approve: false, p_reason: r, p_commission: null }, 'Application rejected'); });
  on('[data-rok]', 'rok', (id) => act('review_reseller_application', { p_id: id, p_approve: true, p_reason: '' }, 'Reseller approved'));
  on('[data-rno]', 'rno', async (id) => { const r = await promptDialog('Rejection reason (shown to the applicant):', { multiline: true }); if (r) act('review_reseller_application', { p_id: id, p_approve: false, p_reason: r }, 'Application rejected'); });
}

/* ---------- sellers / resellers ---------- */
function vSellers() {
  panel(`<h2>Sellers</h2>${table(['Shop', 'Status', 'Commission', 'Sales', 'Commission earned', 'Net', 'Paid / pending out', ''], sellers.map((s) => {
    const e = liveEarn().filter((x) => x.seller_id === s.user_id), w = wds.filter((x) => x.seller_id === s.user_id);
    return `<tr><td>${esc(s.shop_name)}</td><td>${pill(s.status)}</td><td>${s.commission_percent == null ? 'default' : s.commission_percent + '%'}</td><td>${money(sum(e, (x) => x.gross))}</td><td>${money(sum(e, (x) => x.commission))}</td><td>${money(sum(e, (x) => x.net))}</td>
      <td>${money(sum(w.filter((x) => x.status === 'paid'), (x) => x.amount))} / ${money(sum(w.filter((x) => x.status === 'pending'), (x) => x.amount))}</td>
      <td><button class="btn btn-sm btn-outline" data-comm="${s.user_id}">Commission</button> <button class="btn btn-sm ${s.status === 'approved' ? 'btn-danger' : 'btn-success'}" data-stat="${s.user_id}|${s.status === 'approved' ? 'suspended' : 'approved'}">${s.status === 'approved' ? 'Suspend' : 'Reactivate'}</button></td></tr>`;
  }), 'No sellers yet.')}`);
  on('[data-comm]', 'comm', async (id) => { const c = await percent('New commission % for this seller (empty = default). Applies to future sales:'); if (c !== undefined) act('set_seller_commission', { p_user: id, p_percent: c }, 'Commission updated'); });
  on('[data-stat]', 'stat', async (v) => { const [id, st] = v.split('|'); if (await confirmDialog(st === 'suspended' ? 'Suspend this seller? Their products will be hidden.' : 'Reactivate this seller?')) act('set_seller_status', { p_user: id, p_status: st }, 'Updated'); });
}
async function vResellers() {
  const { data: ws } = await sb.rpc('admin_wallets');
  const wm = Object.fromEntries((ws || []).map((w) => [w.user_id, w]));
  panel(`<h2>Resellers</h2>${table(['Business', 'Status', 'Wallet', 'Customer orders', 'Seller products', ''], resellers.map((r) => `<tr><td>${esc(r.business_name)}</td><td>${pill(r.status)}</td><td>${wm[r.user_id] ? money(wm[r.user_id].balance) + (wm[r.user_id].frozen ? ' (frozen)' : '') : '—'}</td>
    <td>${r.allow_customer_orders ? 'Allowed' : 'Blocked'}</td><td>${r.allow_seller_products ? 'Allowed' : 'Blocked'}</td>
    <td><button class="btn btn-sm btn-outline" data-perm="${r.user_id}">Permissions</button> <button class="btn btn-sm ${r.status === 'approved' ? 'btn-danger' : 'btn-success'}" data-rstat="${r.user_id}|${r.status === 'approved' ? 'suspended' : 'approved'}">${r.status === 'approved' ? 'Suspend' : 'Reactivate'}</button></td></tr>`), 'No resellers yet.')}`);
  on('[data-perm]', 'perm', async (id) => {
    const r = resellers.find((x) => x.user_id === id);
    const c = await confirmDialog(`Allow "${r.business_name}" to buy FOR CUSTOMERS? (Currently ${r.allow_customer_orders ? 'allowed' : 'blocked'}). OK = allow, Cancel = block.`, 'Allow');
    const s = await confirmDialog('Allow buying other SELLERS\' products? OK = allow, Cancel = block.', 'Allow');
    act('set_reseller_permissions', { p_user: id, p_customer: c, p_seller: s }, 'Permissions updated');
  });
  on('[data-rstat]', 'rstat', async (v) => { const [id, st] = v.split('|'); if (await confirmDialog(st === 'suspended' ? 'Suspend this reseller?' : 'Reactivate this reseller?')) act('set_reseller_status', { p_user: id, p_status: st }, 'Updated'); });
}

/* ---------- products + reseller pricing ---------- */
function vProducts() {
  panel(`<h2>Seller products</h2>${table(['Product', 'Seller', 'Price', 'Details', 'Status', ''], [...prods].sort(pendingFirst('approval_status')).map((p) => `<tr><td>${p.image_url ? `<img src="${esc(p.image_url)}" alt="" style="width:36px;height:36px;object-fit:cover;border-radius:6px;vertical-align:middle"> ` : ''}${esc(p.name_en)}</td><td>${esc(p.seller_name || shop(p.seller_id))}</td><td>${money(p.price)}</td>
    <td style="white-space:normal;max-width:240px">${esc(p.category)} · ${esc((p.desc_en || '').slice(0, 120))}</td><td>${pill(p.approval_status)}${p.reject_reason ? `<div class="small muted">${esc(p.reject_reason)}</div>` : ''}</td>
    <td>${p.approval_status !== 'approved' ? `<button class="btn btn-sm btn-success" data-pok="${p.id}">Approve</button> ` : ''}${p.approval_status !== 'rejected' ? `<button class="btn btn-sm btn-danger" data-pno="${p.id}">Reject</button>` : ''}</td></tr>`), 'No seller products yet.')}`);
  on('[data-pok]', 'pok', (id) => act('review_product', { p_id: id, p_approve: true, p_reason: '' }, 'Product approved'));
  on('[data-pno]', 'pno', async (id) => { const r = await promptDialog('Rejection reason (shown to the seller):', { multiline: true }); if (r) act('review_product', { p_id: id, p_approve: false, p_reason: r }, 'Product rejected'); });
}
async function vPricing() {
  const [p, w] = await Promise.all([sb.from('products').select('id,name_en,price,seller_name,is_active,approval_status').order('created_at', { ascending: false }).limit(300), sb.from('product_wholesale').select('*')]);
  if (p.error) return fail(p.error);
  const wm = Object.fromEntries((w.data || []).map((x) => [x.product_id, x]));
  panel(`<h2>Reseller pricing</h2><p class="muted small">Set the wholesale price resellers pay and switch reselling on or off per product. Wholesale must not be above the retail price. Retail prices are edited in Store admin.</p>
    ${table(['Product', 'Seller', 'Retail', 'Wholesale (৳)', 'Warranty (days)', 'Reselling', ''], (p.data || []).map((x) => `<tr><td>${esc(x.name_en)}</td><td>${esc(x.seller_name || 'VORTEXIA')}</td><td>${money(x.price)}</td>
      <td><input class="input" style="width:110px" type="number" min="0" step="0.01" data-w="${x.id}" value="${wm[x.id] ? wm[x.id].wholesale_price : ''}"></td>
      <td><input class="input" style="width:80px" type="number" min="0" max="3650" data-wd="${x.id}" value="${wm[x.id] ? wm[x.id].warranty_days || 0 : 0}"></td>
      <td><select class="input" style="width:90px" data-e="${x.id}"><option value="1" ${!wm[x.id] || wm[x.id].reseller_enabled ? 'selected' : ''}>On</option><option value="0" ${wm[x.id] && !wm[x.id].reseller_enabled ? 'selected' : ''}>Off</option></select></td>
      <td><button class="btn btn-sm" data-wsave="${x.id}">Save</button></td></tr>`), 'No products.')}`);
  on('[data-wsave]', 'wsave', async (id) => {
    const v = Number(document.querySelector(`[data-w="${id}"]`).value), en = document.querySelector(`[data-e="${id}"]`).value === '1';
    const r = v > 0 ? await sb.from('product_wholesale').upsert({ product_id: id, wholesale_price: v, reseller_enabled: en, warranty_days: Number(document.querySelector(`[data-wd="${id}"]`).value) || 0 }) : await sb.from('product_wholesale').delete().eq('product_id', id);
    if (r.error) return fail(r.error);
    toast(v > 0 ? 'Saved' : 'Removed from reselling', 'success');
  });
}

async function vPhases() {
  const { data, error } = await sb.from('reseller_phases').select('*').order('phase');
  if (error) return fail(error);
  panel(`<h2>Phases &amp; cashback</h2><p class="muted small">A reseller's phase depends on how much they spend in the current calendar month. The cashback % is applied to each new order.</p>
    ${table(['Phase', 'Name', 'Monthly spend needed (৳)', 'Cashback %', ''], [...(data || []), { phase: '', name: '', min_monthly_spend: '', cashback_percent: '', isNew: true }].map((p) => `<tr><td><input class="input" style="width:70px" type="number" min="1" max="10" data-pp="${p.isNew ? 'new' : p.phase}" value="${p.phase}" ${p.isNew ? '' : 'disabled'}></td>
      <td><input class="input" data-pn="${p.isNew ? 'new' : p.phase}" value="${esc(p.name)}"></td><td><input class="input" style="width:130px" type="number" min="0" step="0.01" data-pm="${p.isNew ? 'new' : p.phase}" value="${p.min_monthly_spend}"></td>
      <td><input class="input" style="width:90px" type="number" min="0" max="100" step="0.01" data-pc="${p.isNew ? 'new' : p.phase}" value="${p.cashback_percent}"></td>
      <td><button class="btn btn-sm" data-psave="${p.isNew ? 'new' : p.phase}">${p.isNew ? 'Add' : 'Save'}</button> ${p.isNew ? '' : `<button class="btn btn-sm btn-danger" data-pdel="${p.phase}">Delete</button>`}</td></tr>`), '')}`);
  on('[data-psave]', 'psave', async (k) => {
    const g = (a) => document.querySelector(`[data-${a}="${k}"]`).value;
    const row = { phase: Number(g('pp')), name: g('pn').trim(), min_monthly_spend: Number(g('pm')), cashback_percent: Number(g('pc')) };
    if (!(row.phase >= 1 && row.phase <= 10) || !row.name) return toast('Enter a phase number (1-10) and a name', 'error');
    const { error: e } = await sb.from('reseller_phases').upsert(row); if (e) return fail(e); toast('Saved', 'success'); vPhases();
  });
  on('[data-pdel]', 'pdel', async (k) => { if (!(await confirmDialog('Delete this phase?', 'Delete'))) return; const { error: e } = await sb.from('reseller_phases').delete().eq('phase', Number(k)); if (e) return fail(e); vPhases(); });
}

/* ---------- orders / reseller orders ---------- */
async function vOrders() {
  const { data, error } = await sb.from('orders').select('id,created_at,total,payment_method,txid,status,user_id,order_items(quantity,price,products(name_en,seller_id,seller_name))').order('created_at', { ascending: false }).limit(300);
  if (error) return fail(error);
  const em = await emailMap(data.map((o) => o.user_id));
  const draw2 = () => {
    const q = of.q.toLowerCase();
    const L = data.filter((o) => (!of.status || o.status === of.status)
      && (!of.seller || (of.seller === 'own' ? o.order_items.some((i) => !i.products?.seller_id) : o.order_items.some((i) => i.products?.seller_id === of.seller)))
      && (!q || (em[o.user_id] || '').toLowerCase().includes(q) || o.id.includes(q) || (o.txid || '').toLowerCase().includes(q)));
    document.getElementById('ord-table').innerHTML = table(['Date', 'Order', 'Customer', 'Items', 'Total', 'Payment', 'Status', ''], L.map((o) => `<tr><td>${formatDate(o.created_at, true)}</td><td>#${o.id.slice(0, 8).toUpperCase()}</td><td>${esc(em[o.user_id] || '')}</td>
      <td style="white-space:normal;max-width:220px">${o.order_items.map((i) => `${i.quantity}× ${esc(i.products?.name_en || '?')}`).join('<br>')}</td><td>${money(o.total)}</td><td>${esc(o.payment_method)}<div class="small muted">${esc(o.txid || '')}</div></td><td>${pill(o.status)}</td>
      <td>${o.status === 'pending' ? `<button class="btn btn-sm btn-success" data-oap="${o.id}">Approve</button> <button class="btn btn-sm btn-danger" data-orj="${o.id}">Reject</button>` : ''}${o.status === 'paid' ? `<button class="btn btn-sm btn-outline" data-orf="${o.id}">Refund</button>` : ''}</td></tr>`), 'No orders match.');
    translateDom(document.getElementById('ord-table'));
    const reload = () => vOrders();
    on('[data-oap]', 'oap', async (id) => { if (!(await confirmDialog('Approve this order? Keys are delivered right away.', 'Approve'))) return; const { error: e } = await sb.rpc('approve_order', { p_order_id: id }); if (e) return fail(e); toast('Approved', 'success'); reload(); });
    on('[data-orj]', 'orj', async (id) => { if (!(await confirmDialog('Reject this order?', 'Reject'))) return; const { error: e } = await sb.rpc('reject_order', { p_order_id: id }); if (e) return fail(e); toast('Rejected', 'success'); reload(); });
    on('[data-orf]', 'orf', async (id) => { const r = await promptDialog('Refund this order to the customer\'s wallet. Reason:', { multiline: true, okLabel: 'Refund' }); if (!r) return; const { error: e } = await sb.rpc('admin_refund_order', { p_order: id, p_reason: r }); if (e) return fail(e); toast('Refunded to wallet', 'success'); reload(); });
  };
  panel(`<h2>Orders</h2><div class="row" style="margin-bottom:12px">
    <select class="input" id="of-s"><option value="">All statuses</option>${['pending', 'paid', 'rejected', 'refunded'].map((s) => `<option ${of.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
    <select class="input" id="of-sel"><option value="">All sellers</option><option value="own" ${of.seller === 'own' ? 'selected' : ''}>VORTEXIA products</option>${sellers.map((s) => `<option value="${s.user_id}" ${of.seller === s.user_id ? 'selected' : ''}>${esc(s.shop_name)}</option>`).join('')}</select>
    <input class="input" id="of-q" placeholder="Customer email, order ID or TXID" value="${esc(of.q)}"></div><div id="ord-table"></div>
    <p class="muted small">Refund credits the customer's wallet and removes the seller's earning for that order. Used keys are not returned to stock. Showing the latest 300 orders.</p>`);
  document.getElementById('of-s').onchange = (e) => { of.status = e.target.value; draw2(); };
  document.getElementById('of-sel').onchange = (e) => { of.seller = e.target.value; draw2(); };
  document.getElementById('of-q').oninput = (e) => { of.q = e.target.value; draw2(); };
  draw2();
}
async function vROrders() {
  const { data, error } = await sb.rpc('admin_reseller_orders');
  if (error) return fail(error);
  panel(`<h2>Reseller orders</h2>${table(['Date', 'Reseller', 'Product', 'Supplier', 'Qty', 'Total', 'Type', 'Customer', 'Status', ''], (data || []).map((o) => `<tr><td>${formatDate(o.created_at, true)}</td><td>${esc(o.reseller_name)}</td><td>${esc(o.product_name)}</td><td>${esc(o.supplier_name)}</td><td>${o.quantity}</td><td>${money(o.total)}</td><td>${o.mode}</td>
    <td style="white-space:normal;max-width:200px">${esc(o.customer_email || '')}<div class="small muted">${esc(o.delivery_info || '')}</div></td><td>${pill(o.status)}</td>
    <td>${o.status === 'processing' ? `<button class="btn btn-sm btn-success" data-rd="${o.id}">Mark delivered</button> ` : ''}${o.status !== 'cancelled' ? `<button class="btn btn-sm btn-danger" data-rc="${o.id}">Cancel &amp; refund</button>` : ''}</td></tr>`), 'No reseller orders yet.')}`);
  on('[data-rd]', 'rd', async (id) => { const n = await promptDialog('Delivery note (optional). Marking delivered releases the keys to the reseller, who passes them to their customer.', { okLabel: 'Mark delivered' }); if (n === null) return; const { error: e } = await sb.rpc('mark_reseller_delivered', { p_id: id, p_note: n }); if (e) return fail(e); toast('Delivered', 'success'); vROrders(); });
  on('[data-rc]', 'rc', async (id) => { const r = await promptDialog('Cancel this order and refund the reseller\'s wallet. Reason:', { okLabel: 'Cancel order' }); if (!r) return; const { error: e } = await sb.rpc('admin_cancel_reseller_order', { p_id: id, p_reason: r }); if (e) return fail(e); toast('Cancelled and refunded', 'success'); await load(); vROrders(); });
}

/* ---------- deposits / wallets / withdrawals ---------- */
async function vDeposits() {
  const { data, error } = await sb.from('wallet_transactions').select('*').eq('type', 'topup').order('created_at', { ascending: false }).limit(200);
  if (error) return fail(error);
  const em = await emailMap(data.map((x) => x.user_id));
  panel(`<h2>Wallet deposits</h2><div class="notice">Check the TXID and sender number in your own bKash / Nagad / Rocket account before approving.</div>${table(['Date', 'User', 'Amount', 'Method', 'Sender', 'TXID', 'Status', ''], [...data].sort(pendingFirst('status')).map((x) => `<tr><td>${formatDate(x.created_at, true)}</td><td>${esc(em[x.user_id] || '')}</td><td><strong>${money(x.amount)}</strong></td><td>${esc(x.payment_method)}</td><td>${esc(x.sender_number || '')}</td><td>${esc(x.txid)}</td><td>${pill(x.status)}</td>
    <td>${x.status === 'pending' ? `<button class="btn btn-sm btn-success" data-dok="${x.id}">Approve</button> <button class="btn btn-sm btn-danger" data-dno="${x.id}">Reject</button>` : ''}</td></tr>`), 'No deposits yet.')}`);
  on('[data-dok]', 'dok', async (id) => { if (!(await confirmDialog('You verified the payment. Credit the wallet?', 'Approve'))) return; const { error: e } = await sb.rpc('approve_wallet_transaction', { p_id: id }); if (e) return fail(e); toast('Wallet credited', 'success'); vDeposits(); });
  on('[data-dno]', 'dno', async (id) => { if (!(await confirmDialog('Reject this deposit?', 'Reject'))) return; const { error: e } = await sb.rpc('reject_wallet_transaction', { p_id: id }); if (e) return fail(e); toast('Rejected', 'success'); vDeposits(); });
}
async function vWallets() {
  const { data, error } = await sb.rpc('admin_wallets');
  if (error) return fail(error);
  panel(`<h2>Wallets</h2>${table(['User', 'Balance', 'Status', ''], (data || []).map((w) => `<tr><td>${esc(w.email || w.user_id)}</td><td>${money(w.balance)}</td><td>${w.frozen ? pill('suspended').replace('suspended', 'frozen') : pill('approved').replace('approved', 'active')}</td>
    <td><button class="btn btn-sm btn-outline" data-led="${w.user_id}">Ledger</button> <button class="btn btn-sm btn-outline" data-adj="${w.user_id}">Adjust</button> <button class="btn btn-sm ${w.frozen ? 'btn-success' : 'btn-danger'}" data-frz="${w.user_id}|${w.frozen ? 'off' : 'on'}">${w.frozen ? 'Unfreeze' : 'Freeze'}</button></td></tr>`), 'No wallets yet.')}
    <p class="muted small">A frozen wallet cannot be spent or credited. Unfreeze it before adjusting or approving deposits.</p>`);
  on('[data-frz]', 'frz', async (v) => { const [id, s] = v.split('|'); if (await confirmDialog(s === 'on' ? 'Freeze this wallet?' : 'Unfreeze this wallet?')) { const { error: e } = await sb.rpc('set_wallet_frozen', { p_user: id, p_frozen: s === 'on' }); if (e) return fail(e); toast('Updated', 'success'); vWallets(); } });
  on('[data-adj]', 'adj', async (id) => {
    const a = await promptDialog('Amount to add (use a minus sign to subtract):', { placeholder: 'e.g. 100 or -50' }); if (!a || !Number(a)) return;
    const n = await promptDialog('Reason (saved in the ledger):', { okLabel: 'Apply' }); if (n === null) return;
    const { error: e } = await sb.rpc('adjust_wallet', { p_user_id: id, p_amount: Number(a), p_note: n }); if (e) return fail(e); toast('Wallet adjusted', 'success'); vWallets();
  });
  on('[data-led]', 'led', async (id) => {
    const { data: t } = await sb.from('wallet_transactions').select('*').eq('user_id', id).order('created_at', { ascending: false }).limit(40);
    infoDialog(`<h3 style="margin-top:0">Wallet ledger</h3><div style="max-height:50vh;overflow:auto">${table(['Date', 'Type', 'Amount', 'Status', 'Note'], (t || []).map((x) => `<tr><td>${formatDate(x.created_at, true)}</td><td>${esc(x.type)}</td><td>${money(x.amount)}</td><td>${esc(x.status)}</td><td style="white-space:normal">${esc(x.note || x.txid || '')}</td></tr>`), 'No transactions.')}</div>`);
  });
}
function vWd() {
  panel(`<h2>Withdrawal requests</h2><div class="notice">Send the money manually from your own bKash / Nagad / Rocket, then press "Mark paid" and enter the payment TXID.</div>${table(['Date', 'Seller', 'Amount', 'Method', 'Send to', 'Status', 'Note', ''], [...wds].sort(pendingFirst('status')).map((w) => `<tr><td>${formatDate(w.created_at, true)}</td><td>${esc(shop(w.seller_id))}</td><td><strong>${money(w.amount)}</strong></td><td>${esc(w.method)}</td><td>${esc(w.account_number)}</td><td>${pill(w.status)}</td><td>${esc(w.reference || w.reject_reason || '')}</td>
    <td>${w.status === 'pending' ? `<button class="btn btn-sm btn-success" data-wpaid="${w.id}">Mark paid</button> <button class="btn btn-sm btn-danger" data-wno="${w.id}">Reject</button>` : ''}</td></tr>`), 'No withdrawal requests.')}`);
  on('[data-wpaid]', 'wpaid', async (id) => { const r = await promptDialog('Payment reference / TXID of the payout you sent:'); if (r) act('review_withdrawal', { p_id: id, p_paid: true, p_reference: r, p_reason: '' }, 'Marked as paid'); });
  on('[data-wno]', 'wno', async (id) => { const r = await promptDialog('Rejection reason:', { multiline: true }); if (r) act('review_withdrawal', { p_id: id, p_paid: false, p_reference: '', p_reason: r }, 'Withdrawal rejected'); });
}

/* ---------- categories / tickets / logs / reports ---------- */
async function vCats() {
  const { data, error } = await sb.from('categories').select('*').order('sort');
  if (error) return fail(error);
  panel(`<h2>Categories</h2><div class="form-grid"><div class="field"><label>ID (a-z, 0-9, -)</label><input class="input" id="c-id" maxlength="30"></div><div class="field"><label>Icon</label><input class="input" id="c-ic" value="📦" maxlength="4"></div>
    <div class="field"><label>Name (English)</label><input class="input" id="c-en"></div><div class="field"><label>Name (Bangla)</label><input class="input" id="c-bn"></div><div class="field"><label>Order</label><input class="input" id="c-so" type="number" value="${(data || []).length + 1}"></div></div>
    <button class="btn" id="c-add">Add / update category</button>
    ${table(['Order', 'Icon', 'ID', 'English', 'Bangla', ''], (data || []).map((c) => `<tr><td>${c.sort}</td><td>${esc(c.icon)}</td><td>${esc(c.id)}</td><td>${esc(c.name_en)}</td><td>${esc(c.name_bn)}</td><td><button class="btn btn-sm btn-danger" data-cd="${c.id}">Delete</button></td></tr>`), 'No categories.')}
    <p class="muted small">A category that still has products cannot be deleted. Changes show in the store after a page refresh.</p>`);
  document.getElementById('c-add').onclick = async () => {
    const g = (i) => document.getElementById(i).value.trim();
    const row = { id: g('c-id').toLowerCase(), icon: g('c-ic') || '📦', name_en: g('c-en'), name_bn: g('c-bn') || g('c-en'), sort: Number(g('c-so')) || 0 };
    if (!/^[a-z0-9-]{2,30}$/.test(row.id) || !row.name_en) return toast('Enter a valid ID and an English name', 'error');
    const { error: e } = await sb.from('categories').upsert(row); if (e) return fail(e); toast('Saved', 'success'); vCats();
  };
  on('[data-cd]', 'cd', async (id) => {
    const { count } = await sb.from('products').select('id', { count: 'exact', head: true }).eq('category', id);
    if (count) return toast(`${count} product(s) still use this category`, 'error');
    if (!(await confirmDialog('Delete this category?', 'Delete'))) return;
    const { error: e } = await sb.from('categories').delete().eq('id', id); if (e) return fail(e); vCats();
  });
}
async function vTickets() {
  const { data, error } = await sb.from('support_tickets').select('*').order('created_at', { ascending: false }).limit(200);
  if (error) return fail(error);
  const em = await emailMap(data.map((x) => x.user_id));
  panel(`<h2>Support tickets</h2>${(data || []).sort((a, b) => (a.status === 'open' ? -1 : 1) - (b.status === 'open' ? -1 : 1)).map((t) => `<div class="card panel" style="margin-bottom:12px"><div class="spread"><strong>${esc(t.subject)}</strong>${pill(t.status)}</div>
    <div class="muted small">${esc(em[t.user_id] || '')} · ${formatDate(t.created_at, true)}</div><p style="white-space:pre-wrap">${esc(t.message)}</p>
    ${t.admin_reply ? `<div class="notice"><strong>Your reply:</strong> ${esc(t.admin_reply)}</div>` : ''}
    ${t.status !== 'closed' ? `<button class="btn btn-sm" data-tr="${t.id}">Reply</button> <button class="btn btn-sm btn-outline" data-trc="${t.id}">Reply &amp; close</button>` : ''}</div>`).join('') || '<p class="muted">No tickets.</p>'}`);
  const reply = (close) => async (id) => { const r = await promptDialog('Your reply to the customer:', { multiline: true, okLabel: 'Send' }); if (!r) return; const { error: e } = await sb.rpc('reply_ticket', { p_id: id, p_reply: r, p_close: close }); if (e) return fail(e); toast('Reply sent', 'success'); vTickets(); };
  on('[data-tr]', 'tr', reply(false)); on('[data-trc]', 'trc', reply(true));
}
async function vLogs() {
  const { data, error } = await sb.from('activity_logs').select('*').order('created_at', { ascending: false }).limit(200);
  if (error) return fail(error);
  const em = await emailMap(data.map((x) => x.actor));
  panel(`<h2>Activity log</h2>${table(['Date', 'Who', 'Action', 'On', 'Change'], (data || []).map((l) => `<tr><td>${formatDate(l.created_at, true)}</td><td>${esc(em[l.actor] || (l.actor ? l.actor.slice(0, 8) : 'system'))}</td><td>${esc(l.action)}</td><td>${esc(l.target_type)} ${esc((l.target_id || '').slice(0, 8))}</td><td style="white-space:normal;max-width:260px">${esc(l.details)}</td></tr>`), 'No activity yet.')}<p class="muted small">Latest 200 changes: order, payment, seller, reseller, product, withdrawal, wallet and commission changes.</p>`);
}
async function vReports() {
  panel(`<h2>Reports &amp; CSV export</h2><p class="muted">Download the data as CSV (opens in Excel / Google Sheets).</p><div class="row">
    <button class="btn" data-csv="orders">Orders</button><button class="btn" data-csv="earnings">Seller earnings</button><button class="btn" data-csv="wd">Withdrawals</button><button class="btn" data-csv="ro">Reseller orders</button><button class="btn" data-csv="tx">Wallet transactions</button></div>`);
  on('[data-csv]', 'csv', async (k) => {
    let rows;
    if (k === 'orders') { const { data, error } = await sb.from('orders').select('id,created_at,user_id,subtotal,discount,total,payment_method,txid,status').order('created_at', { ascending: false }).limit(5000); if (error) return fail(error); const em = await emailMap(data.map((o) => o.user_id)); rows = [['Order', 'Date', 'Customer', 'Subtotal', 'Discount', 'Total', 'Method', 'TXID', 'Status'], ...data.map((o) => [o.id, o.created_at, em[o.user_id] || '', o.subtotal, o.discount, o.total, o.payment_method, o.txid, o.status])]; }
    if (k === 'earnings') { const { data, error } = await sb.from('seller_earnings').select('*').order('created_at', { ascending: false }).limit(5000); if (error) return fail(error); rows = [['Date', 'Seller', 'Gross', 'Commission %', 'Commission', 'Net', 'Refunded'], ...data.map((e) => [e.created_at, shop(e.seller_id), e.gross, e.commission_percent, e.commission, e.net, e.refunded])]; }
    if (k === 'wd') rows = [['Date', 'Seller', 'Amount', 'Method', 'Account', 'Status', 'Reference'], ...wds.map((w) => [w.created_at, shop(w.seller_id), w.amount, w.method, w.account_number, w.status, w.reference])];
    if (k === 'ro') { const { data, error } = await sb.rpc('admin_reseller_orders'); if (error) return fail(error); rows = [['Date', 'Reseller', 'Product', 'Supplier', 'Qty', 'Total', 'Type', 'Customer', 'Status'], ...(data || []).map((o) => [o.created_at, o.reseller_name, o.product_name, o.supplier_name, o.quantity, o.total, o.mode, o.customer_email, o.status])]; }
    if (k === 'tx') { const { data, error } = await sb.from('wallet_transactions').select('*').order('created_at', { ascending: false }).limit(5000); if (error) return fail(error); const em = await emailMap(data.map((x) => x.user_id)); rows = [['Date', 'User', 'Type', 'Amount', 'Status', 'Method', 'TXID', 'Sender', 'Note'], ...data.map((x) => [x.created_at, em[x.user_id] || '', x.type, x.amount, x.status, x.payment_method, x.txid, x.sender_number, x.note])]; }
    downloadCsv(`vortexia-${k}-${new Date().toISOString().slice(0, 10)}.csv`, rows);
  });
}

init();
