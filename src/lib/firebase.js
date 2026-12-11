import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, signInWithPopup, GoogleAuthProvider,
  signOut as fbSignOut, updateProfile, sendPasswordResetEmail
} from 'firebase/auth';
import { getFirestore, doc, getDoc, setDoc, updateDoc, collection, addDoc, getDocs, deleteDoc, onSnapshot, query, where } from 'firebase/firestore';
import { getDatabase, ref, onValue, set, update as rtdbUpdate, serverTimestamp } from 'firebase/database';

// ---------------------------------------------------------------------------
// Firebase client layer for the Creator Studio (project: aera-s-store).
// Auth = identity, Firestore = studio profile + product catalog,
// Realtime Database = live presence + studio stats.
//
// The WEB client identifiers below are the project's PUBLIC values (they ship
// inside every Firebase web app bundle — they are not secrets). Env vars
// override them; the literals keep the studio working on builds without envs.
// Server-side protection lives in the API (ID-token verification) and the
// deployed security rules (firebase/firestore.rules, firebase/database.rules.json).
// ---------------------------------------------------------------------------
export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyAAhQj4TS0TZ9RUelGJrq1YoTC-NBN9h_A',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'aera-s-store.firebaseapp.com',
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL || 'https://aera-s-store-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'aera-s-store',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'aera-s-store.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '642652272689',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:642652272689:web:915f59fae3f0583248fd10',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-Z6C6MKESYS'
};

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
export const fbApp = app;
export const fbAuth = getAuth(app);
export const fbDb = getFirestore(app);
export const fbRtdb = getDatabase(app);

// ---- Auth helpers ----------------------------------------------------------
export function watchFbUser(cb) { return onAuthStateChanged(fbAuth, cb); }
export const fbUser = () => fbAuth.currentUser;

export async function fbSignIn(email, password) {
  return fbAuthWithFallback(
    () => signInWithEmailAndPassword(fbAuth, email.trim(), password),
    { email: email.trim(), password, returnSecureToken: true },
    'signInWithPassword',
    () => signInWithEmailAndPassword(fbAuth, email.trim(), password)
  );
}
export async function fbSignUp(email, password, name) {
  const displayName = (name || '').trim();
  const user = await fbAuthWithFallback(
    async () => {
      const cred = await createUserWithEmailAndPassword(fbAuth, email.trim(), password);
      if (displayName) await updateProfile(cred.user, { displayName });
      return cred;
    },
    { email: email.trim(), password, returnSecureToken: true },
    'signUp',
    () => signInWithEmailAndPassword(fbAuth, email.trim(), password),
    displayName ? { displayName } : null
  );
  return user;
}

// ---------------------------------------------------------------------------
// Auth resilience: the Firebase JS SDK occasionally wraps perfectly valid
// server responses (or transient parse/handshake failures) as
// "auth/internal-error", which hides the real cause and blocks the user. When
// the SDK path fails with an opaque error, the request is retried DIRECTLY
// against the Identity Toolkit REST endpoint (the same endpoint the SDK uses).
// The REST layer returns the server's raw message, so the user either signs in
// successfully or sees the exact reason (e.g. API key / API disabled).
// ---------------------------------------------------------------------------
const IDP_BASE = 'https://identitytoolkit.googleapis.com/v1/accounts:';

