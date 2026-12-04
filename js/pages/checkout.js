import { api, currentSession, redirectToLogin } from '../core/api.js';
import { mountShell, money } from '../core/shell.js';
import { getCart } from '../core/cart.js';

await mountShell();
const status = document.getElementById('status');
const actions = document.getElementById('actions');
const itemsHost = document.getElementById('checkout-items');
const totalCell = document.getElementById('checkout-total');
const commissionCell = document.getElementById('commission-label');
const payButton = document.getElementById('pay-button');
const note = document.getElementById('pay-note');
const params = new URLSearchParams(window.location.search);
const productId = params.get('product');
const cartMode = params.get('cart') === '1';
let products = [];

function fail(message) { status.textContent = message; actions.hidden = true; }

async function startPayment() {
  const session = await currentSession();
  if (!session) { redirectToLogin(); return; }
  payButton.disabled = true;
  note.textContent = 'Creating your order…';
  try {
    const order = await api('/api/orders', {
      method: 'POST',
      body: { items: products.map((product) => ({ productId: product.id })) }
    });
    note.textContent = 'Opening the secure checkout…';
    const payment = await api('/api/payments/initiate', { method: 'POST', body: { orderId: order.id } });
    if (!payment?.checkoutUrl) throw new Error('The gateway did not return a checkout link.');
    window.location.assign(payment.checkoutUrl);
  } catch (error) {
    payButton.disabled = false;
    note.textContent = error.message || 'Payment could not be started.';
  }
}

try {
  const ids = cartMode ? [...new Set(getCart().map((item) => item.id))] : productId ? [productId] : [];
  if (!ids.length) { fail('Your cart is empty. Add a product before checkout.'); }
  else {
    const cart = getCart();
    const quantities = new Map(cart.map((item) => [item.id, item.quantity]));
    products = await Promise.all(ids.map((id) => api(`/api/products/${encodeURIComponent(id)}`)));
    products = products.filter((product) => product.status === 'APPROVED');
    if (!products.length) throw new Error('No available products were found for checkout.');
    const config = await api('/api/config/public');
    if (!config.paymentsEnabled) fail('Payments are temporarily unavailable.');
    else {
      itemsHost.replaceChildren();
      let total = 0;
      for (const product of products) {
        const qty = cartMode ? (quantities.get(product.id) || 1) : 1;
        total += product.priceMinor * qty;
        const row = document.createElement('div');
        row.className = 'checkout-line';
        const name = document.createElement('span');
        name.textContent = qty > 1 ? `${product.title} × ${qty}` : product.title;
        const price = document.createElement('strong');
        price.textContent = money(product.priceMinor * qty, product.currency);
        row.append(name, price);
        itemsHost.append(row);
      }
      totalCell.textContent = money(total, products[0].currency);
      commissionCell.textContent = `${config.commissionPercent}% platform fee, included in the order total`;
      status.textContent = 'Review your order, then continue to the secure payment gateway.';
      actions.hidden = false;
    }
  }
} catch (error) { fail(error.message || 'Could not load checkout.'); }
payButton.addEventListener('click', startPayment);
