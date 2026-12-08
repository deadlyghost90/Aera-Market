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
  const cred = await signInWithEmailAndPassword(fbAuth, email.trim(), password);
  return cred.user;
}
export async function fbSignUp(email, password, name) {
  const cred = await createUserWithEmailAndPassword(fbAuth, email.trim(), password);
  if (name && name.trim()) await updateProfile(cred.user, { displayName: name.trim() });
  return cred.user;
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
  if (!u) return null;
  try { return await u.getIdToken(force); } catch { return null; }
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
  'auth/network-request-failed': 'Network error — check your connection and try again.'
};
export const authError = e => AUTH_ERRORS[e && e.code] || (e && e.message) || 'Something went wrong. Please try again.';
