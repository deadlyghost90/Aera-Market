import React, { useState } from 'react';
import { Link, useRouter } from '../lib/router.jsx';
import { useAuth } from '../lib/index.js';

export default function CreatorAuth({ mode }) {
  const { signIn, signUp } = useAuth();
  const { navigate } = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async e => {
    e.preventDefault();
    setError(null); setBusy(true);
    try {
      if (mode === 'signup') {
        await signUp(email, password, name);
        navigate('/creator/onboarding');
      } else {
        const user = await signIn(email, password);
        navigate('/creator/dashboard');
      }
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <main className="auth-wrap">
      <div className="auth-card">
        <h1>{mode === 'signup' ? 'Open your creator store' : 'Creator sign in'}</h1>
        <p className="sub">
          {mode === 'signup'
            ? 'One account for selling and buying. Onboarding takes about four minutes.'
            : 'Sign in to reach your dashboard, products and payouts.'}
        </p>
        {error && <div className="form-error">{error}</div>}
        <form onSubmit={submit}>
          {mode === 'signup' && (
            <label className="field">Creator / studio name<input value={name} onChange={e => setName(e.target.value)} required placeholder="e.g. Pixel Forge" /></label>
          )}
          <label className="field">Email<input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@studio.com" /></label>
          <label className="field">Password<input type="password" required minLength={6} value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 6 characters" /></label>
          <button className="btn btn-green" style={{ width: '100%' }} disabled={busy}>
            {busy ? 'Working…' : mode === 'signup' ? 'Create account & start onboarding' : 'Sign in'}
          </button>
        </form>
        <div className="auth-or">or</div>
        <button className="btn-google" disabled title="Requires Firebase project credentials — see the setup checklist">
          Continue with Google (needs Firebase config)
        </button>
        <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 16, textAlign: 'center' }}>
          {mode === 'signup'
            ? <>Already selling? <Link to="/creator/login" style={{ color: 'var(--green-600)', fontWeight: 700 }}>Sign in</Link></>
            : <>New here? <Link to="/creator/signup" style={{ color: 'var(--green-600)', fontWeight: 700 }}>Create a store</Link></>}
        </p>
      </div>
    </main>
  );
}
