import React, { useEffect, useState } from 'react';
import { Link, useRouter } from '../lib/router.jsx';
import { api, useAuth, useCart } from '../lib/index.js';
import { money, shortDate } from '../lib/format.js';
import { FileDown, Lock, Package, LogOut, Store } from 'lucide-react';

export default function Account() {
  const { user, store, ready, signIn, signUp, signOut, resetPassword, authMode, firebaseProject } = useAuth();
  const { count } = useCart();
  const { navigate } = useRouter();
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [orders, setOrders] = useState(null);
  const [orderCode, setOrderCode] = useState('');
  const [orderEmail, setOrderEmail] = useState('');
  const [guestOrder, setGuestOrder] = useState(null);

  useEffect(() => {
    if (user) {
      api.get('/api/orders').then(d => setOrders(d.orders)).catch(() => setOrders([]));
    } else {
      setOrders(null);
    }
  }, [user]);

  const submit = async e => {
    e.preventDefault();
    setError(null); setNotice(null);
    try {
      if (mode === 'signin') await signIn(email, password);
      else await signUp(email, password, name);
    } catch (err) { setError(err.message); }
  };

  const forgot = async () => {
    setError(null); setNotice(null);
    if (!email.trim()) { setError('Enter your email above first, then click "Forgot password?".'); return; }
    try {
      await resetPassword(email.trim());
      setNotice('Password reset email sent — check your inbox.');
    } catch (err) { setError(err.message); }
  };

  const checkGuestOrder = async e => {
    e.preventDefault();
    setError(null); setNotice(null); setGuestOrder(null);
    try {
      const d = await api.get(`/api/orders/lookup?code=${encodeURIComponent(orderCode)}&email=${encodeURIComponent(orderEmail)}`);
      setGuestOrder(d.order);
    } catch (err) { setError(err.message); }
  };

  if (!ready) return <main className="container" style={{ padding: 80, color: 'var(--muted)' }}>Loading…</main>;

  if (!user) {
    return (
      <main className="auth-wrap">
        <div className="auth-card">
          <h1>{mode === 'signin' ? 'Welcome back' : 'Create your account'}</h1>
          <p className="sub">Track orders, keep downloads forever, and save products across devices.</p>
          <div className="tabs" style={{ width: '100%' }}>
            <button className={mode === 'signin' ? 'on' : ''} onClick={() => setMode('signin')} style={{ flex: 1 }}>Sign in</button>
            <button className={mode === 'signup' ? 'on' : ''} onClick={() => setMode('signup')} style={{ flex: 1 }}>Sign up</button>
          </div>
          {error && <div className="form-error">{error}</div>}
          {notice && <div style={{ background: 'var(--mint-100)', color: 'var(--teal-950)', borderRadius: 8, padding: '9px 14px', fontSize: 13, marginTop: 10 }}>{notice}</div>}
          <form onSubmit={submit}>
            {mode === 'signup' && (
              <label className="field">Name<input value={name} onChange={e => setName(e.target.value)} placeholder="Your name" /></label>
            )}
            <label className="field">Email<input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></label>
            <label className="field">Password<input type="password" required minLength={6} value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 6 characters" /></label>
            {mode === 'signin' && (
              <button type="button" onClick={forgot} style={{ fontSize: 13, color: 'var(--link-500)', margin: '-6px 0 12px', display: 'block' }}>Forgot password?</button>
            )}
            <button className="btn btn-green" style={{ width: '100%' }}>{mode === 'signin' ? 'Sign in' : 'Create account'}</button>
          </form>
          <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 14, lineHeight: 1.6 }}>
            {authMode === 'firebase'
              ? `Accounts run through Firebase Authentication (project ${firebaseProject}) — passwords are verified by Google's identity service, and the server checks every ID token before issuing a session.`
              : 'Accounts are secured with salted password hashing.'}
          </p>
          <div className="auth-or">track a guest order</div>
          <form onSubmit={checkGuestOrder} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input value={orderCode} onChange={e => setOrderCode(e.target.value)} required placeholder="Order code (AEM-XXXXXX)"
              style={{ flex: '1 1 140px', border: '1px solid var(--line)', borderRadius: 200, padding: '9px 16px', outlineColor: 'var(--green-500)' }} />
            <input value={orderEmail} onChange={e => setOrderEmail(e.target.value)} type="email" required placeholder="Email used at checkout"
              style={{ flex: '1 1 160px', border: '1px solid var(--line)', borderRadius: 200, padding: '9px 16px', outlineColor: 'var(--green-500)' }} />
            <button className="btn btn-outline btn-sm">Find</button>
          </form>
          {guestOrder && (
            <div className="order-card" style={{ marginTop: 14 }}>
              <div className="head">
                <span className="order-code">{guestOrder.code}</span>
                <span style={{ color: 'var(--muted)', fontSize: 13 }}>{money(guestOrder.total)}</span>
                <span className={'pill-status ' + guestOrder.status}>{guestOrder.status === 'paid' ? 'Paid' : guestOrder.status === 'awaiting_payment' ? 'Awaiting payment' : guestOrder.status}</span>
              </div>
              {guestOrder.items.map(i => (
                <div className="dl-row" key={i.productId}>
                  <span>{i.title} × {i.qty}</span>
                  {guestOrder.status === 'paid' && i.fileKey
                    ? <a className="btn btn-green btn-sm" href={`/api/download/${guestOrder.id}/${i.productId}?email=${encodeURIComponent(guestOrder.email)}`} download><FileDown size={15} /> Download</a>
                    : <span className="locked" style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><Lock size={13} /> {guestOrder.status === 'awaiting_payment' ? 'Unlocks after payment confirmation' : 'No file attached'}</span>}
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="container" style={{ padding: '34px var(--gutter) 60px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14, marginBottom: 24 }}>
        <div>
          <h1 style={{ font: '700 30px var(--font)', color: 'var(--ink)' }}>Hi, {user.name}</h1>
          <p style={{ color: 'var(--muted)', fontSize: 14, marginTop: 4 }}>{user.email} · account since {shortDate(user.createdAt)}</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          {store && <Link to="/creator/dashboard" className="btn btn-outline btn-sm"><Store size={15} /> Creator dashboard</Link>}
          <button className="btn btn-outline btn-sm" onClick={async () => { await signOut(); navigate('/'); }}><LogOut size={15} /> Sign out</button>
        </div>
      </div>

      <h2 style={{ font: '700 22px var(--font)', color: 'var(--ink)', margin: '10px 0 16px' }}>Your orders</h2>
      {orders === null && <p style={{ color: 'var(--muted)' }}>Loading orders…</p>}
      {orders && orders.length === 0 && (
        <div className="empty-state">
          <Package size={30} style={{ margin: '0 auto 10px', color: 'var(--green-500)' }} />
          <p>No orders yet. Everything you buy will appear here with its downloads.</p>
          <Link to="/browse" className="btn btn-mint btn-sm" style={{ marginTop: 14 }}>Start shopping</Link>
        </div>
      )}
      {orders && orders.map(o => (
        <div className="order-card" key={o.id}>
          <div className="head">
            <span className="order-code">{o.code}</span>
            <span style={{ color: 'var(--muted)', fontSize: 13 }}>{shortDate(o.createdAt)} · {money(o.total)}</span>
            <span className={'pill-status ' + o.status}>{o.status === 'paid' ? 'Paid' : o.status === 'awaiting_payment' ? 'Awaiting payment' : o.status}</span>
          </div>
          {o.items.map(i => (
            <div className="dl-row" key={i.productId}>
              <span>{i.title} × {i.qty}</span>
              {o.status === 'paid' && i.fileKey ? (
                <a className="btn btn-green btn-sm" href={`/api/download/${o.id}/${i.productId}?email=${encodeURIComponent(o.email)}`} download>
                  <FileDown size={15} /> Download
                </a>
              ) : (
                <span className="locked" style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                  <Lock size={13} /> {o.status === 'awaiting_payment' ? 'Unlocks after payment confirmation' : 'No file attached'}
                </span>
              )}
            </div>
          ))}
        </div>
      ))}
    </main>
  );
}
