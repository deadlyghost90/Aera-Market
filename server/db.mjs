import './env.mjs'; // must be first: .env values are read below at evaluation time
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

// ---------------------------------------------------------------------------
// App database with pluggable persistence, selected by environment:
//
//   file (default) — server/data/db.json. Sandbox and local development.
//   rtdb           — Firebase Realtime Database (node /aeraMarket). Active when
//                    FIREBASE_DATABASE_URL is set together with ONE of:
//                      FIREBASE_SERVICE_ACCOUNT   — service-account JSON (raw or base64)
//                      FIREBASE_BACKEND_EMAIL + FIREBASE_BACKEND_PASSWORD + FIREBASE_API_KEY
//                      FIREBASE_DB_SECRET         — legacy database secret
//                    Required on serverless hosting (Vercel), where the
//                    filesystem is ephemeral per instance.
//
// On serverless (VERCEL=1) file mode keeps its working copy in /tmp because
// the deployment bundle is read-only; the seeded catalog lives in code
// (scripts/seed-core.mjs) so every fresh boot — local, container or
// serverless — self-seeds the same real records.
//
// The in-memory shape and the list/get/insert/update/remove interface mirror
// Firestore-style collections, so this can be swapped for a Firestore adapter
// later without touching route code.
// ---------------------------------------------------------------------------
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SERVERLESS = Boolean(process.env.VERCEL);
const BUNDLE_FILES = path.join(__dirname, 'files');                    // bundled product files (read-only)
const DATA_DIR = SERVERLESS ? '/tmp/aera-data' : path.join(__dirname, 'data');
const FILES_DIR = BUNDLE_FILES;                                        // seeded downloads ship with the bundle
const UPLOADS_DIR = SERVERLESS ? '/tmp/aera-uploads' : BUNDLE_FILES;   // creator uploads (ephemeral on serverless)
const DB_PATH = path.join(DATA_DIR, 'db.json');

const b64url = s => Buffer.from(String(s), 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const empty = () => ({
  meta: { seededAt: null, counters: {} },
  users: [],           // {id,email,passwordHash,name,role,username,createdAt}
  sessions: {},        // token -> {userId, createdAt}
  stores: [],          // {id,ownerId,username,displayName,bio,status,payoutEmail,payoutMethod,createdAt}
  categories: [],      // {id,name,slug,icon}
  products: [],        // {id,slug,title,description,categorySlug,price,compareAtPrice,images,fileKey,fileName,sellerId,storeId,status,featured,downloads,createdAt}
  orders: [],          // {id,userId,email,items,subtotal,total,status,paymentRef,providerStatus,createdAt}
  transactions: [],    // {id,orderId,type,amount,status,createdAt}
  payouts: [],         // {id,storeId,amount,status,createdAt}
  reviews: [],         // {id,productId,userId,orderId,rating,body,createdAt} - only real verified purchases
  newsletter: [],      // {id,email,createdAt}
  files: {},           // fileKey -> stored file name (asset served from server/files or uploads)
  public: null         // realtime public mirror (see publicMirror below) — readable by every client
});

// ---------------------------------------------------------------------------
// Realtime public mirror.
// Every save refreshes `db.public` with the publishable subset of the ledger
// (published products, live stores, categories, the latest real reviews and
// honest platform stats). It is written INTO the persisted state (file mode)
// and INTO the RTDB namespace at /aeraMarket/public (rules grant world READ on
// exactly that subtree), so every browser can subscribe with onValue and get
// push updates the moment any write happens — real products, real users, real
// time. Save listeners let the API layer stream the same snapshot over SSE.
// ---------------------------------------------------------------------------
const saveListeners = new Set();
export const onSave = cb => { saveListeners.add(cb); return () => saveListeners.delete(cb); };

function publicReviewStats(productId, reviews) {
  const rs = reviews.filter(r => r.productId === productId);
  if (!rs.length) return null;
  return { count: rs.length, avg: Math.round((rs.reduce((s, r) => s + r.rating, 0) / rs.length) * 10) / 10 };
}

function publicMirror(d) {
  const reviews = [...d.reviews]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 12)
    .map(r => ({ id: r.id, productId: r.productId, rating: r.rating, body: r.body, createdAt: r.createdAt }));
  const userById = Object.fromEntries(d.users.map(u => [u.id, u]));
  const products = d.products.filter(p => p.status === 'published').map(p => ({
    id: p.id, slug: p.slug, title: p.title, description: p.description, categorySlug: p.categorySlug,
    price: p.price, compareAtPrice: p.compareAtPrice, images: p.images, sellerName: p.sellerName,
    storeUsername: p.storeUsername, downloads: p.downloads || 0, createdAt: p.createdAt,
    featured: !!p.featured, reviewStats: publicReviewStats(p.id, d.reviews)
  }));
  return {
    ts: Date.now(),
    categories: d.categories.map(c => ({ id: c.id, name: c.name, slug: c.slug, icon: c.icon })),
    products,
    stores: d.stores.filter(s => s.status === 'live').map(s => ({
      id: s.id, username: s.username, displayName: s.displayName, bio: s.bio,
      productCount: products.filter(p => p.storeUsername === s.username).length
    })),
    reviews: reviews.map(r => ({ ...r, authorName: (userById[r.userId] || {}).name || 'Verified buyer' })),
    stats: {
      products: products.length,
      stores: d.stores.filter(s => s.status === 'live').length,
      categories: d.categories.length,
      downloads: d.products.reduce((s, p) => s + (p.downloads || 0), 0)
    }
  };
}

