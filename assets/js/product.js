import {
  renderShell, sb, currentUser, getProduct, getProducts, getRatings, productVisual,
  categoryInfo, localized, t, money, esc, addToCart, toast, formatDate,
} from './core.js';

const params = new URLSearchParams(location.search);
const productId = params.get('id');
let product = null;
let qty = 1;

function renderDetail() {
  const root = document.getElementById('detail');
  if (!product) {
    root.innerHTML = `<div class="card empty-state"><div class="big">📦</div><h2>${esc(t('notFound'))}</h2><a class="btn" href="index.html#products">${esc(t('backToShop'))}</a></div>`;
    return;
  }
  const cat = categoryInfo(product.category);
  const name = localized({ en: product.name_en, bn: product.name_bn });
  const desc = localized({ en: product.desc_en, bn: product.desc_bn });
  root.innerHTML = `
    <div class="detail-layout">
      ${productVisual(product, 'detail-visual')}
      <div class="detail-info">
        <span class="product-cat">${esc(localized(cat))}</span>
        <h1>${esc(name)}</h1>
        <p class="muted small">Sold by <strong>${esc(product.seller_name || 'VORTEXIA')}</strong></p>
        <div class="detail-price">${money(product.price)} <small>/ ${esc(t('quantity'))}</small></div>
        <p class="muted">${esc(desc)}</p>
        <div class="row" style="margin-top:12px">
          <span class="pill ${Number(product.available) > 0 ? 'paid' : 'rejected'}">${Number(product.available) > 0 ? `${product.available} ${esc(t('stock'))}` : esc(t('outOfStock'))}</span>
        </div>
        <div class="detail-actions">
          <div class="qty-control"><button id="qty-minus">−</button><span id="qty-value">1</span><button id="qty-plus">+</button></div>
          <button class="btn" id="add-btn" ${Number(product.available) < 1 ? 'disabled' : ''}>🛒 ${esc(t('addToCart'))}</button>
          <button class="btn btn-outline" id="buy-btn" ${Number(product.available) < 1 ? 'disabled' : ''}>${esc(t('buyNow'))}</button>
        </div>
        <div class="info-box"><strong>${esc(t('deliveryInfo'))}</strong>${esc(t('deliveryText'))}</div>
      </div>
    </div>`;

  document.getElementById('qty-minus')?.addEventListener('click', () => {
    qty = Math.max(1, qty - 1);
    document.getElementById('qty-value').textContent = qty;
  });
  document.getElementById('qty-plus')?.addEventListener('click', () => {
    qty = Math.min(Number(product.available) || 99, qty + 1);
    document.getElementById('qty-value').textContent = qty;
  });
  document.getElementById('add-btn')?.addEventListener('click', () => addToCart(product.id, qty));
  document.getElementById('buy-btn')?.addEventListener('click', () => {
    addToCart(product.id, qty);
    location.href = 'cart.html';
  });
}

function relatedCard(p) {
  return `<a class="card product-card" href="product.html?id=${encodeURIComponent(p.id)}">
    ${productVisual(p)}
    <div class="product-body">
      <span class="product-cat">${esc(localized(categoryInfo(p.category)))}</span>
      <div class="product-title">${esc(localized({ en: p.name_en, bn: p.name_bn }))}</div>
      <div class="product-foot"><span class="price">${money(p.price)}</span><span class="btn btn-sm btn-outline">${esc(t('viewDetails'))}</span></div>
    </div>
  </a>`;
}

let selectedStars = 5;

function starsHtml(active = 0) {
  return [1, 2, 3, 4, 5].map((n) => `<button type="button" class="star-btn ${n <= active ? 'on' : ''}" data-star="${n}">★</button>`).join('');
}

async function renderReviews() {
  const area = document.getElementById('review-form-area');
  const list = document.getElementById('review-list');
  const avg = document.getElementById('avg-rating');
  if (!area || !list) return;

  const ratings = await getRatings();
  const r = ratings.find((x) => x.product_id === productId);
  if (avg) avg.textContent = r?.review_count ? `★ ${Number(r.avg_rating).toFixed(1)} · ${r.review_count} ${t('reviews')}` : '';

  let user = null;
  let canReview = false;
  if (sb) {
    user = await currentUser();
    if (user) {
      const { data } = await sb.rpc('can_review', { p_product_id: productId });
      canReview = Boolean(data);
    }
  }

  if (canReview) {
    area.innerHTML = `<div class="card panel" style="max-width:560px">
      <h3>${esc(t('writeReview'))}</h3>
      <div class="row" id="star-picker">${starsHtml(selectedStars)}</div>
      <div class="field mt-2"><textarea class="input" id="review-comment" rows="3"></textarea></div>
      <button class="btn" id="submit-review">${esc(t('submitReview'))}</button>
    </div>`;
    const bindStars = () => {
      area.querySelectorAll('[data-star]').forEach((b) => b.addEventListener('click', () => {
        selectedStars = Number(b.dataset.star);
        const picker = document.getElementById('star-picker');
        if (picker) picker.innerHTML = starsHtml(selectedStars);
        bindStars();
      }));
    };
    bindStars();
    document.getElementById('submit-review').addEventListener('click', async () => {
      const comment = document.getElementById('review-comment').value.trim();
      const { error } = await sb.rpc('submit_review', {
        p_product_id: productId, p_rating: selectedStars, p_comment: comment,
      });
      if (error) toast(error.message, 'error');
      else { toast(t('pendingReview'), 'success'); await renderReviews(); }
    });
  } else {
    area.innerHTML = user ? '' : `<p class="small muted">${esc(t('login'))} — ${esc(t('writeReview'))}</p>`;
  }

  let reviews = [];
  if (sb) {
    const { data } = await sb.from('reviews')
      .select('rating, comment, created_at')
      .eq('product_id', productId).eq('is_approved', true)
      .order('created_at', { ascending: false });
    reviews = data || [];
  }
  list.innerHTML = reviews.length ? reviews.map((rv) => `
    <div class="card panel" style="padding:16px">
      <div class="spread"><strong>${starsHtml(rv.rating)}</strong><span class="small muted">${formatDate(rv.created_at)}</span></div>
      <p class="small mt-2" style="margin:0">${esc(rv.comment)}</p>
      <span class="pill paid small mt-2" style="display:inline-block">${esc(t('verifiedBuyer'))}</span>
    </div>`).join('')
    : `<div class="card empty-state"><div class="big">⭐</div><p>${esc(t('noReviews'))}</p></div>`;
}

async function init() {
  await renderShell('');
  product = await getProduct(productId);
  renderDetail();

  const all = await getProducts();
  const related = all.filter((p) => p.id !== productId && (!product || p.category === product.category)).slice(0, 4);
  const grid = document.getElementById('related-grid');
  grid.innerHTML = related.map(relatedCard).join('');
  await renderReviews();

  document.addEventListener('languagechange', async () => {
    renderDetail();
    grid.innerHTML = related.map(relatedCard).join('');
    await renderReviews();
  });
}

init();
