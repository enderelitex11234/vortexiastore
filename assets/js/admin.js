import {
  renderShell, sb, currentUser, currentProfile, signOut, getSettings, formatDate,
  copyText, t, money, esc, localized, CATEGORIES, categoryInfo, toast,
} from './core.js';

let user = null;
let profile = null;
let activeTab = 'dashboard';
let products = [];
let stock = [];
let orders = [];
let settings = {};
let stockProductId = null;

const statusPill = (s) => s === 'refunded' ? '<span class="pill rejected">Refunded</span>' : `<span class="pill ${({ pending: 'pending', paid: 'paid', rejected: 'rejected' }[s] || 'pending')}">${esc(t({ pending: 'statusPending', paid: 'statusPaid', rejected: 'statusRejected' }[s] || 'statusPending'))}</span>`;

function availableCount(productId) {
  return stock.filter((s) => s.product_id === productId && s.status === 'available').length;
}

function statCard(label, value, icon) {
  return `<div class="card stat"><span class="icon">${icon}</span><div class="label">${esc(label)}</div><div class="value">${value}</div></div>`;
}

/* ------------------------------------------------------------
   Dashboard
   ------------------------------------------------------------ */
function renderDashboard() {
  const revenue = orders.filter((o) => o.status === 'paid').reduce((s, o) => s + Number(o.total), 0);
  const pending = orders.filter((o) => o.status === 'pending');
  const html = `
    <div class="stat-grid">
      ${statCard(t('revenue'), money(revenue), '💰')}
      ${statCard(t('pendingOrders'), pending.length, '⏳')}
      ${statCard(t('totalOrders'), orders.length, '🧾')}
      ${statCard(t('activeProducts'), products.filter((p) => p.is_active).length, '📦')}
    </div>
    <div class="card panel" style="margin-bottom:24px">
      <h3>⚡ ${esc(t('quickAdd'))}</h3>
      <div class="row" style="align-items:end">
        <div class="field" style="flex:2;min-width:180px;margin:0"><label>${esc(t('nameEn'))}</label><input class="input" id="qa-name" placeholder="Discord Nitro 3 Months"></div>
        <div class="field" style="flex:1;min-width:140px;margin:0"><label>${esc(t('category'))}</label><select class="input" id="qa-category">
          ${CATEGORIES.map((c) => `<option value="${c.id}">${esc(c.en)}</option>`).join('')}
        </select></div>
        <div class="field" style="flex:1;min-width:130px;margin:0"><label>${esc(t('price'))} (৳)</label><input class="input" id="qa-price" type="number" min="0" step="0.01" inputmode="decimal" placeholder="199.50"></div>
        <button class="btn" id="qa-save">+ ${esc(t('addProduct'))}</button>
      </div>
      <p class="small muted mt-2" style="margin:0">${esc(t('priceHint'))} — ${esc(t('added'))}</p>
    </div>
    <div class="card">
      <div class="admin-top"><h2>${esc(t('ordersAdmin'))}</h2><button class="btn btn-sm btn-outline" data-goto="orders">${esc(t('viewAll'))}</button></div>
      <div class="table-wrap">
        ${pending.length ? `<table><thead><tr><th>ID</th><th>${esc(t('date'))}</th><th>${esc(t('contactInfo'))}</th><th>${esc(t('total'))}</th><th>${esc(t('status'))}</th><th></th></tr></thead><tbody>
          ${pending.slice(0, 8).map(orderRow).join('')}
        </tbody></table>` : `<div class="empty-state"><div class="big">✅</div><p>${esc(t('noOrdersAdmin'))}</p></div>`}
      </div>
    </div>`;
  document.getElementById('admin-content').innerHTML = html;
  bindOrderActions();
  document.getElementById('qa-save')?.addEventListener('click', async () => {
    const name = document.getElementById('qa-name').value.trim();
    const price = Number(document.getElementById('qa-price').value);
    const category = document.getElementById('qa-category').value;
    if (!name || Number.isNaN(price) || price < 0) { toast('Name and price required', 'error'); return; }
    const { error } = await sb.from('products').insert({
      name_bn: name, name_en: name, desc_bn: '', desc_en: '',
      category, price, image_url: '', badge: '', is_active: true,
    });
    if (error) { toast(error.message, 'error'); return; }
    toast(t('added'), 'success');
    await loadData();
    document.getElementById('qa-name').value = '';
    document.getElementById('qa-price').value = '';
  });
  document.querySelectorAll('[data-goto]').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.goto)));
}

/* ------------------------------------------------------------
   Products
   ------------------------------------------------------------ */