// ----- Firebase RTDB adapter ----------------------------------------------
const RTDB_URL = (process.env.FIREBASE_DATABASE_URL || process.env.VITE_FIREBASE_DATABASE_URL || '').replace(/\/+$/, '');
const hasServiceAccount = Boolean(process.env.FIREBASE_SERVICE_ACCOUNT);
const hasBackendUser = Boolean(process.env.FIREBASE_BACKEND_EMAIL && process.env.FIREBASE_BACKEND_PASSWORD && process.env.FIREBASE_API_KEY);
const hasDbSecret = Boolean(process.env.FIREBASE_DB_SECRET);
const rtdbReady = Boolean(RTDB_URL) && (hasServiceAccount || hasBackendUser || hasDbSecret);

let rtdbAuth = { kind: null, value: null, expiresAt: 0 };

async function resolveRtdbAuth(force = false) {
  if (!force && rtdbAuth.kind && Date.now() < rtdbAuth.expiresAt) return rtdbAuth;
  if (hasDbSecret) {
    rtdbAuth = { kind: 'secret', value: process.env.FIREBASE_DB_SECRET, expiresAt: Infinity };
  } else if (hasServiceAccount) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
    const sa = JSON.parse(raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8'));
    const now = Math.floor(Date.now() / 1000);
    const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const claims = b64url(JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now, exp: now + 3600
    }));
    const assertion = `${header}.${claims}.${crypto
      .createSign('RSA-SHA256').update(`${header}.${claims}`).sign(sa.private_key)
      .toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion })
    });
    if (!res.ok) throw new Error(`service-account token exchange failed (${res.status})`);
    const tok = await res.json();
    if (!tok.access_token) throw new Error('service-account token exchange returned no access_token');
    rtdbAuth = { kind: 'oauth', value: tok.access_token, expiresAt: Date.now() + ((tok.expires_in || 3600) - 120) * 1000 };
  } else {
    // Dedicated Firebase Auth backend user; its ID token authorizes RTDB
    // writes through the deployed rules (auth.token.email === backend email).
    const res = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + process.env.FIREBASE_API_KEY, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: process.env.FIREBASE_BACKEND_EMAIL, password: process.env.FIREBASE_BACKEND_PASSWORD, returnSecureToken: true })
    });
    if (!res.ok) throw new Error(`backend Firebase sign-in failed (${res.status}) — check FIREBASE_BACKEND_EMAIL / FIREBASE_BACKEND_PASSWORD / FIREBASE_API_KEY`);
    const tok = await res.json();
    if (!tok.idToken) throw new Error('backend Firebase sign-in returned no idToken');
    rtdbAuth = { kind: 'idtoken', value: tok.idToken, expiresAt: Date.now() + (Number(tok.expiresIn || 3600) - 300) * 1000 };
  }
  return rtdbAuth;
}

function rtdbFetch(suffix, init = {}, allowRetry = true) {
  return resolveRtdbAuth().then(auth => {
    let url = `${RTDB_URL}${suffix}`;
    if (auth.kind === 'oauth') url += (url.includes('?') ? '&' : '?') + 'access_token=' + encodeURIComponent(auth.value);
    else url += (url.includes('?') ? '&' : '?') + 'auth=' + encodeURIComponent(auth.value); // legacy secret AND Firebase ID tokens both use ?auth= on RTDB REST
    return fetch(url, { ...init }).then(res => {
      if (res.status === 401 && allowRetry) {
        return resolveRtdbAuth(true).then(() => rtdbFetch(suffix, init, false));
      }
      return res;
    });
  });
}

// RTDB object keys may not contain . $ # [ ] / — file keys (e.g. "abc123-name.zip")
// do, so keys are encoded on write and decoded on load. Values are untouched.
// '~' never appears in our keys (ids are hex / slugs), so '~<hex>~' is unambiguous.
const RTDB_BAD_KEYS = /[.$#[\]/]/g;
const encRtdbKey = k => String(k).replace(RTDB_BAD_KEYS, c => '~' + c.codePointAt(0).toString(16) + '~');
const decRtdbKey = k => String(k).replace(/~([0-9a-f]+)~/g, (_, h) => String.fromCodePoint(parseInt(h, 16)));
function encRtdb(v) {
  if (Array.isArray(v)) return v.map(encRtdb);
  if (v && typeof v === 'object') {
    const out = {};
    for (const [k, val] of Object.entries(v)) out[encRtdbKey(k)] = encRtdb(val);
    return out;
  }
  return v;
}
function decRtdb(v) {
  if (Array.isArray(v)) return v.map(decRtdb);
  if (v && typeof v === 'object') {
    const out = {};
    for (const [k, val] of Object.entries(v)) out[decRtdbKey(k)] = decRtdb(val);
    return out;
  }
  return v;
}

async function rtdbLoad() {
  const res = await rtdbFetch('/aeraMarket.json');
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`RTDB read failed (${res.status})`);
  const body = await res.json();
  return body && typeof body === 'object' ? decRtdb(body) : null;
}

async function rtdbSave(data) {
  const res = await rtdbFetch('/aeraMarket.json', {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(encRtdb(data))
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`RTDB write failed (${res.status})${detail ? ': ' + detail.slice(0, 180) : ''} — deploy firebase/database.rules.json and check the backend credentials`);
  }
}

// ----- Boot ----------------------------------------------------------------
for (const d of [DATA_DIR, UPLOADS_DIR]) fs.mkdirSync(d, { recursive: true });

export let storageMode = 'file';
export let bootNote = null;

let db = null;
if (rtdbReady) {
  try {
    const remote = await rtdbLoad();
    storageMode = 'rtdb';
    if (remote) {
      db = Object.assign(empty(), remote);
      const KNOWN = Object.keys(empty());
      let stripped = false;
      for (const k of Object.keys(db)) if (!KNOWN.includes(k)) { delete db[k]; stripped = true; }
      if (stripped) await rtdbSave(db); // flush removed junk (e.g. old probe keys) so the namespace stays clean
    } else {
      db = empty();
      const { seedDb } = await import('../scripts/seed-core.mjs');
      seedDb(db);
      await rtdbSave(db);
      bootNote = 'RTDB namespace /aeraMarket was empty — seeded the real catalog.';
      console.log(bootNote);
    }
  } catch (e) {
    bootNote = `RTDB mode unavailable (${e.message}) — using file storage for this instance.`;
    console.error(bootNote);
    db = null;
  }
}

if (!db) {
  try {
    db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
  } catch {
    db = empty();
  }
}
if (!db.meta) db = Object.assign(empty(), db);

// Self-seeding: every fresh database (new checkout, wiped server/data,
// empty or unseeded RTDB namespace) boots with the category taxonomy only —
// no demo products, no demo stores, no fake metrics.
if (!db.meta.seededAt) {
  const { seedDb } = await import('../scripts/seed-core.mjs');
  seedDb(db);
  if (storageMode === 'rtdb') await rtdbSave(db); // replace the whole namespace so every instance serves the same catalog
} else if ((db.meta.seedVersion || 0) < 3) {
  // Catalog upgrade (seed v3 — "no fake content" release): refresh the
  // category taxonomy, wipe the retired v2 demo catalog (12 sample products,
  // 2 sample stores, their bundled files) and PRESERVE all real activity
  // (users, sessions, real stores, real listings, orders, transactions,
  // payouts, reviews, newsletter).
  const { seedDb, SEED_VERSION, SEED_STORE_IDS, SEED_PRODUCT_IDS, SEED_FILE_KEYS } = await import('../scripts/seed-core.mjs');
  const fresh = seedDb(empty());
  const retired = p => SEED_PRODUCT_IDS.includes(p.id) || (p.fileKey && SEED_FILE_KEYS.includes(p.fileKey));
  db.categories = fresh.categories;
  db.products = (db.products || []).filter(p => !retired(p));
  db.stores = (db.stores || []).filter(s => !SEED_STORE_IDS.includes(s.id));
  db.files = Object.fromEntries(Object.entries(db.files || {}).filter(([k]) => !SEED_FILE_KEYS.includes(k)));
  db.meta.seedVersion = SEED_VERSION;
  console.log(`Catalog upgraded to seed v${SEED_VERSION}: demo catalog wiped — ${db.products.length} real listing(s) and ${db.stores.length} real store(s) kept.`);
  if (storageMode === 'rtdb') await rtdbSave(db);
}

// ----- Persistence ----------------------------------------------------------
// File mode: synchronous write, exactly like before.
// RTDB mode: saves are serialized through a promise chain so writes land in
// order (last write wins per instance; instances are eventually consistent).
let saveChain = Promise.resolve();
const save = () => {
  db.public = publicMirror(db);            // keep the realtime mirror fresh on every write
  const snapshot = db.public;
  saveListeners.forEach(cb => { try { cb(snapshot); } catch {} });
  if (storageMode === 'rtdb') {
    saveChain = saveChain
      .then(() => rtdbSave(db))
      .catch(e => console.error('RTDB save failed:', e.message));
    return;
  }
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
};

if (storageMode === 'file') save(); // initial flush of the (possibly just-seeded) database

export const store = {
  data: db,
  save,
  nextId(col) {
    db.meta.counters[col] = (db.meta.counters[col] || 1000) + 1;
    return `${col.slice(0, 3)}_${db.meta.counters[col]}`;
  },
  list(col, filter = () => true) { return db[col].filter(filter); },
  get(col, id) { return db[col].find(x => x.id === id) || null; },
  findOne(col, filter) { return db[col].find(filter) || null; },
  insert(col, doc) {
    db[col].push(doc);
    save();
    return doc;
  },
  update(col, id, patch) {
    const doc = db[col].find(x => x.id === id);
    if (!doc) return null;
    Object.assign(doc, patch);
    save();
    return doc;
  },
  remove(col, id) {
    const i = db[col].findIndex(x => x.id === id);
    if (i < 0) return false;
    db[col].splice(i, 1);
    save();
    return true;
  }
};

export const filesDir = FILES_DIR;
export const uploadsDir = UPLOADS_DIR;
export const serverless = SERVERLESS;
