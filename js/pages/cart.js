import { api } from '../core/api.js';
import { mountShell, money } from '../core/shell.js';
import { getCart, removeCartItem } from '../core/cart.js';

await mountShell('/cart.html');
const host = document.getElementById('cart-items');
const count = document.getElementById('cart-count');
const subtotal = document.getElementById('cart-subtotal');
const checkout = document.getElementById('checkout-link');
const note = document.getElementById('cart-note');
let products = [];

function render() {
  const cart = getCart();
  const byId = new Map(products.map((product) => [product.id, product]));
  const valid = cart.filter((item) => byId.has(item.id));
  const totalCount = valid.reduce((sum, item) => sum + item.quantity, 0);
  const total = valid.reduce((sum, item) => sum + (byId.get(item.id).priceMinor || 0) * item.quantity, 0);
  count.textContent = String(totalCount);
  subtotal.textContent = money(total);
  checkout.hidden = valid.length === 0;
  host.replaceChildren();
  if (!valid.length) {
    const empty = document.createElement('div');
    empty.className = 'cart-empty';
    const title = document.createElement('h3');
    title.textContent = 'Your cart is empty';
    const copy = document.createElement('p');
    copy.className = 'muted mt-1';
    copy.textContent = 'Explore the marketplace and add a product to get started.';
    const link = document.createElement('a');
    link.className = 'btn btn-primary mt-2';
    link.href = '/explore.html';
    link.textContent = 'Explore products';
    empty.append(title, copy, link);
    host.append(empty);
    note.textContent = '';
    return;
  }
  for (const item of valid) {
    const product = byId.get(item.id);
    const row = document.createElement('article');
    row.className = 'cart-item';
    const thumb = document.createElement('div');
    thumb.className = 'cart-thumb';
    if (product.previewUrl) {
      const img = document.createElement('img');
      img.src = product.previewUrl;
      img.alt = product.title;
      thumb.append(img);
    } else thumb.textContent = 'Digital';
    const details = document.createElement('div');
    details.className = 'cart-item-details';
    const title = document.createElement('a');
    title.href = `/product.html?id=${encodeURIComponent(product.id)}`;
    title.textContent = product.title;
    const meta = document.createElement('p');
    meta.className = 'muted small';
    meta.textContent = `${item.quantity} × ${money(product.priceMinor, product.currency)}`;
    details.append(title, meta);
    const price = document.createElement('strong');
    price.textContent = money(product.priceMinor * item.quantity, product.currency);
    const remove = document.createElement('button');
    remove.className = 'btn btn-ghost btn-sm';
    remove.type = 'button';
    remove.textContent = 'Remove';
    remove.addEventListener('click', () => { removeCartItem(item.id); render(); });
    row.append(thumb, details, price, remove);
    host.append(row);
  }
  note.textContent = 'Your cart is saved in this browser until you remove items.';
}
try {
  const ids = [...new Set(getCart().map((item) => item.id))];
  products = await Promise.all(ids.map((id) => api(`/api/products/${encodeURIComponent(id)}`).catch(() => null)));
  products = products.filter((product) => product && product.status === 'APPROVED');
  const validIds = new Set(products.map((product) => product.id));
  for (const item of getCart()) if (!validIds.has(item.id)) removeCartItem(item.id);
  render();
} catch (error) {
  host.textContent = error.message || 'Could not load your cart.';
}
window.addEventListener('aera:cart-updated', render);