function renderProducts() {
  document.getElementById('admin-content').innerHTML = `
    <div class="admin-top"><h2>${esc(t('products'))} (${products.length})</h2>
      <button class="btn" id="add-product">+ ${esc(t('addProduct'))}</button></div>
    <div class="card table-wrap">
      <table><thead><tr><th>${esc(t('nameEn'))}</th><th>${esc(t('category'))}</th><th>${esc(t('price'))}</th><th>${esc(t('stockCount'))}</th><th>${esc(t('status'))}</th><th></th></tr></thead><tbody>
        ${products.map((p) => `<tr>
          <td><strong>${esc(p.name_en)}</strong><br><span class="small muted">${esc(p.name_bn)}</span></td>
          <td>${esc(localized(categoryInfo(p.category)))}</td>
          <td>${money(p.price)}</td>
          <td><span class="pill ${availableCount(p.id) > 0 ? 'paid' : 'rejected'}">${availableCount(p.id)}</span></td>
          <td><span class="pill ${p.is_active ? 'paid' : 'pending'}">${p.is_active ? esc(t('active')) : esc(t('no'))}</span></td>
          <td><div class="row"><button class="btn btn-sm btn-outline" data-edit-product="${p.id}">${esc(t('edit'))}</button>
            <button class="btn btn-sm btn-outline" data-stock-product="${p.id}">${esc(t('addStock'))}</button>
            <button class="btn btn-sm btn-danger" data-delete-product="${p.id}">${esc(t('delete'))}</button></div></td>
        </tr>`).join('')}
      </tbody></table>
    </div>`;

  document.getElementById('add-product')?.addEventListener('click', () => openProductModal());
  document.querySelectorAll('[data-edit-product]').forEach((b) => b.addEventListener('click', () => {
    openProductModal(products.find((p) => p.id === b.dataset.editProduct));
  }));
  document.querySelectorAll('[data-stock-product]').forEach((b) => b.addEventListener('click', () => {
    stockProductId = b.dataset.stockProduct; switchTab('stock');
  }));
  document.querySelectorAll('[data-delete-product]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm(t('confirmDelete'))) return;
    const { error } = await sb.from('products').delete().eq('id', b.dataset.deleteProduct);
    if (error) toast(error.message, 'error'); else { toast(t('saved'), 'success'); await loadData(); renderTab(); }
  }));
}

