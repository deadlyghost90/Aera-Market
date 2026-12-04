const KEY = 'aera-market-cart-v1';
export function getCart() {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(value) ? value.filter((item) => item && typeof item.id === 'string' && Number.isFinite(item.quantity) && item.quantity > 0) : [];
  } catch { return []; }
}
export function saveCart(items) {
  localStorage.setItem(KEY, JSON.stringify(items));
  window.dispatchEvent(new CustomEvent('aera:cart-updated', { detail: { count: items.reduce((sum, item) => sum + item.quantity, 0) } }));
}
export function addCartItem(id) {
  const items = getCart();
  const existing = items.find((item) => item.id === id);
  if (existing) existing.quantity = Math.min(99, existing.quantity + 1);
  else items.push({ id, quantity: 1 });
  saveCart(items);
  return items;
}
export function removeCartItem(id) { saveCart(getCart().filter((item) => item.id !== id)); }
export function clearCart() { saveCart([]); }