async function fbAuthRest(action, body) {
  let res;
  try {
    res = await fetch(`${IDP_BASE}${action}?key=${firebaseConfig.apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
  } catch {
    // fetch itself threw — the request never reached Identity Toolkit
    // (extension, VPN, captive portal or firewall on this device/network).
    const err = new Error('NETWORK_BLOCKED');
    err.restRaw = 'NETWORK_BLOCKED';
    throw err;
  }
  const text = await res.text().catch(() => '');
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* non-JSON body */ }
  if (data && data.error && data.error.message) {
    const err = new Error(data.error.message);
    err.restRaw = data.error.message;
    throw err;
  }
  if (!res.ok) {
    const raw = `HTTP ${res.status}`;
    const err = new Error(raw);
    err.restRaw = raw;
    throw err;
  }
  if (!data || !data.idToken) {
    // 200 OK but not an Identity Toolkit payload — something between the
    // browser and Firebase rewrote the response. Fail honestly instead of
    // "signing in" a phantom user with an undefined uid.
    const err = new Error('RESPONSE_NOT_JSON');
    err.restRaw = 'RESPONSE_NOT_JSON';
    throw err;
  }
  return data;
}

// Opaque SDK codes that justify a REST retry (endpoint verified working).
// Precise, well-mapped errors (auth/invalid-credential, auth/wrong-password,
// auth/user-not-found, ...) are deliberately NOT retried: the server already
// gave a definitive answer, and a second round-trip only delays the honest
// message the SDK already produced.
const OPAQUE_SDK_ERRORS = new Set([
  'auth/internal-error', 'auth/network-request-failed',
  'auth/api-key-not-valid', 'auth/requests-from-referer-are-blocked'
]);

// REST fallback session cache — the REST idToken is a real Firebase ID token,
// so it can bridge the marketplace session even when the SDK session is broken.
const REST_TOKEN_KEY = 'aera_fb_rest_token';
function restTokenSave(idToken) {
  if (!idToken) return;
  let exp = 0;
  try { exp = JSON.parse(atob(idToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000; } catch { exp = Date.now() + 3000000; }
  localStorage.setItem(REST_TOKEN_KEY, JSON.stringify({ idToken, exp }));
}
function restTokenRead() {
  try {
    const saved = JSON.parse(localStorage.getItem(REST_TOKEN_KEY) || 'null');
    return saved && saved.exp > Date.now() ? saved.idToken : null;
  } catch { return null; }
}
function restTokenClear() { localStorage.removeItem(REST_TOKEN_KEY); }

async function fbAuthWithFallback(sdkCall, restBody, restAction, reSignIn, profilePatch) {
  try {
    return await sdkCall();
  } catch (sdkErr) {
    if (!OPAQUE_SDK_ERRORS.has(sdkErr && sdkErr.code)) throw sdkErr;
    try {
      const d = await fbAuthRest(restAction, restBody);
      restTokenSave(d.idToken);
      // Establish the marketplace session directly with the REST idToken.
      fetch('/api/auth/firebase', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: d.idToken, name: profilePatch ? profilePatch.displayName : undefined })
      }).catch(() => {});
      if (profilePatch) {
        fbAuthRest('update', { idToken: d.idToken, displayName: profilePatch.displayName, returnSecureToken: true }).catch(() => {});
      }
      // Try to recover a real SDK session (presence, onAuthStateChanged, tokens).
      if (reSignIn) { try { await reSignIn(); } catch { /* REST token keeps the bridge alive */ } }
      return { user: { uid: d.localId, email: d.email, displayName: d.displayName || null }, _rest: true };
    } catch (restErr) {
      restTokenClear();
      // Surface the REAL server reason instead of the opaque SDK wrapper.
      const raw = restErr && restErr.restRaw;
      const friendly = authError(raw ? { message: raw } : { code: sdkErr && sdkErr.code });
      const e = new Error(raw ? `${friendly} (server: ${raw})` : friendly);
      e.restRaw = raw;
      throw e;
    }
  }
}

// Live auth diagnostics for the studio sign-in screen: probes the Identity
// Toolkit endpoint exactly like the SDK does and reports the server's answer,
// so config problems are visible immediately (API key, disabled API, domain).
export async function fbAuthDiagnose() {
  const checks = [];
  const push = (name, ok, detail) => checks.push({ name, ok, detail });
  push('Firebase config loaded', Boolean(firebaseConfig.apiKey && firebaseConfig.projectId), `project: ${firebaseConfig.projectId || 'missing'}`);
  try {
    await fbAuthRest('signInWithPassword', { email: 'diagnostic-probe@aeramarket.app', password: 'invalid-diagnostic-probe', returnSecureToken: true });
    push('Identity Toolkit reachable', true, 'endpoint responded');
  } catch (e) {
    const known = ['INVALID_LOGIN_CREDENTIALS', 'EMAIL_NOT_FOUND', 'INVALID_PASSWORD', 'INVALID_EMAIL'];
    const ok = known.some(k => (e.restRaw || '').startsWith(k));
    push('Identity Toolkit reachable', ok, e.restRaw || String(e.message || e));
  }
  return {
    ok: checks.every(c => c.ok),
    checks,
    hint: checks.every(c => c.ok)
      ? 'Auth backend is healthy — the account itself does not exist yet or the password differs. Sign up first.'
      : 'Fix the failing check above. For API key problems: Google Cloud console → APIs & Services → Credentials → the Browser key → set Application restrictions to None (or add this exact domain), and confirm the Identity Toolkit API is enabled.'
  };
}
export async function fbGoogle() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(fbAuth, provider);
  return cred.user;
}
export async function fbReset(email) { await sendPasswordResetEmail(fbAuth, email.trim()); }
export async function fbLogout() { await fbSignOut(fbAuth); }
export async function fbToken(force = false) {
  const u = fbAuth.currentUser;
  if (u) {
    try {
      const t = await u.getIdToken(force);
      if (t) { restTokenSave(t); return t; }
    } catch { /* fall through to the REST-fallback token */ }
  }
  return restTokenRead(); // cached REST-fallback token (a real ID token, valid ~1h)
}

// Firestore SDK / RTDB re-exports used by the studio data layer
export {
  doc, getDoc, setDoc, updateDoc, collection, addDoc,
  getDocs, deleteDoc, onSnapshot, query, where, ref, onValue, set, rtdbUpdate, serverTimestamp
};

// Human-readable messages for the common Firebase auth failures.
const AUTH_ERRORS = {
  'auth/email-already-in-use': 'An account with this email already exists — sign in instead.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/weak-password': 'Password should be at least 6 characters.',
  'auth/invalid-credential': 'Invalid email or password.',
  'auth/wrong-password': 'Invalid email or password.',
  'auth/user-not-found': 'No account found with that email.',
  'auth/too-many-requests': 'Too many attempts — try again in a minute.',
  'auth/operation-not-allowed': 'Email/password sign-in is disabled for this Firebase project (enable it in Console → Authentication → Sign-in method).',
  'auth/unauthorized-domain': 'This domain is not authorized — add it under Authentication → Settings → Authorized domains.',
  'auth/popup-closed-by-user': 'Google sign-in was cancelled.',
  'auth/popup-blocked': 'The browser blocked the Google popup — allow popups and try again.',
  'auth/network-request-failed': 'Network error — check your connection and try again.',
  'auth/internal-error': 'Sign-in hit an unexpected response from Firebase — retrying through the direct endpoint; if this persists, press “Run auth diagnostics”.'
};
// Raw Identity Toolkit server messages (surfaced by the REST fallback).
const SERVER_ERRORS = {
  EMAIL_EXISTS: 'An account with this email already exists — sign in instead.',
  EMAIL_NOT_FOUND: 'No account found with that email.',
  INVALID_PASSWORD: 'Invalid email or password.',
  INVALID_LOGIN_CREDENTIALS: 'Invalid email or password.',
  INVALID_IDP_RESPONSE: 'Invalid email or password.',
  INVALID_EMAIL: 'Enter a valid email address.',
  MISSING_EMAIL: 'Enter your email address.',
  MISSING_PASSWORD: 'Enter your password.',
  WEAK_PASSWORD: 'Password should be at least 6 characters.',
  OPERATION_NOT_ALLOWED: 'Email/password sign-in is disabled for this Firebase project (enable it in Console → Authentication → Sign-in method).',
  PASSWORD_LOGIN_DISABLED: 'Email/password sign-in is disabled for this Firebase project.',
  TOO_MANY_ATTEMPTS_TRY_LATER: 'Too many attempts — try again in a minute.',
  USER_DISABLED: 'This account has been disabled.',
  'API key not valid': 'The Firebase API key was rejected — check the key restrictions in the Google Cloud console.',
  PERMISSION_DENIED: 'The API key was rejected for this request — in Google Cloud console → APIs & Services → Credentials, set the Browser key Application restrictions to None (or allow this domain), and make sure the Identity Toolkit API is enabled.',
  NETWORK_BLOCKED: 'Could not reach Firebase from this browser — an extension, VPN, proxy or network policy is blocking identitytoolkit.googleapis.com. Disable blockers/VPN (or try another network) and retry.',
  RESPONSE_NOT_JSON: 'Firebase answered, but the response was not valid JSON — something between this browser and Firebase rewrote it (extension, VPN or captive portal). Disable blockers/VPN and retry.'
};
export function authError(e) {
  const code = e && e.code;
  const msg = (e && e.message) || '';
  // The REST fallback's raw Identity Toolkit message is the most precise
  // reason available — it wins over the SDK's opaque code, so a wrong
  // password never masquerades as an "unexpected response".
  for (const [k, v] of Object.entries(SERVER_ERRORS)) {
    if (msg.startsWith(k) || msg.includes(`(server: ${k}`)) return v;
  }
  if (/API key not valid|API key expired/i.test(msg)) return SERVER_ERRORS['API key not valid'];
  if (/PERMISSION_DENIED/i.test(msg)) return SERVER_ERRORS.PERMISSION_DENIED;
  if (AUTH_ERRORS[code]) return AUTH_ERRORS[code];
  return msg || 'Something went wrong. Please try again.';
}
