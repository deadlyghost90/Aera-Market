const KEY = 'aera-market-cart-v1';
export function getCart() {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(value) ? value.filter((item) => item && typeof item.id === 'string') : [];
  } catch { return []; }
}
export function saveCart(items) {
  localStorage.setItem(KEY, JSON.stringify(items));
  window.dispatchEvent(new CustomEvent('aera:cart-updated', { detail: { count: items.length } }));
}
export function addCartItem(id) {
  const items = getCart();
  if (!items.some((item) => item.id === id) && items.length < 10) items.push({ id });
  saveCart(items);
  return items;
}
export function removeCartItem(id) { saveCart(getCart().filter((item) => item.id !== id)); }
export function clearCart() { saveCart([]); }
