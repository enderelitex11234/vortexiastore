import { renderShell, getProducts, getBanners, getRatings, productVisual, categoryInfo, CATEGORIES, localized, t, money, esc } from './core.js';
import { isConfigured } from './config.js';

let allProducts = [];
let ratings = [];

function ratingHtml(p) {
  const r = ratings.find((x) => x.product_id === p.id);
  if (!r || !Number(r.review_count)) return '';
  return `<div class="rating-line">★ ${Number(r.avg_rating).toFixed(1)} <span class="muted">(${r.review_count})</span></div>`;
}

async function renderBanners() {
  const area = document.getElementById('banner-area');
  if (!area) return;
  const banners = await getBanners();
  if (!banners.length) { area.innerHTML = ''; return; }
  area.innerHTML = banners.slice(0, 3).map((b) => `
    <div class="card promo-banner" data-banner="${esc(b.id)}">
      <div class="promo-text">
        <span class="eyebrow">${esc(t('offer'))}</span>
        <h3>${esc(localized({ en: b.title_en, bn: b.title_bn }))}</h3>
        <p>${esc(localized({ en: b.subtitle_en, bn: b.subtitle_bn }))}</p>
        ${b.cta_link ? `<a class="btn btn-sm" href="${esc(b.cta_link)}">${esc(localized({ en: b.cta_en, bn: b.cta_bn }) || t('viewAll'))} →</a>` : ''}
      </div>
      ${b.image_url ? `<img src="${esc(b.image_url)}" alt="">` : '<span class="promo-glyph">🎉</span>'}
      <button class="promo-close" data-close-banner="${esc(b.id)}" title="${esc(t('closeBanner'))}">✕</button>
    </div>`).join('');
  area.querySelectorAll('[data-close-banner]').forEach((btn) => btn.addEventListener('click', () => {
    area.querySelector(`[data-banner="${btn.dataset.closeBanner}"]`)?.remove();
  }));
}

function cardHtml(p) {
  const cat = categoryInfo(p.category);
  const stock = Number(p.available) > 0
    ? `<span class="stock-pill">${p.available} ${esc(t('stock'))}</span>`
    : `<span class="stock-pill empty">${esc(t('outOfStock'))}</span>`;
  return `
    <a class="card product-card" href="product.html?id=${encodeURIComponent(p.id)}">
      ${p.badge ? `<span class="badge">${esc(p.badge)}</span>` : ''}
      ${productVisual(p)}
      ${stock}
      <div class="product-body">
        <span class="product-cat">${esc(localized(cat))}</span>
        <div class="product-title">${esc(localized({ en: p.name_en, bn: p.name_bn }))}</div>
        <div class="product-desc">${esc(localized({ en: p.desc_en, bn: p.desc_bn }))}</div>
        ${ratingHtml(p)}
        <div class="product-foot">
          <span class="price">${money(p.price)}</span>
          <span class="btn btn-sm btn-outline">${esc(t('viewDetails'))}</span>
        </div>
      </div>
    </a>`;
}

function renderCategories() {
  const grid = document.getElementById('category-grid');
  if (!grid) return;
  grid.innerHTML = CATEGORIES.map((c) => `
    <a class="card category-card" href="#all-products" data-category="${c.id}">
      <span class="cat-icon">${c.icon}</span>
      <span><strong>${esc(localized(c))}</strong><span>${esc(t('shop'))} →</span></span>
    </a>`).join('');

  grid.querySelectorAll('[data-category]').forEach((el) => {
    el.addEventListener('click', () => {
      const select = document.getElementById('category-filter');
      if (select) { select.value = el.dataset.category; renderProducts(); }
    });
  });
}

function renderFeatured() {
  const grid = document.getElementById('featured-grid');
  if (!grid) return;
  grid.innerHTML = allProducts.slice(0, 4).map(cardHtml).join('') || `<p class="muted">${esc(t('noResults'))}</p>`;
}

function renderProducts() {
  const grid = document.getElementById('product-grid');
  if (!grid) return;
  const query = (document.getElementById('search')?.value || '').trim().toLowerCase();
  const category = document.getElementById('category-filter')?.value || '';
  const sort = document.getElementById('sort')?.value || 'new';

  let list = allProducts.filter((p) => {
    const matchesCategory = !category || p.category === category;
    const haystack = `${p.name_en} ${p.name_bn} ${p.desc_en} ${p.desc_bn}`.toLowerCase();
    return matchesCategory && (!query || haystack.includes(query));
  });

  if (sort === 'low') list.sort((a, b) => Number(a.price) - Number(b.price));
  if (sort === 'high') list.sort((a, b) => Number(b.price) - Number(a.price));
  if (sort === 'new') list.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  grid.innerHTML = list.map(cardHtml).join('') || `<div class="card empty-state" style="grid-column:1/-1"><div class="big">🔍</div><p>${esc(t('noResults'))}</p></div>`;
  const count = document.getElementById('result-count');
  if (count) count.textContent = `${list.length} ${t('results')}`;
}

function renderCategoryOptions() {
  const select = document.getElementById('category-filter');
  if (!select) return;
  const current = select.value;
  select.innerHTML = `<option value="">${esc(t('all'))}</option>` +
    CATEGORIES.map((c) => `<option value="${c.id}">${esc(localized(c))}</option>`).join('');
  select.value = current;
}

async function init() {
  await renderShell('home');
  renderCategoryOptions();
  renderCategories();

  const notice = document.createElement('div');
  if (!isConfigured()) {
    notice.className = 'notice container';
    notice.style.marginTop = '18px';
    notice.textContent = t('setupNeeded');
    document.querySelector('main')?.prepend(notice);
  }

  allProducts = await getProducts();
  ratings = await getRatings();
  await renderBanners();
  renderFeatured();
  renderProducts();

  ['search', 'category-filter', 'sort'].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', renderProducts);
    document.getElementById(id)?.addEventListener('change', renderProducts);
  });

  document.addEventListener('languagechange', async () => {
    renderCategoryOptions();
    renderCategories();
    renderFeatured();
    renderProducts();
    await renderBanners();
    const btn = document.getElementById('lang-toggle');
    if (btn) btn.textContent = t('lang');
  });

  if (location.hash === '#products' || location.hash === '#all-products') {
    setTimeout(() => document.getElementById(location.hash.slice(1))?.scrollIntoView(), 120);
  }
}

init();
