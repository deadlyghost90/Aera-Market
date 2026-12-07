import React, { useEffect, useState } from 'react';
import { Link, useRouter } from '../lib/router.jsx';
import { useCart } from '../lib/index.js';
import { money } from '../lib/format.js';
import { Minus, Plus, Trash2, ShoppingCart } from 'lucide-react';

export default function CartPage() {
  const { items, setQty, remove } = useCart();
  const { navigate } = useRouter();
  const [products, setProducts] = useState({});
  const [loading, setLoading] = useState(items.length > 0);

  useEffect(() => {
    if (!items.length) { setLoading(false); return; }
    setLoading(true);
    fetch('/api/products?ids=' + items.map(i => i.productId).join(','))
      .then(r => r.json())
      .then(d => {
        const map = {};
        (d.products || []).forEach(p => { map[p.id] = p; });
        setProducts(map);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [items.map(i => i.productId).join(',')]);

  const lines = items.map(i => ({ ...i, p: products[i.productId] })).filter(l => l.p);
  const subtotal = lines.reduce((s, l) => s + l.p.price * l.qty, 0);

  if (!loading && items.length === 0) {
    return (
      <main className="container" style={{ padding: '70px var(--gutter) 80px' }}>
        <div className="empty-state">
          <ShoppingCart size={34} style={{ margin: '0 auto 12px', color: 'var(--green-500)' }} />
          <p style={{ fontWeight: 700, color: 'var(--ink)', marginBottom: 6 }}>Your cart is empty.</p>
          <p style={{ marginBottom: 16 }}>Browse the catalog and add digital products to get started.</p>
          <Link to="/browse" className="btn btn-mint btn-sm">Explore products</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="container" style={{ padding: '34px var(--gutter) 60px' }}>
      <h1 style={{ font: '700 30px var(--font)', color: 'var(--ink)', marginBottom: 22 }}>Your cart</h1>
      <div className="cart-layout">
        <div className="cart-card">
          {loading && <p style={{ color: 'var(--muted)' }}>Updating cart…</p>}
          {lines.map(l => (
            <div className="cart-line" key={l.productId}>
              <img src={l.p.images[0]} alt={l.p.title} />
              <div>
                <b>{l.p.title}</b>
                <span className="store">by {l.p.sellerName}{l.p.storeUsername ? <> · <Link to={`/creator/${l.p.storeUsername}`} style={{ color: 'var(--green-600)' }}>visit store</Link></> : null}</span>
              </div>
              <div className="qty">
                <button onClick={() => setQty(l.productId, l.qty - 1)} aria-label="Decrease"><Minus size={14} /></button>
                <span>{l.qty}</span>
                <button onClick={() => setQty(l.productId, l.qty + 1)} aria-label="Increase"><Plus size={14} /></button>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <span className="line-price">{money(l.p.price * l.qty)}</span>
                <button onClick={() => remove(l.productId)} title="Remove" aria-label="Remove"><Trash2 size={16} /></button>
              </div>
            </div>
          ))}
        </div>
        <aside className="summary">
          <div className="cart-card">
            <h3 style={{ font: '700 18px var(--font)', color: 'var(--ink)', marginBottom: 14 }}>Order summary</h3>
            <div className="summary-row"><span>Items</span><span>{lines.reduce((s, l) => s + l.qty, 0)}</span></div>
            <div className="summary-row"><span>Subtotal</span><span>{money(subtotal)}</span></div>
            <div className="summary-row"><span>Instant delivery</span><span>Free</span></div>
            <div className="summary-row total"><span>Total</span><span>{money(subtotal)}</span></div>
            <button className="btn btn-green" style={{ width: '100%', marginTop: 14 }} onClick={() => navigate('/checkout')}>
              Proceed to checkout
            </button>
            <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 12, lineHeight: 1.5 }}>
              Downloads unlock as soon as the payment provider confirms your order — never before.
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}
