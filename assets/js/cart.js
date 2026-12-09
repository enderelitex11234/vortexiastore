import {
  renderShell, getProducts, getCart, setCartQty, removeFromCart, clearCart,
  categoryInfo, localized, t, money, esc,
} from './core.js';

let catalog = [];

function render() {
  const cart = getCart();
  const items = cart.map((i) => ({ ...i, product: catalog.find((p) => p.id === i.id) })).filter((i) => i.product);
  const itemsRoot = document.getElementById('cart-items');
  const summary = document.getElementById('cart-summary');
  const countText = document.getElementById('cart-count-text');

  const totalQty = items.reduce((s, i) => s + i.qty, 0);
  if (countText) countText.textContent = `${totalQty} ${t('items')}`;

  if (!items.length) {
    itemsRoot.innerHTML = `<div class="empty-state"><div class="big">🛒</div><h2>${esc(t('cartEmpty'))}</h2><p class="muted">${esc(t('cartEmptySub'))}</p><a class="btn" href="index.html#products">${esc(t('continueShopping'))}</a></div>`;
    summary.innerHTML = '';
    return;
  }

  itemsRoot.innerHTML = items.map(({ product: p, qty }) => `
    <div class="cart-item">
      <a class="thumb" href="product.html?id=${encodeURIComponent(p.id)}">${p.image_url ? `<img src="${esc(p.image_url)}" alt="">` : `<span>${categoryInfo(p.category).icon}</span>`}</a>
      <div><a href="product.html?id=${encodeURIComponent(p.id)}"><h3>${esc(localized({ en: p.name_en, bn: p.name_bn }))}</h3></a>
        <span class="muted small">${money(p.price)}</span></div>
      <div class="qty-control"><button data-minus="${esc(p.id)}">−</button><span>${qty}</span><button data-plus="${esc(p.id)}">+</button></div>
      <div class="row" style="justify-content:flex-end"><strong>${money(p.price * qty)}</strong>
        <button class="btn btn-ghost btn-icon" data-remove="${esc(p.id)}" title="${esc(t('remove'))}">✕</button></div>
    </div>`).join('');

  const subtotal = items.reduce((s, i) => s + i.product.price * i.qty, 0);
  summary.innerHTML = `
    <h3>${esc(t('summary'))}</h3>
    <div class="summary-line"><span>${esc(t('subtotal'))} (${totalQty} ${t('items')})</span><strong>${money(subtotal)}</strong></div>
    <div class="summary-line"><span>${esc(t('shippingNote'))}</span><strong>${money(0)}</strong></div>
    <div class="summary-line total-line"><span>${esc(t('total'))}</span><strong>${money(subtotal)}</strong></div>
    <a class="btn btn-block mt-2" href="checkout.html">${esc(t('proceed'))} →</a>
    <div class="row mt-2"><button class="btn btn-ghost btn-sm" id="clear-cart">${esc(t('clear'))}</button>
      <a class="btn btn-ghost btn-sm" href="index.html#products">${esc(t('continueShopping'))}</a></div>`;

  itemsRoot.querySelectorAll('[data-minus]').forEach((b) => b.addEventListener('click', () => { setCartQty(b.dataset.minus, (cart.find((i) => i.id === b.dataset.minus)?.qty || 1) - 1); render(); }));
  itemsRoot.querySelectorAll('[data-plus]').forEach((b) => b.addEventListener('click', () => { setCartQty(b.dataset.plus, (cart.find((i) => i.id === b.dataset.plus)?.qty || 1) + 1); render(); }));
  itemsRoot.querySelectorAll('[data-remove]').forEach((b) => b.addEventListener('click', () => { removeFromCart(b.dataset.remove); render(); }));
  document.getElementById('clear-cart')?.addEventListener('click', () => { if (confirm(t('confirmDelete'))) { clearCart(); render(); } });
}

async function init() {
  await renderShell('cart');
  catalog = await getProducts();
  render();
  document.addEventListener('languagechange', render);
}

init();
