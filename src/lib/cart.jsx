import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';

// Cart + wishlist live in localStorage (guest-friendly), synced against the
// catalog when checking out. No server state is faked here.
const CART_KEY = 'aera_cart';
const SAVED_KEY = 'aera_saved';

const CartCtx = createContext(null);
const read = (k, fallback) => { try { return JSON.parse(localStorage.getItem(k)) || fallback; } catch { return fallback; } };

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => read(CART_KEY, []));
  const [saved, setSaved] = useState(() => read(SAVED_KEY, []));

  useEffect(() => { localStorage.setItem(CART_KEY, JSON.stringify(items)); }, [items]);
  useEffect(() => { localStorage.setItem(SAVED_KEY, JSON.stringify(saved)); }, [saved]);

  const add = useCallback((productId, qty = 1) => {
    setItems(prev => {
      const found = prev.find(i => i.productId === productId);
      if (found) return prev.map(i => i.productId === productId ? { ...i, qty: Math.min(9, i.qty + qty) } : i);
      return [...prev, { productId, qty }];
    });
  }, []);
  const setQty = useCallback((productId, qty) => {
    setItems(prev => qty <= 0 ? prev.filter(i => i.productId !== productId) : prev.map(i => i.productId === productId ? { ...i, qty: Math.min(9, qty) } : i));
  }, []);
  const remove = useCallback(productId => setItems(prev => prev.filter(i => i.productId !== productId)), []);
  const clear = useCallback(() => setItems([]), []);

  const toggleSaved = useCallback(productId => {
    setSaved(prev => prev.includes(productId) ? prev.filter(x => x !== productId) : [...prev, productId]);
  }, []);

  const count = items.reduce((s, i) => s + i.qty, 0);
  return <CartCtx.Provider value={{ items, saved, add, setQty, remove, clear, toggleSaved, count }}>{children}</CartCtx.Provider>;
}

export const useCart = () => useContext(CartCtx);
