import './env.mjs';
import crypto from 'crypto';

// ---------------------------------------------------------------------------
// Firebase ID-token verification (server-side, no private key needed).
// Verifies RS256 signature against Google's public JWK set plus iss/aud/exp.
// Used by /api/auth/firebase (marketplace session bridge) and the studio
// routes (upload tickets, publish). Project id comes from FIREBASE_PROJECT_ID.
// ---------------------------------------------------------------------------
const FB_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || '';

let fbJwks = null, fbJwksAt = 0;
async function firebasePublicKeys() {
  if (fbJwks && Date.now() - fbJwksAt < 3600e3) return fbJwks;
  const r = await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');
  fbJwks = await r.json();
  fbJwksAt = Date.now();
  return fbJwks;
}

const b64u = s => Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64');

export async function verifyFirebaseIdToken(idToken) {
  if (!FB_PROJECT_ID) throw new Error('Firebase project id is not configured.');
  const parts = String(idToken || '').split('.');
  if (parts.length !== 3) throw new Error('Malformed ID token.');
  const [h, p, sig] = parts;
  const header = JSON.parse(b64u(h).toString('utf8'));
  const claims = JSON.parse(b64u(p).toString('utf8'));
  if (header.alg !== 'RS256') throw new Error('Unsupported token algorithm.');
  if (claims.aud !== FB_PROJECT_ID) throw new Error('Token was issued for a different Firebase project.');
  if (claims.iss !== 'https://securetoken.google.com/' + FB_PROJECT_ID) throw new Error('Invalid token issuer.');
  if (!claims.exp || claims.exp * 1000 < Date.now()) throw new Error('Token expired.');
  const { keys } = await firebasePublicKeys();
  const jwk = keys.find(k => k.kid === header.kid);
  if (!jwk) throw new Error('Unknown token key id.');
  const key = crypto.createPublicKey({ key: jwk, format: 'jwk' });
  if (!crypto.verify('RSA-SHA256', Buffer.from(h + '.' + p), key, b64u(sig))) throw new Error('Invalid token signature.');
  return claims;
}

export const firebaseProjectId = FB_PROJECT_ID;
