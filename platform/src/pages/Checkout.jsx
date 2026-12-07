import React, { useEffect, useState } from 'react';
import { Link, useRouter } from '../lib/router.jsx';
import { api, useCart, useAuth } from '../lib/index.js';
import { money } from '../lib/format.js';

export default function Checkout() {
  const { items, clear } = useCart();
  const { user } = useAuth();
  const { navigate } = useRouter();
  const [products, setProducts] = useState({});
  const [email, setEmail] = useState(user ? user.email : '');
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState(null);
  const [order, setOrder] = useState(null);
  const [payment, setPayment] = useState(null);

  useEffect(() => {
    if (!items.length) return;
    fetch('/api/products?ids=' + items.map(i => i.productId).join(','))
      .then(r => r.json())
      .then(d => { const map = {}; (d.products || []).forEach(p => { map[p.id] = p; }); setProducts(map); })
      .catch(() => {});
  }, [items.map(i => i.productId).join(',')]);

  const lines = items.map(i => ({ ...i, p: products[i.productId] })).filter(l => l.p);
  const subtotal = lines.reduce((s, l) => s + l.p.price * l.qty, 0);

  const placeOrder = async e => {
    e.preventDefault();
    setError(null);
    if (!lines.length) { setError('Your cart is empty.'); return; }
    setPlacing(true);
    try {
      const res = await api.post('/api/checkout', { email, items: items.map(i => ({ productId: i.productId, qty: i.qty })) });
      setOrder(res.order);
      setPayment(res.payment);
      clear();
    } catch (err) {
      setError(err.message);
    } finally {
      setPlacing(false);
    }
  };

  if (order) {
    const paid = order.status === 'paid';
    return (
      <main className="container" style={{ padding: '50px var(--gutter) 80px', maxWidth: 860 }}>
        <h1 style={{ font: '700 30px var(--font)', color: 'var(--ink)' }}>Order received</h1>
        <p style={{ color: 'var(--muted)', marginTop: 8 }}>
          Order <span className="order-code">{order.code}</span> · {money(order.total)} · {order.items.length} item(s) → delivery to <b>{order.email}</b>
        </p>
        <div className={'status-banner ' + (paid ? 'paid' : 'pending')}>
          {paid
            ? <>Payment confirmed by the provider. Your downloads are unlocked — open <Link to="/account" style={{ textDecoration: 'underline' }}>your account</Link> to download files any time.</>
            : <><b>{payment.configured ? 'Waiting for payment confirmation.' : 'Payment provider not connected yet.'}</b><br />{payment.message}<br /><br />
               This order is stored with status <b>{order.status}</b> and stays locked until the payment provider webhook confirms payment. No success state is shown or simulated before that confirmation.</>}
        </div>
        <div className="cart-card" style={{ marginTop: 22 }}>
          <h3 style={{ font: '700 18px var(--font)', color: 'var(--ink)', marginBottom: 12 }}>Items in this order</h3>
          {order.items.map(i => (
            <div className="dl-row" key={i.productId}>
              <span>{i.title} × {i.qty} — {money(i.price * i.qty)}</span>
              <span className="locked">{paid ? 'Unlocked in Account → Orders' : 'Locked until payment confirmed'}</span>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 12, marginTop: 22, flexWrap: 'wrap' }}>
          <Link to="/browse" className="btn btn-mint">Continue shopping</Link>
          <Link to="/account" className="btn btn-outline">View my orders</Link>
        </div>
      </main>
    );
  }

  if (!items.length) {
    return (
      <main className="container" style={{ padding: '70px var(--gutter) 80px' }}>
        <div className="empty-state">
          <p style={{ fontWeight: 700, color: 'var(--ink)' }}>Nothing to check out.</p>
          <Link to="/browse" className="btn btn-mint btn-sm" style={{ marginTop: 14 }}>Browse products</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="container" style={{ padding: '34px var(--gutter) 60px' }}>
      <h1 style={{ font: '700 30px var(--font)', color: 'var(--ink)', marginBottom: 22 }}>Checkout</h1>
      <div className="checkout-grid">
        <form className="cart-card" onSubmit={placeOrder}>
          {error && <div className="form-error">{error}</div>}
          <label className="field">
            Email for order delivery & downloads
            <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" />
          </label>
          <div className="form-note">
            <b>How payments work on Aera Market:</b> when you place the order, it is created with status
            <b> awaiting_payment</b> and handed to the payment provider. Your downloads unlock only after the
            provider's webhook confirms the payment server-side. Until payment keys are configured, orders are
            recorded and queued — and we will tell you exactly that, instead of pretending a payment succeeded.
          </div>
          <button className="btn btn-green" style={{ width: '100%', marginTop: 18 }} disabled={placing}>
            {placing ? 'Placing order…' : `Place order · ${money(subtotal)}`}
          </button>
          {user ? (
            <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 12 }}>Signed in as {user.email} — the order will be linked to your account.</p>
          ) : (
            <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 12 }}>Guest checkout. <Link to="/account" style={{ color: 'var(--green-600)', fontWeight: 700 }}>Sign in</Link> to keep orders in your account.</p>
          )}
        </form>
        <aside className="summary">
          <div className="cart-card">
            <h3 style={{ font: '700 18px var(--font)', color: 'var(--ink)', marginBottom: 14 }}>Order summary</h3>
            {lines.map(l => (
              <div className="summary-row" key={l.productId} style={{ marginBottom: 8 }}>
                <span>{l.p.title.length > 26 ? l.p.title.slice(0, 26) + '…' : l.p.title} × {l.qty}</span>
                <span>{money(l.p.price * l.qty)}</span>
              </div>
            ))}
            <div className="summary-row total"><span>Total</span><span>{money(subtotal)}</span></div>
          </div>
        </aside>
      </div>
    </main>
  );
}
