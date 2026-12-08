import React, { useEffect, useState } from 'react';
import { Link, useRouter } from '../lib/router.jsx';
import { fbSignIn, fbSignUp, fbGoogle, fbReset, authError, watchFbUser, fbAuthDiagnose } from '../lib/firebase.js';
import { bridgeSession } from './studio/data.js';
import { Zap, ShieldCheck, LayoutDashboard, Loader2, ArrowLeft } from 'lucide-react';

/* Creator Studio sign in / sign up — Firebase Auth (email+password, Google).
   After auth, the marketplace session is bridged (POST /api/auth/firebase)
   so publishing and the real orders ledger work immediately. */

const FEATURES = [
  { icon: Zap, title: 'Instant delivery', text: 'Files unlock automatically the moment the payment provider confirms an order.' },
  { icon: LayoutDashboard, title: 'One honest dashboard', text: 'Products, orders, revenue and payouts — computed from the real ledger, never estimated.' },
  { icon: ShieldCheck, title: 'Secure by design', text: 'Firebase Auth identity, rules-guarded Firestore, files stored on Backblaze B2.' }
];

export default function CreatorAuth({ mode }) {
  const { navigate } = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState(null);
  const [info, setInfo] = useState(null);
  const [busy, setBusy] = useState(null);
  const [diag, setDiag] = useState(null);
  const [diagBusy, setDiagBusy] = useState(false);

  const runDiag = async () => {
    setDiagBusy(true);
    try { setDiag(await fbAuthDiagnose()); }
    catch (e) { setDiag({ ok: false, checks: [], hint: e.message || 'Diagnostics failed to run.' }); }
    finally { setDiagBusy(false); }
  };

  // Already signed in? Straight to the studio.
  useEffect(() => {
    const unsub = watchFbUser(u => { if (u) navigate('/studio'); });
    return () => unsub();
  }, [navigate]);

  const done = async () => {
    try { await bridgeSession(); } catch { /* the studio surface shows bridge errors honestly */ }
    navigate('/studio');
  };

  const submit = async e => {
    e.preventDefault();
    setError(null); setBusy('email');
    try {
      if (mode === 'signup') await fbSignUp(email, password, name);
      else await fbSignIn(email, password);
      await done();
    } catch (err) { setError(authError(err)); } finally { setBusy(null); }
  };

  const google = async () => {
    setError(null); setBusy('google');
    try { await fbGoogle(); await done(); }
    catch (err) { setError(authError(err)); } finally { setBusy(null); }
  };

  const reset = async () => {
    if (!email) { setError('Enter your email first, then press "Forgot password".'); return; }
    setError(null);
    try { await fbReset(email); setInfo('Password reset email sent — check your inbox.'); }
    catch (err) { setError(authError(err)); }
  };

  return (
    <main className="studio-auth">
      <div className="art">
        <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: 'rgba(255,255,255,.85)', font: '700 14px Lato', marginBottom: 34 }}>
          <ArrowLeft size={15} /> Back to Aera Market
        </Link>
        <span style={{ color: 'var(--mint-200)', font: '700 13px Lato', letterSpacing: '1.6px', textTransform: 'uppercase' }}>Aera Market · Creator Studio</span>
        <h1 style={{ font: '800 clamp(30px, 3.6vw, 42px)/1.15 Lato', margin: '14px 0 12px', maxWidth: 480 }}>
          {mode === 'signup' ? <>Sell your digital work with a <em style={{ color: '#7ed69c', fontStyle: 'normal' }}>professional studio</em> behind it.</> : <>Welcome back to your <em style={{ color: '#7ed69c', fontStyle: 'normal' }}>studio</em>.</>}
        </h1>
        <p style={{ color: 'rgba(255,255,255,.78)', maxWidth: 440, lineHeight: 1.7, fontSize: 15 }}>
          Your products, orders, customers and payouts — in one clean panel. Built on Firebase Auth, Firestore and Realtime Database; your files live on Backblaze B2.
        </p>
        <div style={{ marginTop: 10 }}>
          {FEATURES.map(f => (
            <div className="feat" key={f.title}>
              <span className="ic"><f.icon size={17} /></span>
              <div><b>{f.title}</b><p>{f.text}</p></div>
            </div>
          ))}
        </div>
      </div>

      <div className="form-col">
        <div className="form-box">
          <h1>{mode === 'signup' ? 'Open your Creator Studio' : 'Creator sign in'}</h1>
          <p className="sub">
            {mode === 'signup' ? 'One account for the studio and the marketplace. Takes about a minute.' : 'Sign in to reach your dashboard, products and payouts.'}
          </p>
          {error && <div className="sd-banner err" style={{ marginTop: -6 }}>{error}</div>}
          {error && (
            <button onClick={runDiag} disabled={diagBusy} className="sd-diag-btn">
              {diagBusy ? 'Checking…' : 'Run auth diagnostics'}
            </button>
          )}
          {diag && (
            <div className={'sd-diag ' + (diag.ok ? 'ok' : 'bad')}>
              {diag.checks.map(c => (
                <div className="sd-diag-row" key={c.name}>
                  <span className={'dot ' + (c.ok ? 'ok' : 'bad')} />
                  <b>{c.name}</b>
                  <code>{c.detail}</code>
                </div>
              ))}
              <p>{diag.hint}</p>
            </div>
          )}
          {info && <div className="sd-banner info" style={{ marginTop: -6 }}>{info}</div>}
          <form onSubmit={submit}>
            {mode === 'signup' && (
              <label className="sd-field"><span>Creator / studio name</span>
                <input className="sd-input" value={name} onChange={e => setName(e.target.value)} required placeholder="e.g. Pixel Forge" />
              </label>
            )}
            <label className="sd-field"><span>Email</span>
              <input className="sd-input" type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@studio.com" />
            </label>
            <label className="sd-field"><span>Password</span>
              <input className="sd-input" type="password" required minLength={6} value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 6 characters" />
            </label>
            <button className="sd-btn sd-btn-primary" style={{ width: '100%', justifyContent: 'center' }} disabled={!!busy}>
              {busy === 'email' ? <Loader2 size={15} className="spin" /> : null}
              {mode === 'signup' ? 'Create account' : 'Sign in'}
            </button>
          </form>
          {mode === 'login' && (
            <button onClick={reset} style={{ border: 0, background: 'none', color: 'var(--sd-green)', font: '700 13px Lato', padding: 0, marginTop: 10, cursor: 'pointer' }}>Forgot password?</button>
          )}
          <div className="divider">or</div>
          <button className="gbtn" onClick={google} disabled={!!busy}>
            {busy === 'google' ? <Loader2 size={16} className="spin" /> : (
              <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.9-.1-1.7-.2-2.5H12v4.8h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.9z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3a7.2 7.2 0 0 1-10.8-3.8H1.3v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.4.6 4.6 1.8l3.5-3.5A12 12 0 0 0 1.3 6.6l4 3.1A7.2 7.2 0 0 1 12 4.8z"/></svg>
            )}
            Continue with Google
          </button>
          <p style={{ fontSize: 13.5, color: 'var(--sd-muted)', marginTop: 18, textAlign: 'center' }}>
            {mode === 'signup'
              ? <>Already selling? <Link to="/creator/login" style={{ color: 'var(--sd-green)', fontWeight: 700 }}>Sign in</Link></>
              : <>New here? <Link to="/creator/signup" style={{ color: 'var(--sd-green)', fontWeight: 700 }}>Open your studio</Link></>}
          </p>
        </div>
      </div>
    </main>
  );
}
