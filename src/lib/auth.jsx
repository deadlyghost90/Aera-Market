import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, getToken, setToken } from './api.js';

// ---------------------------------------------------------------------------
// Identity layer. When the Firebase project (aera-s-store) is configured,
// sign-in runs through Firebase Identity Toolkit and the returned ID token is
// exchanged at the API for a session after server-side verification
// (Google public keys, RS256). Legacy local accounts (seeded demo logins)
// fall back to the API's session auth so the preview always works.
// ---------------------------------------------------------------------------
// Firebase WEB client identifiers below are the project's PUBLIC values (they
// ship inside every Firebase web app bundle — they are not secrets). Env vars
// override them; the literals keep Firebase auth working on builds that run
// without Vercel env vars (see docs/DEPLOY.md).
const FB = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyAAhQj4TS0TZ9RUelGJrq1YoTC-NBN9h_A',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'aera-s-store.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'aera-s-store'
};
export const FIREBASE_ON = Boolean(FB.apiKey && FB.projectId);

const FB_ERRORS = {
  EMAIL_NOT_FOUND: 'No account found with that email.',
  INVALID_PASSWORD: 'Invalid email or password.',
  INVALID_LOGIN_CREDENTIALS: 'Invalid email or password.',
  INVALID_EMAIL: 'Enter a valid email address.',
  MISSING_EMAIL: 'Enter your email address.',
  MISSING_PASSWORD: 'Enter your password.',
  EMAIL_EXISTS: 'An account with this email already exists — sign in instead.',
  WEAK_PASSWORD: 'Password should be at least 6 characters.',
  OPERATION_NOT_ALLOWED: 'Email/password sign-in is disabled for this Firebase project.',
  PASSWORD_LOGIN_DISABLED: 'Email/password sign-in is disabled for this Firebase project.',
  REQUESTS_FROM_REFERER_BLOCKED: 'This domain is not authorized in the Firebase console (Authentication → Settings → Authorized domains).',
  'API key not valid': 'The Firebase API key was rejected — check the key restrictions in the Google Cloud console.',
  TOO_MANY_ATTEMPTS_TRY_LATER: 'Too many attempts — try again in a minute.'
};
const fbError = msg => FB_ERRORS[String(msg || '').split(':')[0]] || 'Sign-in failed. Please try again.';

async function fbAuth(action, body) {
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:${action}?key=${FB.apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const d = await r.json();
  if (!r.ok) throw new Error(fbError(d.error && d.error.message));
  return d;
}

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [store, setStore] = useState(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    if (!getToken()) { setUser(null); setStore(null); setReady(true); return; }
    try {
      const { user, store } = await api.get('/api/auth/me');
      setUser(user); setStore(store || null);
      if (!user) setToken(null);
    } catch { setUser(null); }
    setReady(true);
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const adopt = async ({ token, user }) => {
    setToken(token); setUser(user);
    const me = await api.get('/api/auth/me');
    setStore(me.store || null);
    return user;
  };

  const nativeSignIn = async (email, password) => {
    const res = await api.post('/api/auth/login', { email, password });
    return adopt(res);
  };

  const signIn = async (email, password) => {
    if (FIREBASE_ON) {
      try {
        const fb = await fbAuth('signInWithPassword', { email, password, returnSecureToken: true });
        return await adopt(await api.post('/api/auth/firebase', { idToken: fb.idToken }));
      } catch (e) {
        // Accounts created before Firebase was attached (demo logins) exist only
        // in the API directory — transparently fall back to session auth.
        if (/Invalid email or password|No account found/.test(e.message)) {
          try { return await nativeSignIn(email, password); } catch { throw e; }
        }
        throw e;
      }
    }
    return nativeSignIn(email, password);
  };

  const signUp = async (email, password, name) => {
    if (FIREBASE_ON) {
      const fb = await fbAuth('signUp', { email, password, returnSecureToken: true });
      const user = await adopt(await api.post('/api/auth/firebase', { idToken: fb.idToken, name }));
      if (name && user.name !== name) await api.patch('/api/account', { name });
      return user;
    }
    const res = await api.post('/api/auth/signup', { email, password, name });
    return adopt(res);
  };

  const resetPassword = async email => {
    if (!FIREBASE_ON) throw new Error('Password reset needs the Firebase project connected.');
    await fbAuth('sendOobCode', { requestType: 'PASSWORD_RESET', email });
    return true;
  };

  const signOut = async () => {
    try { await api.post('/api/auth/logout'); } catch {}
    setToken(null); setUser(null); setStore(null);
  };

  return (
    <AuthCtx.Provider value={{ user, store, ready, signIn, signUp, signOut, refresh, resetPassword, authMode: FIREBASE_ON ? 'firebase' : 'native', firebaseProject: FB.projectId }}>
      {children}
    </AuthCtx.Provider>
  );
}

export const useAuth = () => useContext(AuthCtx);
