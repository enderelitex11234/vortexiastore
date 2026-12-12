import { renderShell, sb, currentUser, requireAuth, esc, money, toast, formatDate } from './core.js';
import { CATEGORIES } from './config.js';
import { confirmDialog, promptDialog, barChart, groupDaily, translateDom } from './ui.js';

const root = document.getElementById('seller-root');
const $ = (id) => document.getElementById(id);
const fail = (e) => toast((e && e.message) || String(e), 'error');
const sum = (a, f) => a.reduce((s, x) => s + Number(f(x) || 0), 0);
const pill = (s) => `<span class="pill ${['approved', 'paid'].includes(s) ? 'paid' : ['rejected', 'suspended'].includes(s) ? 'rejected' : 'pending'}">${esc(s.replace('_', ' '))}</span>`;

let uid = null, seller = null, app = null;
let tab = 'overview', editing = null, keyProduct = null;
let products = [], stock = {}, earnings = [], withdrawals = [], items = [], wholesale = {}, supplierOrders = [];

async function init() {
  await renderShell('');
  if (!(await requireAuth())) return;
  if (!sb) { root.innerHTML = '<div class="card panel">Connection failed. Refresh the page.</div>'; return; }
  uid = (await currentUser()).id;
  const [s, a] = await Promise.all([
    sb.from('seller_profiles').select('*').eq('user_id', uid).maybeSingle(),
    sb.from('seller_applications').select('*').eq('user_id', uid).maybeSingle(),
  ]);
  if (s.error || a.error) {
    root.innerHTML = `<div class="card panel"><h2>Seller system is not set up yet</h2><p class="muted">Run the seller SQL (setup-seller.html) in Supabase first.</p><p class="small muted">${esc((s.error || a.error).message)}</p></div>`;
    return;
  }
  seller = s.data; app = a.data;
  if (seller) { await loadAll(); renderDashboard(); } else renderApply();
}