function openProductModal(product) {
  const p = product || {};
  const modal = document.createElement('div');
  modal.className = 'modal-backdrop';
  modal.innerHTML = `
    <div class="modal">
      <div class="spread"><h2>${esc(t(product ? 'editProduct' : 'addProduct'))}</h2><button class="btn btn-ghost" data-close>✕</button></div>
      <div class="form-grid mt-3">
        <div class="field"><label>${esc(t('nameBn'))}</label><input class="input" id="f-name-bn" value="${esc(p.name_bn || '')}"></div>
        <div class="field"><label>${esc(t('nameEn'))}</label><input class="input" id="f-name-en" value="${esc(p.name_en || '')}"></div>
        <div class="field full"><label>${esc(t('descBn'))}</label><textarea class="input" id="f-desc-bn" rows="2">${esc(p.desc_bn || '')}</textarea></div>
        <div class="field full"><label>${esc(t('descEn'))}</label><textarea class="input" id="f-desc-en" rows="2">${esc(p.desc_en || '')}</textarea></div>
        <div class="field"><label>${esc(t('category'))}</label><select class="input" id="f-category">
          ${CATEGORIES.map((c) => `<option value="${c.id}" ${p.category === c.id ? 'selected' : ''}>${esc(c.en)}</option>`).join('')}
        </select></div>
        <div class="field"><label>${esc(t('price'))} (৳)</label><input class="input" id="f-price" type="number" min="0" step="0.01" inputmode="decimal" value="${esc(p.price ?? 0)}"></div>
        <div class="field full">
          <label>${esc(t('imageUrl'))} (${esc(t('optional'))})</label>
          <div class="row" style="flex-wrap:nowrap">
            <input class="input" id="f-image" value="${esc(p.image_url || '')}" placeholder="https://...">
            <input type="file" id="f-image-file" accept="image/*" class="hidden">
            <button type="button" class="btn btn-outline" id="choose-image">${esc(t('chooseImage'))}</button>
            <button type="button" class="btn" id="upload-image">${esc(t('uploadImage'))}</button>
          </div>
          <div id="image-preview" class="mt-2">${p.image_url ? `<img src="${esc(p.image_url)}" alt="" style="max-height:120px;border-radius:10px">` : ''}</div>
        </div>
        <div class="field"><label>${esc(t('badge'))} (${esc(t('optional'))})</label><input class="input" id="f-badge" value="${esc(p.badge || '')}"></div>
        <div class="field"><label style="display:flex;gap:8px;align-items:center;margin-top:22px"><input type="checkbox" id="f-active" ${p.is_active !== false ? 'checked' : ''}> ${esc(t('active'))}</label></div>
      </div>
      <div class="row mt-2"><button class="btn" id="save-product">${esc(t('saveProduct'))}</button>
        <button class="btn btn-outline" data-close>${esc(t('cancel'))}</button></div>
    </div>`;
  document.body.appendChild(modal);
  modal.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => modal.remove()));
  modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });

  const fileInput = document.getElementById('f-image-file');
  const preview = document.getElementById('image-preview');
  document.getElementById('choose-image').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    if (file) preview.innerHTML = `<img src="${URL.createObjectURL(file)}" alt="" style="max-height:120px;border-radius:10px">`;
  });
  document.getElementById('upload-image').addEventListener('click', async () => {
    const file = fileInput.files?.[0];
    if (!file) { toast(t('chooseImage'), 'error'); return; }
    const btn = document.getElementById('upload-image');
    btn.disabled = true; btn.textContent = t('uploading');
    const ext = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'png';
    const path = `products/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await sb.storage.from('product-images').upload(path, file, {
      contentType: file.type || 'image/png', upsert: true,
    });
    if (error) {
      toast(error.message, 'error');
    } else {
      const { data } = sb.storage.from('product-images').getPublicUrl(path);
      document.getElementById('f-image').value = data.publicUrl;
      preview.innerHTML = `<img src="${esc(data.publicUrl)}" alt="" style="max-height:120px;border-radius:10px">`;
      toast(t('saved'), 'success');
    }
    btn.disabled = false; btn.textContent = t('uploadImage');
  });

  document.getElementById('save-product').addEventListener('click', async () => {
    const payload = {
      name_bn: document.getElementById('f-name-bn').value.trim(),
      name_en: document.getElementById('f-name-en').value.trim(),
      desc_bn: document.getElementById('f-desc-bn').value.trim(),
      desc_en: document.getElementById('f-desc-en').value.trim(),
      category: document.getElementById('f-category').value,
      price: Number(document.getElementById('f-price').value) || 0,
      image_url: document.getElementById('f-image').value.trim(),
      badge: document.getElementById('f-badge').value.trim(),
      is_active: document.getElementById('f-active').checked,
    };
    if (!payload.name_en || !payload.name_bn) { toast('Name is required', 'error'); return; }
    const query = product
      ? sb.from('products').update(payload).eq('id', product.id)
      : sb.from('products').insert(payload);
    const { error } = await query;
    if (error) { toast(error.message, 'error'); return; }
    modal.remove(); toast(t('saved'), 'success'); await loadData(); renderTab();
  });
}

/* ------------------------------------------------------------
   Stock
   ------------------------------------------------------------ */
function renderStock() {
  if (!stockProductId || !products.find((p) => p.id === stockProductId)) {
    stockProductId = products[0]?.id || null;
  }
  const selected = products.find((p) => p.id === stockProductId);
  const keys = stock.filter((s) => s.product_id === stockProductId);
  document.getElementById('admin-content').innerHTML = `
    <div class="admin-top"><h2>${esc(t('stock'))}</h2>
      <select class="input" id="stock-product-select" style="max-width:300px">
        ${products.map((p) => `<option value="${p.id}" ${p.id === stockProductId ? 'selected' : ''}>${esc(p.name_en)}</option>`).join('')}
      </select></div>
    <div class="card panel">
      <h3>${esc(t('addStock'))} ${selected ? `— ${esc(selected.name_en)}` : ''}</h3>
      <div class="field"><label>${esc(t('stockKeys'))}</label>
        <textarea class="input" id="stock-keys" rows="5" placeholder="${esc(t('keysPlaceholder'))}"></textarea></div>
      <button class="btn" id="save-keys" ${!stockProductId ? 'disabled' : ''}>${esc(t('bulkAdd'))}</button>
    </div>
    <div class="card table-wrap mt-3">
      <table><thead><tr><th>${esc(t('stockKeys'))}</th><th>${esc(t('status'))}</th><th>${esc(t('date'))}</th><th></th></tr></thead><tbody>
        ${keys.length ? keys.map((k) => `<tr><td><code>${esc(k.key_text)}</code></td>
          <td><span class="pill ${k.status === 'available' ? 'paid' : 'pending'}">${esc(k.status)}</span></td>
          <td>${formatDate(k.created_at)}</td>
          <td><button class="btn btn-sm btn-ghost" data-copy-key="${esc(k.key_text)}">${esc(t('copy'))}</button></td></tr>`).join('')
          : `<tr><td colspan="4" class="muted text-center">${esc(t('noResults'))}</td></tr>`}
      </tbody></table>
    </div>`;

  document.getElementById('stock-product-select')?.addEventListener('change', (e) => {
    stockProductId = e.target.value; renderStock();
  });
  document.getElementById('save-keys')?.addEventListener('click', async () => {
    const text = document.getElementById('stock-keys').value;
    const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
    if (!lines.length || !stockProductId) return;
    const { error } = await sb.from('stock_keys').insert(lines.map((key_text) => ({ product_id: stockProductId, key_text })));
    if (error) toast(error.message, 'error');
    else { toast(t('saved'), 'success'); await loadData(); renderStock(); }
  });
  document.querySelectorAll('[data-copy-key]').forEach((b) => b.addEventListener('click', () => copyText(b.dataset.copyKey)));
}

/* ------------------------------------------------------------
   Orders
   ------------------------------------------------------------ */
function orderRow(o) {
  const items = (o.order_items || []).map((it) => `${esc(localized({ en: it.products?.name_en, bn: it.products?.name_bn }) || 'Product')} ×${it.quantity}`).join('<br>');
  const email = o.profiles?.email || '—';
  return `<tr>
    <td class="order-id">#${esc(o.id.slice(0, 8).toUpperCase())}</td>
    <td>${formatDate(o.created_at, true)}</td>
    <td>${esc(email)}<br><span class="small muted">${esc(o.payment_method)}: ${esc(o.txid)}</span></td>
    <td><strong>${money(o.total)}</strong><br><span class="small muted">${esc(items)}</span></td>
    <td>${statusPill(o.status)}</td>
    <td>${o.status === 'pending' ? `<div class="row"><button class="btn btn-sm btn-success" data-approve="${o.id}">${esc(t('approve'))}</button>
      <button class="btn btn-sm btn-outline" data-reject="${o.id}">${esc(t('reject'))}</button></div>` : '—'}</td>
  </tr>`;
}

function renderOrders() {
  document.getElementById('admin-content').innerHTML = `
    <div class="admin-top"><h2>${esc(t('ordersAdmin'))} (${orders.length})</h2></div>
    <div class="card table-wrap">
      ${orders.length ? `<table><thead><tr><th>ID</th><th>${esc(t('date'))}</th><th>${esc(t('contactInfo'))}</th><th>${esc(t('total'))}</th><th>${esc(t('status'))}</th><th></th></tr></thead><tbody>
        ${orders.map(orderRow).join('')}</tbody></table>`
        : `<div class="empty-state"><div class="big">🧾</div><p>${esc(t('noOrdersAdmin'))}</p></div>`}
    </div>`;
  bindOrderActions();
}

function bindOrderActions() {
  document.querySelectorAll('[data-approve]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm(`${t('approve')}?`)) return;
    const { error } = await sb.rpc('approve_order', { p_order_id: b.dataset.approve });
    if (error) toast(error.message, 'error');
    else { toast(t('saved'), 'success'); await loadData(); renderTab(); }
  }));
  document.querySelectorAll('[data-reject]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm(`${t('reject')}?`)) return;
    const { error } = await sb.rpc('reject_order', { p_order_id: b.dataset.reject });
    if (error) toast(error.message, 'error');
    else { toast(t('saved'), 'success'); await loadData(); renderTab(); }
  }));
}

/* ------------------------------------------------------------
   Coupons
   ------------------------------------------------------------ */
async function renderCoupons() {
  const { data } = await sb.from('coupons').select('*').order('created_at', { ascending: false });
  document.getElementById('admin-content').innerHTML = `
    <div class="card panel">
      <h3>${esc(t('addCoupon'))}</h3>
      <div class="form-grid mt-3">
        <div class="field"><label>${esc(t('couponCode'))}</label><input class="input" id="c-code" placeholder="SAVE10"></div>
        <div class="field"><label>${esc(t('discountPct'))}</label><input class="input" id="c-discount" type="number" min="1" max="100" value="10"></div>
        <div class="field full"><label>${esc(t('expires'))} (${esc(t('optional'))})</label><input class="input" id="c-expires" type="date"></div>
      </div>
      <button class="btn mt-2" id="add-coupon">${esc(t('addCoupon'))}</button>
    </div>
    <div class="card table-wrap mt-3">
      <table><thead><tr><th>${esc(t('couponCode'))}</th><th>${esc(t('discountPct'))}</th><th>${esc(t('expires'))}</th><th>${esc(t('status'))}</th><th></th></tr></thead><tbody>
        ${(data || []).map((c) => `<tr><td><strong>${esc(c.code)}</strong></td><td>${c.discount_percent}%</td>
          <td>${c.expires_at ? formatDate(c.expires_at) : '—'}</td>
          <td><span class="pill ${c.active ? 'paid' : 'rejected'}">${c.active ? esc(t('active')) : esc(t('no'))}</span></td>
          <td><button class="btn btn-sm btn-outline" data-toggle-coupon="${esc(c.code)}" data-active="${c.active}">${c.active ? esc(t('no')) : esc(t('active'))}</button>
            <button class="btn btn-sm btn-danger" data-delete-coupon="${esc(c.code)}">${esc(t('delete'))}</button></td></tr>`).join('')}
      </tbody></table>
    </div>`;

  document.getElementById('add-coupon').addEventListener('click', async () => {
    const code = document.getElementById('c-code').value.trim().toUpperCase();
    const discount = Number(document.getElementById('c-discount').value);
    const expires = document.getElementById('c-expires').value;
    if (!code || !discount) return;
    const { error } = await sb.from('coupons').insert({
      code, discount_percent: discount, expires_at: expires ? new Date(expires).toISOString() : null,
    });
    if (error) toast(error.message, 'error'); else { toast(t('saved'), 'success'); renderCoupons(); }
  });
  document.querySelectorAll('[data-toggle-coupon]').forEach((b) => b.addEventListener('click', async () => {
    const { error } = await sb.from('coupons').update({ active: b.dataset.active !== 'true' }).eq('code', b.dataset.toggleCoupon);
    if (error) toast(error.message, 'error'); else renderCoupons();
  }));
  document.querySelectorAll('[data-delete-coupon]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm(t('confirmDelete'))) return;
    const { error } = await sb.from('coupons').delete().eq('code', b.dataset.deleteCoupon);
    if (error) toast(error.message, 'error'); else renderCoupons();
  }));
}

/* ------------------------------------------------------------
   Generic modal
   ------------------------------------------------------------ */
function openModal(html) {
  const modal = document.createElement('div');
  modal.className = 'modal-backdrop';
  modal.innerHTML = `<div class="modal">${html}</div>`;
  document.body.appendChild(modal);
  modal.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => modal.remove()));
  modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });
  return modal;
}

/* ------------------------------------------------------------
   Banners
   ------------------------------------------------------------ */
async function renderBanners() {
  const { data } = await sb.from('banners').select('*').order('created_at', { ascending: false });
  document.getElementById('admin-content').innerHTML = `
    <div class="admin-top"><h2>${esc(t('banners'))}</h2><button class="btn" id="add-banner">+ ${esc(t('addBanner'))}</button></div>
    <div class="card table-wrap">
      ${(data || []).length ? `<table><thead><tr><th>${esc(t('titleEn'))}</th><th>${esc(t('subtitleEn'))}</th><th>${esc(t('ctaLink'))}</th><th>${esc(t('status'))}</th><th></th></tr></thead><tbody>
        ${data.map((b) => `<tr><td><strong>${esc(b.title_en)}</strong><br><span class="small muted">${esc(b.title_bn)}</span></td>
          <td>${esc(b.subtitle_en)}</td><td>${esc(b.cta_link || '—')}</td>
          <td><span class="pill ${b.active ? 'paid' : 'rejected'}">${b.active ? esc(t('showBanner')) : esc(t('hideBanner'))}</span></td>
          <td><div class="row"><button class="btn btn-sm btn-outline" data-edit-banner="${b.id}">${esc(t('edit'))}</button>
            <button class="btn btn-sm btn-outline" data-toggle-banner="${b.id}" data-active="${b.active}">${b.active ? esc(t('hideBanner')) : esc(t('showBanner'))}</button>
            <button class="btn btn-sm btn-danger" data-delete-banner="${b.id}">${esc(t('delete'))}</button></div></td></tr>`).join('')}
      </tbody></table>` : `<div class="empty-state"><div class="big">🖼️</div><p>${esc(t('noResults'))}</p></div>`}
    </div>`;

  document.getElementById('add-banner').addEventListener('click', () => openBannerModal());
  document.querySelectorAll('[data-edit-banner]').forEach((b) => b.addEventListener('click', () => {
    openBannerModal((data || []).find((x) => x.id === b.dataset.editBanner));
  }));
  document.querySelectorAll('[data-toggle-banner]').forEach((b) => b.addEventListener('click', async () => {
    const { error } = await sb.from('banners').update({ active: b.dataset.active !== 'true' }).eq('id', b.dataset.toggleBanner);
    if (error) toast(error.message, 'error'); else renderBanners();
  }));
  document.querySelectorAll('[data-delete-banner]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm(t('confirmDelete'))) return;
    const { error } = await sb.from('banners').delete().eq('id', b.dataset.deleteBanner);
    if (error) toast(error.message, 'error'); else renderBanners();
  }));
}

function openBannerModal(banner) {
  const b = banner || {};
  const modal = openModal(`
    <div class="spread"><h2>${esc(t(banner ? 'editBanner' : 'addBanner'))}</h2><button class="btn btn-ghost" data-close>✕</button></div>
    <div class="form-grid mt-3">
      <div class="field"><label>${esc(t('titleBn'))}</label><input class="input" id="b-title-bn" value="${esc(b.title_bn || '')}"></div>
      <div class="field"><label>${esc(t('titleEn'))}</label><input class="input" id="b-title-en" value="${esc(b.title_en || '')}"></div>
      <div class="field"><label>${esc(t('subtitleBn'))}</label><input class="input" id="b-sub-bn" value="${esc(b.subtitle_bn || '')}"></div>
      <div class="field"><label>${esc(t('subtitleEn'))}</label><input class="input" id="b-sub-en" value="${esc(b.subtitle_en || '')}"></div>
      <div class="field"><label>${esc(t('ctaText'))} (বাংলা)</label><input class="input" id="b-cta-bn" value="${esc(b.cta_bn || '')}"></div>
      <div class="field"><label>${esc(t('ctaText'))} (English)</label><input class="input" id="b-cta-en" value="${esc(b.cta_en || '')}"></div>
      <div class="field"><label>${esc(t('ctaLink'))}</label><input class="input" id="b-link" value="${esc(b.cta_link || '')}"></div>
      <div class="field"><label>${esc(t('bannerImage'))}</label><input class="input" id="b-image" value="${esc(b.image_url || '')}"></div>
      <div class="field full"><label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="b-active" ${b.active !== false ? 'checked' : ''}> ${esc(t('active'))}</label></div>
    </div>
    <div class="row mt-2"><button class="btn" id="save-banner">${esc(t('save'))}</button>
      <button class="btn btn-outline" data-close>${esc(t('cancel'))}</button></div>`);

  document.getElementById('save-banner').addEventListener('click', async () => {
    const payload = {
      title_bn: document.getElementById('b-title-bn').value.trim(),
      title_en: document.getElementById('b-title-en').value.trim(),
      subtitle_bn: document.getElementById('b-sub-bn').value.trim(),
      subtitle_en: document.getElementById('b-sub-en').value.trim(),
      cta_bn: document.getElementById('b-cta-bn').value.trim(),
      cta_en: document.getElementById('b-cta-en').value.trim(),
      cta_link: document.getElementById('b-link').value.trim(),
      image_url: document.getElementById('b-image').value.trim(),
      active: document.getElementById('b-active').checked,
    };
    if (!payload.title_en && !payload.title_bn) { toast('Title is required', 'error'); return; }
    const query = banner ? sb.from('banners').update(payload).eq('id', banner.id) : sb.from('banners').insert(payload);
    const { error } = await query;
    if (error) { toast(error.message, 'error'); return; }
    modal.remove(); toast(t('saved'), 'success'); renderBanners();
  });
}

/* ------------------------------------------------------------
   Reviews
   ------------------------------------------------------------ */
async function renderReviews() {
  const { data } = await sb.from('reviews')
    .select('*, products(name_en, name_bn)')
    .order('created_at', { ascending: false });
  document.getElementById('admin-content').innerHTML = `
    <div class="admin-top"><h2>${esc(t('reviews'))} (${(data || []).length})</h2></div>
    <div class="card table-wrap">
      ${(data || []).length ? `<table><thead><tr><th>${esc(t('products'))}</th><th>${esc(t('rating'))}</th><th>${esc(t('reason'))}</th><th>${esc(t('status'))}</th><th></th></tr></thead><tbody>
        ${data.map((rv) => `<tr><td>${esc(localized({ en: rv.products?.name_en, bn: rv.products?.name_bn }) || '—')}</td>
          <td style="color:#f59e0b">${'★'.repeat(rv.rating)}${'☆'.repeat(5 - rv.rating)}</td>
          <td>${esc(rv.comment || '—')}</td>
          <td><span class="pill ${rv.is_approved ? 'paid' : 'pending'}">${rv.is_approved ? esc(t('approved')) : esc(t('pendingReview'))}</span></td>
          <td><div class="row">${rv.is_approved ? '' : `<button class="btn btn-sm btn-success" data-approve-review="${rv.id}">${esc(t('approve'))}</button>`}
            <button class="btn btn-sm btn-danger" data-delete-review="${rv.id}">${esc(t('delete'))}</button></div></td></tr>`).join('')}
      </tbody></table>` : `<div class="empty-state"><div class="big">⭐</div><p>${esc(t('noReviews'))}</p></div>`}
    </div>`;
  document.querySelectorAll('[data-approve-review]').forEach((b) => b.addEventListener('click', async () => {
    const { error } = await sb.from('reviews').update({ is_approved: true }).eq('id', b.dataset.approveReview);
    if (error) toast(error.message, 'error'); else { toast(t('saved'), 'success'); renderReviews(); }
  }));
  document.querySelectorAll('[data-delete-review]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm(t('confirmDelete'))) return;
    const { error } = await sb.from('reviews').delete().eq('id', b.dataset.deleteReview);
    if (error) toast(error.message, 'error'); else renderReviews();
  }));
}

/* ------------------------------------------------------------
   Wallet
   ------------------------------------------------------------ */
async function renderWallet() {
  const [{ data: pending }, { data: users }, { data: recent }] = await Promise.all([
    sb.from('wallet_transactions').select('*, profiles(email)').eq('status', 'pending').order('created_at', { ascending: false }),
    sb.from('profiles').select('id, email').order('email'),
    sb.from('wallet_transactions').select('*, profiles(email)').eq('status', 'completed').order('created_at', { ascending: false }).limit(20),
  ]);

  document.getElementById('admin-content').innerHTML = `
    <div class="admin-top"><h2>${esc(t('wallet'))}</h2></div>
    <div class="card panel">
      <h3>${esc(t('pendingOrders'))} — ${esc(t('topup'))}</h3>
      <div class="table-wrap">
        ${(pending || []).length ? `<table><thead><tr><th>${esc(t('user'))}</th><th>${esc(t('amount'))}</th><th>${esc(t('paymentMethod'))}</th><th>${esc(t('copyTxid'))}</th><th></th></tr></thead><tbody>
          ${pending.map((tx) => `<tr><td>${esc(tx.profiles?.email || tx.user_id.slice(0, 8))}</td>
            <td><strong>${money(tx.amount)}</strong></td><td>${esc(tx.payment_method || '—')}</td><td><code>${esc(tx.txid || '—')}</code></td>
            <td><div class="row"><button class="btn btn-sm btn-success" data-approve-topup="${tx.id}">${esc(t('approveTopup'))}</button>
              <button class="btn btn-sm btn-outline" data-reject-topup="${tx.id}">${esc(t('rejectTopup'))}</button></div></td></tr>`).join('')}
        </tbody></table>` : `<p class="muted">${esc(t('noTransactions'))}</p>`}
      </div>
    </div>
    <div class="card panel mt-3" style="max-width:640px">
      <h3>${esc(t('adjustBalance'))}</h3>
      <div class="field"><label>${esc(t('user'))}</label><select class="input" id="adjust-user">
        ${(users || []).map((u) => `<option value="${u.id}">${esc(u.email || u.id)}</option>`).join('')}
      </select></div>
      <div class="field"><label>${esc(t('amount'))} (+ / −)</label><input class="input" id="adjust-amount" type="number" step="1" placeholder="100"></div>
      <div class="field"><label>${esc(t('reason'))}</label><input class="input" id="adjust-note"></div>
      <button class="btn" id="adjust-save">${esc(t('save'))}</button>
    </div>
    <div class="card table-wrap mt-3">
      <h3 style="padding:14px 14px 0">${esc(t('transactions'))}</h3>
      <table><thead><tr><th>${esc(t('date'))}</th><th>${esc(t('user'))}</th><th>${esc(t('type'))}</th><th>${esc(t('amount'))}</th><th>${esc(t('status'))}</th></tr></thead><tbody>
        ${(recent || []).map((tx) => `<tr><td>${formatDate(tx.created_at, true)}</td>
          <td>${esc(tx.profiles?.email || '—')}</td><td>${esc(tx.type)}</td>
          <td>${money(tx.amount)}</td><td>${statusPill(tx.status === 'completed' ? 'paid' : tx.status)}</td></tr>`).join('')}
      </tbody></table>
    </div>`;

  document.querySelectorAll('[data-approve-topup]').forEach((b) => b.addEventListener('click', async () => {
    const { error } = await sb.rpc('approve_wallet_transaction', { p_id: b.dataset.approveTopup });
    if (error) toast(error.message, 'error'); else { toast(t('saved'), 'success'); renderWallet(); }
  }));
  document.querySelectorAll('[data-reject-topup]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm(t('confirmDelete'))) return;
    const { error } = await sb.rpc('reject_wallet_transaction', { p_id: b.dataset.rejectTopup });
    if (error) toast(error.message, 'error'); else renderWallet();
  }));
  document.getElementById('adjust-save').addEventListener('click', async () => {
    const userId = document.getElementById('adjust-user').value;
    const amount = Number(document.getElementById('adjust-amount').value);
    const note = document.getElementById('adjust-note').value.trim();
    if (!userId || !amount) return;
    const { error } = await sb.rpc('adjust_wallet', { p_user_id: userId, p_amount: amount, p_note: note });
    if (error) toast(error.message, 'error'); else { toast(t('saved'), 'success'); renderWallet(); }
  });
}

/* ------------------------------------------------------------
   Settings
   ------------------------------------------------------------ */
function renderSettings() {
  const fields = [
    ['bkash_number', 'bKash'], ['nagad_number', 'Nagad'], ['rocket_number', 'Rocket'],
    ['ltc_address', 'LTC'], ['usdt_address', 'USDT'], ['usdt_network', 'USDT Network'],
    ['support_email', 'Email'], ['discord_url', 'Discord link (https://discord.gg/...)'],
  ];
  document.getElementById('admin-content').innerHTML = `
    <div class="card panel" style="max-width:680px">
      <h3>${esc(t('paymentSettings'))}</h3>
      ${fields.map(([key, label]) => `<div class="field"><label>${esc(label)}</label>
        <input class="input" id="s-${key}" value="${esc(settings[key] || '')}"></div>`).join('')}
      <button class="btn mt-2" id="save-settings">${esc(t('save'))}</button>
    </div>`;
  document.getElementById('save-settings').addEventListener('click', async () => {
    const rows = fields.map(([key]) => ({ key, value: document.getElementById(`s-${key}`).value.trim() }));
    const dl = rows.find((r) => r.key === 'discord_url');
    if (dl && dl.value && !/^https:\/\/(discord\.gg|discord\.com|www\.discord\.com|discordapp\.com)\//i.test(dl.value)) { toast('Discord link must start with https://discord.gg/ or https://discord.com/', 'error'); return; }
    const { error } = await sb.from('settings').upsert(rows);
    if (error) toast(error.message, 'error'); else { toast(t('saved'), 'success'); settings = Object.fromEntries(rows.map((r) => [r.key, r.value])); }
  });
}

/* ------------------------------------------------------------
   Tabs / init
   ------------------------------------------------------------ */
function renderTab() {
  document.querySelectorAll('.admin-sidebar button').forEach((b) => b.classList.toggle('active', b.dataset.tab === activeTab));
  if (activeTab === 'dashboard') renderDashboard();
  if (activeTab === 'products') renderProducts();
  if (activeTab === 'stock') renderStock();
  if (activeTab === 'orders') renderOrders();
  if (activeTab === 'coupons') renderCoupons();
  if (activeTab === 'banners') renderBanners();
  if (activeTab === 'reviews') renderReviews();
  if (activeTab === 'wallet') renderWallet();
  if (activeTab === 'settings') renderSettings();
}

function switchTab(tab) { activeTab = tab; renderTab(); }

async function loadData() {
  const [p, s, o] = await Promise.all([
    sb.from('products').select('*').order('created_at', { ascending: false }),
    sb.from('stock_keys').select('id, product_id, key_text, status, created_at').order('created_at', { ascending: false }),
    sb.from('orders').select('*, order_items(id, quantity, price, key_texts, products(name_en, name_bn)), profiles(email)').order('created_at', { ascending: false }),
  ]);
  products = p.data || [];
  stock = s.data || [];
  orders = o.data || [];
  settings = await getSettings();
}

async function init() {
  await renderShell('admin');
  user = await currentUser();
  if (!user) { location.href = `login.html?next=${encodeURIComponent('admin.html')}`; return; }
  profile = await currentProfile();
  if (profile?.role !== 'admin') {
    document.getElementById('admin-content').innerHTML = `<div class="card empty-state"><div class="big">🔒</div><h2>${esc(t('accessDenied'))}</h2><p class="small">${esc(t('needAdmin'))}</p></div>`;
    return;
  }
  const emailEl = document.getElementById('admin-email');
  if (emailEl) emailEl.textContent = user.email;

  await loadData();
  document.querySelectorAll('.admin-sidebar button').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.tab)));
  renderTab();

  document.addEventListener('languagechange', () => {
    renderTab();
    const btn = document.getElementById('lang-toggle');
    if (btn) btn.textContent = t('lang');
  });
}

init();