/* ---------------- Application ---------------- */
function renderApply() {
  if (app && app.status === 'pending') {
    root.innerHTML = `<div class="card panel"><div class="empty-state"><div class="big">⏳</div><h2>Application under review</h2>
      <p class="muted">Shop: <strong>${esc(app.shop_name)}</strong>. An admin will review it soon. Come back to this page later.</p></div></div>`;
    return;
  }
  const a = app || {};
  root.innerHTML = `<div class="card panel" style="max-width:720px;margin:auto">
    <h2>Become a seller</h2>
    <p class="muted">Apply to sell your products on Vortexia Store. An admin must approve your application. Marketplace commission is 10% by default.</p>
    ${a.status === 'rejected' ? `<div class="notice"><strong>Your last application was rejected.</strong><br>${esc(a.reject_reason || '')}<br>You can fix the details and apply again.</div>` : ''}
    <div class="form-grid">
      <div class="field"><label>Shop name</label><input class="input" id="a-shop" maxlength="60" value="${esc(a.shop_name || '')}"></div>
      <div class="field"><label>Contact (email / Discord)</label><input class="input" id="a-contact" maxlength="120" value="${esc(a.contact || '')}"></div>
      <div class="field"><label>Phone</label><input class="input" id="a-phone" maxlength="30" value="${esc(a.phone || '')}"></div>
      <div class="field"><label>Payout method</label><select class="input" id="a-method">${['bkash', 'nagad', 'rocket'].map((m) => `<option value="${m}" ${a.payout_method === m ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
      <div class="field full"><label>Payout number</label><input class="input" id="a-number" maxlength="30" value="${esc(a.payout_number || '')}"></div>
      <div class="field full"><label>About your shop / what you sell</label><textarea class="input" id="a-about" rows="3">${esc(a.about || '')}</textarea></div>
    </div>
    <button class="btn" id="a-submit">Submit application</button></div>`;
  $('a-submit').onclick = submitApplication;
}

async function submitApplication() {
  const v = (id) => $(id).value.trim();
  const row = { shop_name: v('a-shop'), contact: v('a-contact'), phone: v('a-phone'), payout_method: $('a-method').value, payout_number: v('a-number'), about: v('a-about'), status: 'pending', reject_reason: '' };
  if (row.shop_name.length < 2 || row.contact.length < 3 || row.phone.length < 6 || row.payout_number.length < 6) return toast('Please fill every field correctly', 'error');
  const q = app ? sb.from('seller_applications').update(row).eq('user_id', uid) : sb.from('seller_applications').insert({ ...row, user_id: uid });
  const { error } = await q;
  if (error) return fail(error);
  toast('Application submitted', 'success');
  const r = await sb.from('seller_applications').select('*').eq('user_id', uid).maybeSingle();
  app = r.data; renderApply();
}

/* ---------------- Data ---------------- */
async function loadAll() {
  const [p, k, e, w, o, pw, so] = await Promise.all([
    sb.from('products').select('*').eq('seller_id', uid).order('created_at', { ascending: false }),
    sb.from('stock_keys').select('product_id').eq('status', 'available').limit(5000),
    sb.from('seller_earnings').select('*').order('created_at', { ascending: false }).limit(1000),
    sb.from('seller_withdrawals').select('*').order('created_at', { ascending: false }).limit(200),
    sb.rpc('seller_order_items'),
    sb.from('product_wholesale').select('*'),
    sb.rpc('supplier_reseller_orders'),
  ]);
  [p, k, e, w, o, pw, so].forEach((r) => r.error && fail(r.error));
  products = p.data || []; earnings = e.data || []; withdrawals = w.data || []; items = o.data || [];
  wholesale = Object.fromEntries((pw.data || []).map((x) => [x.product_id, x])); supplierOrders = so.data || [];
  stock = {}; (k.data || []).forEach((r) => { stock[r.product_id] = (stock[r.product_id] || 0) + 1; });
}
const live = () => earnings.filter((x) => !x.refunded);
const balance = () => sum(live(), (x) => x.net) - sum(withdrawals.filter((x) => x.status !== 'rejected'), (x) => x.amount);

/* ---------------- Dashboard shell ---------------- */
function renderDashboard() {
  const tabs = [['overview', '📊 Overview'], ['products', '📦 Products'], ['keys', '🔑 Stock keys'], ['orders', '🧾 Orders'], ['earnings', '💰 Earnings'], ['withdrawals', '🏦 Withdrawals']];
  root.innerHTML = `<div class="section-head"><div><h1>${esc(seller.shop_name)}</h1><p class="muted">Seller dashboard ${pill(seller.status)}</p></div></div>
    ${seller.status !== 'approved' ? '<div class="notice">Your seller account is suspended. Contact support.</div>' : ''}
    <div class="account-layout"><aside class="card side-nav">${tabs.map(([k, l]) => `<button data-tab="${k}" class="${k === tab ? 'active' : ''}">${l}</button>`).join('')}</aside>
    <div class="card panel" id="seller-panel"></div></div>`;
  root.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => { tab = b.dataset.tab; editing = null; renderDashboard(); });
  const views = { overview: vOverview, products: vProducts, keys: vKeys, orders: vOrders, earnings: vEarnings, withdrawals: vWithdrawals };
  translateDom(root);
  views[tab]();
}
const panel = (h) => { $('seller-panel').innerHTML = h; translateDom($('seller-panel')); };
const table = (head, rows, empty) => rows.length ? `<div class="table-wrap"><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>` : `<div class="empty-state"><p>${empty}</p></div>`;

function vOverview() {
  const sales = sum(live(), (x) => x.gross), comm = sum(live(), (x) => x.commission), net = sum(live(), (x) => x.net);
  const stat = (l, v, i) => `<div class="card stat"><span class="icon">${i}</span><div class="label">${l}</div><div class="value">${v}</div></div>`;
  panel(`<div class="stat-grid">${stat('Total sales', money(sales), '💵')}${stat('Orders', new Set(live().map((x) => x.order_id || x.reseller_order_id)).size, '🧾')}
    ${stat('Commission paid', money(comm), '🏷️')}${stat('Net earnings', money(net), '💰')}
    ${stat('Available balance', money(balance()), '✅')}${stat('Withdrawn', money(sum(withdrawals.filter((x) => x.status === 'paid'), (x) => x.amount)), '🏦')}
    ${stat('Products', products.length, '📦')}${stat('Awaiting approval', products.filter((x) => x.approval_status === 'pending').length, '⏳')}</div>
    <h3>Net earnings, last 14 days</h3>${barChart(groupDaily(live(), 'created_at', (x) => x.net, 14))}
    <p class="muted small">Commission rate: ${seller.commission_percent ?? 10}% of each sale. Earnings are added when an admin approves the customer's payment.</p>
    <h3>Recent sales</h3>${table(['Date', 'Gross', 'Commission', 'Net'], earnings.slice(0, 8).map((e) => `<tr><td>${formatDate(e.created_at, true)}</td><td>${money(e.gross)}</td><td>${money(e.commission)}</td><td>${money(e.net)}</td></tr>`), 'No sales yet.')}`);
}

/* ---------------- Products ---------------- */
function vProducts() {
  if (editing !== null) return vProductForm();
  panel(`<div class="spread" style="margin-bottom:14px"><h2 style="margin:0">My products</h2><button class="btn btn-sm" id="p-new">+ Add product</button></div>
    ${table(['Name', 'Price', 'Stock', 'Review', 'Shown', ''], products.map((p) => `<tr><td>${esc(p.name_en)}</td><td>${money(p.price)}</td><td>${stock[p.id] || 0}</td>
      <td>${pill(p.approval_status)}${p.approval_status === 'rejected' && p.reject_reason ? `<div class="small muted">${esc(p.reject_reason)}</div>` : ''}</td>
      <td>${p.is_active ? 'Yes' : 'Hidden'}</td>
      <td><button class="btn btn-sm btn-outline" data-edit="${p.id}">Edit</button> <button class="btn btn-sm btn-outline" data-keys="${p.id}">Keys</button>
      <button class="btn btn-sm btn-ghost" data-toggle="${p.id}">${p.is_active ? 'Hide' : 'Show'}</button> <button class="btn btn-sm btn-danger" data-del="${p.id}">Delete</button></td></tr>`), 'No products yet. Add your first product.')}
    <p class="muted small">New or edited products are published only after an admin approves them.</p>`);
  $('p-new').onclick = () => { editing = ''; vProducts(); };
  const P = (id) => products.find((x) => x.id === id);
  document.querySelectorAll('[data-edit]').forEach((b) => b.onclick = () => { editing = b.dataset.edit; vProducts(); });
  document.querySelectorAll('[data-keys]').forEach((b) => b.onclick = () => { keyProduct = b.dataset.keys; tab = 'keys'; renderDashboard(); });
  document.querySelectorAll('[data-toggle]').forEach((b) => b.onclick = async () => {
    const { error } = await sb.from('products').update({ is_active: !P(b.dataset.toggle).is_active }).eq('id', b.dataset.toggle);
    if (error) return fail(error); await loadAll(); vProducts();
  });
  document.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => {
    if (!(await confirmDialog('Delete this product? Products that already have orders cannot be deleted - hide them instead.', 'Delete'))) return;
    const { error } = await sb.from('products').delete().eq('id', b.dataset.del);
    if (error) return fail(error); toast('Deleted', 'success'); await loadAll(); vProducts();
  });
}

function vProductForm() {
  const p = editing ? products.find((x) => x.id === editing) : {};
  panel(`<h2>${editing ? 'Edit product' : 'Add product'}</h2>
    <div class="form-grid">
      <div class="field"><label>Name (English) *</label><input class="input" id="f-en" maxlength="120" value="${esc(p.name_en || '')}"></div>
      <div class="field"><label>Name (Bangla)</label><input class="input" id="f-bn" maxlength="120" value="${esc(p.name_bn || '')}"></div>
      <div class="field"><label>Category</label><select class="input" id="f-cat">${CATEGORIES.map((c) => `<option value="${c.id}" ${p.category === c.id ? 'selected' : ''}>${esc(c.en)}</option>`).join('')}</select></div>
      <div class="field"><label>Price (৳) *</label><input class="input" id="f-price" type="number" min="1" step="0.01" value="${p.price ?? ''}"></div>
      <div class="field full"><label>Description (English)</label><textarea class="input" id="f-den" rows="3">${esc(p.desc_en || '')}</textarea></div>
      <div class="field full"><label>Description (Bangla)</label><textarea class="input" id="f-dbn" rows="2">${esc(p.desc_bn || '')}</textarea></div>
      <div class="field"><label>Reseller (wholesale) price (৳)</label><input class="input" id="f-whole" type="number" min="0" step="0.01" placeholder="empty = not for resellers" value="${wholesale[p.id] ? wholesale[p.id].wholesale_price : ''}"><div class="hint">Must be lower than or equal to the retail price.</div></div>
      <div class="field"><label>Allow reselling</label><select class="input" id="f-resell"><option value="1" ${!wholesale[p.id] || wholesale[p.id].reseller_enabled ? 'selected' : ''}>Yes</option><option value="0" ${wholesale[p.id] && !wholesale[p.id].reseller_enabled ? 'selected' : ''}>No</option></select></div>
      <div class="field"><label>Warranty for resellers (days)</label><input class="input" id="f-warr" type="number" min="0" max="3650" value="${wholesale[p.id] ? wholesale[p.id].warranty_days || 0 : 0}"></div>
      <div class="field full"><label>Image URL</label><input class="input" id="f-img" value="${esc(p.image_url || '')}"><div class="hint">Or upload a photo:</div><input type="file" id="f-file" accept="image/*"></div>
    </div>
    <div class="row"><button class="btn" id="f-save">Save & submit for approval</button><button class="btn btn-outline" id="f-cancel">Cancel</button></div>`);
  $('f-cancel').onclick = () => { editing = null; vProducts(); };
  $('f-save').onclick = async () => {
    const v = (id) => $(id).value.trim();
    const name = v('f-en'), price = Number(v('f-price'));
    if (!name || !(price > 0)) return toast('Enter a name and a price above 0', 'error');
    let image = v('f-img');
    const file = $('f-file').files[0];
    if (file) {
      if (file.size > 3 * 1024 * 1024) return toast('Image must be under 3 MB', 'error');
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
      const path = `sellers/${uid}/${Date.now()}.${ext}`;
      const up = await sb.storage.from('product-images').upload(path, file, { contentType: file.type });
      if (up.error) return fail(up.error);
      image = sb.storage.from('product-images').getPublicUrl(path).data.publicUrl;
    }
    const row = { name_en: name, name_bn: v('f-bn') || name, desc_en: v('f-den'), desc_bn: v('f-dbn') || v('f-den'), category: $('f-cat').value, price, image_url: image };
    const saved = editing ? await sb.from('products').update(row).eq('id', editing).select('id').single() : await sb.from('products').insert({ ...row, seller_id: uid }).select('id').single();
    if (saved.error) return fail(saved.error);
    const pid = saved.data.id, whole = Number(v('f-whole'));
    if (whole > 0) {
      if (whole > price) return toast('Product saved, but the reseller price must not be higher than the retail price', 'error');
      const r2 = await sb.from('product_wholesale').upsert({ product_id: pid, wholesale_price: whole, reseller_enabled: $('f-resell').value === '1', warranty_days: Number(v('f-warr')) || 0 });
      if (r2.error) return fail(r2.error);
    } else if (wholesale[pid]) {
      const r3 = await sb.from('product_wholesale').delete().eq('product_id', pid);
      if (r3.error) return fail(r3.error);
    }
    toast('Saved. Waiting for admin approval.', 'success'); editing = null; await loadAll(); vProducts();
  };
}

/* ---------------- Stock keys ---------------- */
async function vKeys() {
  if (!products.length) return panel('<div class="empty-state"><p>Add a product first.</p></div>');
  if (!keyProduct || !products.find((x) => x.id === keyProduct)) keyProduct = products[0].id;
  const { data, error } = await sb.from('stock_keys').select('id,key_text,created_at').eq('product_id', keyProduct).eq('status', 'available').order('created_at').limit(200);
  if (error) fail(error);
  const keys = data || [];
  panel(`<h2>Stock keys</h2><div class="field"><label>Product</label><select class="input" id="k-prod">${products.map((p) => `<option value="${p.id}" ${p.id === keyProduct ? 'selected' : ''}>${esc(p.name_en)} (${stock[p.id] || 0} in stock)</option>`).join('')}</select></div>
    <div class="field"><label>Add keys / codes (one per line, max 500)</label><textarea class="input" id="k-text" rows="5" placeholder="KEY-1&#10;KEY-2"></textarea></div>
    <button class="btn" id="k-add">Add to stock</button>
    <h3 style="margin-top:22px">Unsold keys (${keys.length}${keys.length === 200 ? '+' : ''})</h3>
    ${table(['Key', 'Added', ''], keys.map((k) => `<tr><td><code>${esc(k.key_text)}</code></td><td>${formatDate(k.created_at)}</td><td><button class="btn btn-sm btn-danger" data-kdel="${k.id}">Remove</button></td></tr>`), 'No unsold keys.')}
    <p class="muted small">When a customer's payment is approved, one key per unit is delivered automatically. Sold keys cannot be changed.</p>`);
  $('k-prod').onchange = (e) => { keyProduct = e.target.value; vKeys(); };
  $('k-add').onclick = async () => {
    const lines = [...new Set($('k-text').value.split('\n').map((s) => s.trim()).filter(Boolean))];
    if (!lines.length) return toast('Paste at least one key', 'error');
    if (lines.length > 500) return toast('Max 500 keys at a time', 'error');
    const { error: e2 } = await sb.from('stock_keys').insert(lines.map((key_text) => ({ product_id: keyProduct, key_text })));
    if (e2) return fail(e2);
    toast(`${lines.length} keys added`, 'success'); await loadAll(); vKeys();
  };
  document.querySelectorAll('[data-kdel]').forEach((b) => b.onclick = async () => {
    const { error: e3 } = await sb.from('stock_keys').delete().eq('id', b.dataset.kdel).eq('status', 'available');
    if (e3) return fail(e3); await loadAll(); vKeys();
  });
}

/* ---------------- Orders / earnings / withdrawals ---------------- */
function vOrders() {
  panel(`<h2>Orders for my products</h2>${table(['Date', 'Order', 'Product', 'Qty', 'Amount', 'Customer', 'Status'], items.map((i) => `<tr><td>${formatDate(i.created_at, true)}</td><td>#${esc(i.order_id.slice(0, 8).toUpperCase())}</td><td>${esc(i.product_name)}</td><td>${i.quantity}</td><td>${money(i.price * i.quantity)}</td><td>${esc(i.customer)}</td><td>${pill(i.order_status)}</td></tr>`), 'No orders yet.')}
    <p class="muted small">Keys are delivered to the customer automatically after the payment is approved. Customer emails are partly hidden for privacy.</p>
    <h3 style="margin-top:22px">Reseller orders to deliver</h3>
    ${table(['Date', 'Product', 'Qty', 'Customer (for your records)', 'Details', 'Keys', 'Status', ''], supplierOrders.map((o) => `<tr><td>${formatDate(o.created_at, true)}</td><td>${esc(o.product_name)}</td><td>${o.quantity}</td><td>${esc(o.customer_email)}</td><td style="white-space:normal;max-width:200px">${esc(o.delivery_info)}</td>
      <td style="white-space:normal">${o.key_texts.map((k) => `<code>${esc(k)}</code>`).join('<br>')}</td><td>${pill(o.status)}</td>
      <td>${o.status === 'processing' ? `<button class="btn btn-sm btn-success" data-rdeliver="${o.id}">Mark delivered</button>` : esc(o.supplier_note || '')}</td></tr>`), 'No reseller orders for your products.')}`);
  document.querySelectorAll('[data-rdeliver]').forEach((b) => b.onclick = async () => {
    const note = await promptDialog('Delivery note for the reseller (optional). Marking delivered releases the keys to the reseller, who passes them to their customer.', { okLabel: 'Mark delivered' });
    if (note === null) return;
    const { error } = await sb.rpc('mark_reseller_delivered', { p_id: b.dataset.rdeliver, p_note: note });
    if (error) return fail(error);
    toast('Marked as delivered', 'success'); await loadAll(); vOrders();
  });
}

function vEarnings() {
  panel(`<h2>Earnings</h2>${table(['Date', 'Source', 'Gross', 'Commission %', 'Commission', 'Net', ''], earnings.map((e) => `<tr style="${e.refunded ? 'opacity:.55' : ''}"><td>${formatDate(e.created_at, true)}</td><td>${e.reseller_order_id ? 'Reseller order' : 'Store order'}</td><td>${money(e.gross)}</td><td>${e.commission_percent}%</td><td>${money(e.commission)}</td><td>${money(e.net)}</td><td>${e.refunded ? pill('rejected').replace('rejected', 'refunded') : ''}</td></tr>`), 'No earnings yet.')}
    <p class="muted small">Refunded sales are not counted in your balance.</p>`);
}

function vWithdrawals() {
  panel(`<h2>Withdrawals</h2><div class="notice">Available balance: <strong>${money(balance())}</strong>. Minimum withdrawal: ৳100. Every request is paid manually by an admin.</div>
    <div class="form-grid"><div class="field"><label>Amount (৳)</label><input class="input" id="w-amt" type="number" min="100" step="0.01"></div>
    <div class="field"><label>Method</label><select class="input" id="w-method"><option>bkash</option><option>nagad</option><option>rocket</option></select></div>
    <div class="field full"><label>Account number</label><input class="input" id="w-acc" maxlength="30"></div></div>
    <button class="btn" id="w-go">Request withdrawal</button>
    <h3 style="margin-top:22px">History</h3>${table(['Date', 'Amount', 'Method', 'Account', 'Status', 'Note'], withdrawals.map((w) => `<tr><td>${formatDate(w.created_at, true)}</td><td>${money(w.amount)}</td><td>${esc(w.method)}</td><td>${esc(w.account_number)}</td><td>${pill(w.status)}</td><td>${esc(w.reference || w.reject_reason || '')}</td></tr>`), 'No withdrawals yet.')}`);
  $('w-go').onclick = async () => {
    const { error } = await sb.rpc('request_withdrawal', { p_amount: Number($('w-amt').value), p_method: $('w-method').value, p_account: $('w-acc').value });
    if (error) return fail(error);
    toast('Request sent', 'success'); await loadAll(); vWithdrawals();
  };
}

init();
