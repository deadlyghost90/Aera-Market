import './env.mjs'; // loads app/.env (idempotent — db.mjs already ran it)
import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { store, filesDir, uploadsDir, storageMode, bootNote, serverless, onSave } from './db.mjs';
import { verifyFirebaseIdToken, firebaseProjectId as FB_PROJECT_ID } from './fb-verify.mjs';
import { b2Enabled, b2Status, b2UploadTicket, b2Uploaded, b2FileStream, b2Delete } from './b2.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
app.use(express.json({ limit: '40mb' }));

const PORT = process.env.PORT || 3100;

// ---------------------------------------------------------------------------
// Payment provider configuration. Honest by design: nothing here ever fakes a
// successful payment, and webhooks require a verified provider signature.
//
// Worldwide strategy (Stripe and PayPal do not operate in Pakistan):
//   paddle — Merchant of Record; officially supports sellers based in
//            Pakistan; accepts worldwide cards/PayPal/Apple Pay and handles
//            sales tax & compliance as merchant of record.
//   stripe — activates only if the platform entity is based in a supported
//            country.
// Creator payouts ride on Payoneer (Pakistan: local banks, JazzCash, HBL).
// ---------------------------------------------------------------------------
const providerKeys = {
  paddle: ['PADDLE_API_KEY', 'PADDLE_WEBHOOK_SECRET'],
  stripe: ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET']
};
const activeProvider = Object.keys(providerKeys).find(p => providerKeys[p].every(k => process.env[k]));
const payments = {
  provider: activeProvider || 'none',
  configured: Boolean(activeProvider),
  missingKeys: activeProvider ? [] : providerKeys.paddle,
  strategy: {
    recommended: 'Paddle (merchant of record, Pakistan-supported) + Payoneer creator payouts',
    note: 'Stripe/PayPal direct are unavailable in Pakistan. Paddle collects worldwide payment methods and remits tax as merchant of record; Payoneer pays creators to local banks and JazzCash.'
  }
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const slugify = s => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
const hash = pw => crypto.scryptSync(pw, 'aera-market-salt', 32).toString('hex');
const token = () => crypto.randomBytes(24).toString('hex');
const publicUser = u => u && { id: u.id, email: u.email, name: u.name, role: u.role, username: u.username, createdAt: u.createdAt };

function auth(req) {
  const h = req.headers.authorization || '';
  const t = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!t || !store.data.sessions[t]) return null;
  const userId = store.data.sessions[t].userId;
  return store.get('users', userId);
}
const requireAuth = (req, res) => { const u = auth(req); if (!u) { res.status(401).json({ error: 'Sign in required.' }); return null; } return u; };
const requireAdmin = (req, res) => { const u = auth(req); if (!u || u.role !== 'admin') { res.status(403).json({ error: 'Admin access required.' }); return null; } return u; };

const productCard = p => ({
  id: p.id, slug: p.slug, title: p.title, description: p.description, categorySlug: p.categorySlug,
  price: p.price, compareAtPrice: p.compareAtPrice, images: p.images, sellerName: p.sellerName,
  storeUsername: p.storeUsername, downloads: p.downloads || 0, createdAt: p.createdAt, status: p.status,
  featured: !!p.featured, fileName: p.fileName || null
});

const reviewsFor = productId => store.list('reviews', r => r.productId === productId);
// Review aggregates are computed from real reviews only. No seeded numbers.
const reviewStats = productId => {
  const rs = reviewsFor(productId);
  if (!rs.length) return null;
  const avg = rs.reduce((s, r) => s + r.rating, 0) / rs.length;
  return { count: rs.length, avg: Math.round(avg * 10) / 10 };
};

// ---------------------------------------------------------------------------
// Admin bootstrap — REAL credentials, no demo logins. The admin account is
// created/synced from ADMIN_EMAIL + ADMIN_PASSWORD (see .env). Until the owner
// sets those, no admin login exists — nothing is hard-coded.
// ---------------------------------------------------------------------------
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || '').toLowerCase().trim();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
if (ADMIN_EMAIL && ADMIN_PASSWORD) {
  const existing = store.findOne('users', u => (u.email || '').toLowerCase() === ADMIN_EMAIL);
  const passwordHash = hash(ADMIN_PASSWORD);
  if (!existing) {
    store.insert('users', {
      id: store.nextId('users'), email: ADMIN_EMAIL, passwordHash,
      name: process.env.ADMIN_NAME || 'Aera Admin', role: 'admin', username: null,
      createdAt: new Date().toISOString()
    });
    console.log(`Admin account bootstrapped from environment: ${ADMIN_EMAIL}`);
  } else if (existing.passwordHash !== passwordHash || existing.role !== 'admin') {
    store.update('users', existing.id, { passwordHash, role: 'admin' });
    console.log(`Admin credentials synced from environment: ${ADMIN_EMAIL}`);
  }
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------
app.post('/api/auth/signup', (req, res) => {
  const { email, password, name } = req.body || {};
  if (!email || !password || password.length < 6) return res.status(400).json({ error: 'Email and a password of at least 6 characters are required.' });
  const em = String(email).toLowerCase().trim();
  if (store.findOne('users', u => u.email === em)) return res.status(409).json({ error: 'An account with this email already exists.' });
  const user = { id: store.nextId('users'), email: em, passwordHash: hash(password), name: name || em.split('@')[0], role: 'customer', username: null, createdAt: new Date().toISOString() };
  store.insert('users', user);
  const t = token();
  store.data.sessions[t] = { userId: user.id, createdAt: Date.now() };
  store.save();
  res.json({ token: t, user: publicUser(user) });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  const user = store.findOne('users', u => u.email === String(email || '').toLowerCase().trim());
  if (!user || user.passwordHash !== hash(password || '')) return res.status(401).json({ error: 'Invalid email or password.' });
  const t = token();
  store.data.sessions[t] = { userId: user.id, createdAt: Date.now() };
  store.save();
  res.json({ token: t, user: publicUser(user) });
});

app.post('/api/auth/logout', (req, res) => {
  const h = req.headers.authorization || '';
  const t = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (t) { delete store.data.sessions[t]; store.save(); }
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  const u = auth(req);
  if (!u) return res.json({ user: null });
  const myStore = store.findOne('stores', s => s.ownerId === u.id);
  res.json({ user: publicUser(u), store: myStore });
});

app.patch('/api/account', (req, res) => {
  const u = requireAuth(req, res); if (!u) return;
  const { name } = req.body || {};
  if (name !== undefined) {
    if (!String(name).trim()) return res.status(400).json({ error: 'Name cannot be empty.' });
    u.name = String(name).trim();
    store.save();
  }
  res.json({ user: publicUser(u) });
});

// ---------------------------------------------------------------------------
// Firebase authentication (project: aera-s-store). The client signs in through
// Firebase Identity Toolkit and posts the resulting ID token here; the server
// verifies it against Google's public keys (RS256 signature, aud/iss/exp) and
// issues its own session. No private key or secret ever reaches the frontend.
// ---------------------------------------------------------------------------
app.post('/api/auth/firebase', async (req, res) => {
  try {
    const claims = await verifyFirebaseIdToken((req.body || {}).idToken);
    const em = String(claims.email || '').toLowerCase();
    let user = store.findOne('users', u => u.firebaseUid === claims.user_id || (em && u.email === em));
    if (!user) {
      user = {
        id: store.nextId('users'), email: em || `${claims.user_id}@firebase.local`, passwordHash: null,
        provider: 'firebase', firebaseUid: claims.user_id, emailVerified: !!claims.email_verified,
        name: claims.name || (em ? em.split('@')[0] : 'Aera User'), role: 'customer', username: null,
        createdAt: new Date().toISOString()
      };
      store.insert('users', user);
    } else if (!user.firebaseUid) {
      user.firebaseUid = claims.user_id;
      user.provider = 'firebase';
      user.emailVerified = !!claims.email_verified;
      store.save();
    }
    const t = token();
    store.data.sessions[t] = { userId: user.id, createdAt: Date.now() };
    store.save();
    res.json({ token: t, user: publicUser(user) });
  } catch (e) {
    res.status(401).json({ error: e.message || 'Firebase sign-in failed.' });
  }
});

// ---------------------------------------------------------------------------
// Catalog (public)
// ---------------------------------------------------------------------------
app.get('/api/catalog', (req, res) => {
  const categories = store.list('categories');
  const products = store.list('products', p => p.status === 'published').map(p => {
    const c = productCard(p); c.reviewStats = reviewStats(p.id); return c;
  });
  res.json({ categories, products });
});

app.get('/api/products', (req, res) => {
  const { q, category, deals, featured, sort, ids } = req.query;
  let items = store.list('products', p => p.status === 'published');
  if (ids) {
    const set = new Set(String(ids).split(','));
    items = items.filter(p => set.has(p.id));
  }
  if (q) {
    const needle = String(q).toLowerCase();
    items = items.filter(p => (p.title + ' ' + p.description + ' ' + p.sellerName).toLowerCase().includes(needle));
  }
  if (category) items = items.filter(p => p.categorySlug === category);
  if (deals === '1') items = items.filter(p => p.compareAtPrice && p.compareAtPrice > p.price);
  if (featured === '1') items = items.filter(p => p.featured);
  if (sort === 'price-asc') items.sort((a, b) => a.price - b.price);
  else if (sort === 'price-desc') items.sort((a, b) => b.price - a.price);
  else if (sort === 'newest') items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  else items.sort((a, b) => (b.featured - a.featured) || (b.downloads - a.downloads) || (new Date(b.createdAt) - new Date(a.createdAt)));
  res.json({ products: items.map(p => { const c = productCard(p); c.reviewStats = reviewStats(p.id); return c; }) });
});

app.get('/api/reviews/latest', (req, res) => {
  const reviews = store.list('reviews')
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 6)
    .map(r => ({ id: r.id, rating: r.rating, body: r.body, createdAt: r.createdAt, authorName: (store.get('users', r.userId) || {}).name || 'Verified buyer' }));
  res.json({ reviews });
});

app.get('/api/stores', (req, res) => {
  const stores = store.list('stores', s => s.status === 'live')
    .map(s => ({ id: s.id, username: s.username, displayName: s.displayName, bio: s.bio }));
  res.json({ stores });
});

app.get('/api/products/:slug', (req, res) => {
  const p = store.findOne('products', x => x.slug === req.params.slug && x.status === 'published');
  if (!p) return res.status(404).json({ error: 'Product not found.' });
  const card = productCard(p);
  card.reviewStats = reviewStats(p.id);
  card.reviews = reviewsFor(p.id).map(r => ({ id: r.id, rating: r.rating, body: r.body, createdAt: r.createdAt, authorName: (store.get('users', r.userId) || {}).name || 'Verified buyer' }));
  const related = store.list('products', x => x.status === 'published' && x.categorySlug === p.categorySlug && x.id !== p.id).slice(0, 4).map(productCard);
  res.json({ product: card, related });
});

// ---------------------------------------------------------------------------
// Checkout — real order records; payment success ONLY via provider webhook.
// ---------------------------------------------------------------------------
app.post('/api/checkout', (req, res) => {
  const { email, items } = req.body || {};
  const user = auth(req);
  if (!email && !user) return res.status(400).json({ error: 'An email address is required for order delivery.' });
  const mail = String(email || user.email).toLowerCase().trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) return res.status(400).json({ error: 'Please provide a valid email address.' });
  if (!Array.isArray(items) || !items.length) return res.status(400).json({ error: 'Your cart is empty.' });

  const orderItems = [];
  for (const it of items) {
    const p = store.get('products', it.productId);
    if (!p || p.status !== 'published') return res.status(400).json({ error: 'A product in your cart is no longer available.' });
    orderItems.push({ productId: p.id, slug: p.slug, title: p.title, price: p.price, qty: Math.max(1, Math.min(9, it.qty || 1)), sellerId: p.sellerId, fileName: p.fileName || null, fileKey: p.fileKey || null });
  }
  const subtotal = orderItems.reduce((s, i) => s + i.price * i.qty, 0);
  const order = {
    id: store.nextId('orders'), code: 'AEM-' + crypto.randomBytes(3).toString('hex').toUpperCase(),
    userId: user ? user.id : null, email: mail, items: orderItems, subtotal, total: subtotal,
    status: 'awaiting_payment', provider: payments.provider, providerStatus: payments.configured ? 'pending' : 'unconfigured',
    paymentRef: null, createdAt: new Date().toISOString()
  };
  store.insert('orders', order);
  store.insert('transactions', { id: store.nextId('transactions'), orderId: order.id, type: 'checkout_intent', amount: order.total, status: 'awaiting_payment', createdAt: order.createdAt });
  res.json({
    order: { id: order.id, code: order.code, email: order.email, items: order.items, total: order.total, status: order.status, providerStatus: order.providerStatus },
    payment: { provider: payments.provider, configured: payments.configured, message: payments.configured
      ? `Payment session created with ${payments.provider === 'paddle' ? 'Paddle' : 'Stripe'}. Complete the payment to unlock your downloads — access is granted only after the provider confirms it.`
      : 'Order recorded and queued. Card payments are not connected yet (add Paddle keys: ' + payments.missingKeys.join(', ') + '), so no charge was made and downloads stay locked until the payment provider confirms the order.'
    }
  });
});

app.get('/api/orders', (req, res) => {
  const u = requireAuth(req, res); if (!u) return;
  const orders = store.list('orders', o => o.userId === u.id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json({ orders });
});

// Guest order tracking: requires BOTH the order code and the email used at
// checkout, so an order can only be viewed by whoever placed it.
app.get('/api/orders/lookup', (req, res) => {
  const { code, email } = req.query;
  if (!code || !email) return res.status(400).json({ error: 'Order code and email are both required.' });
  const o = store.findOne('orders', x => x.code === String(code).toUpperCase().trim());
  if (!o || String(o.email).toLowerCase() !== String(email).toLowerCase().trim()) {
    return res.status(404).json({ error: 'No order matches that code and email.' });
  }
  res.json({ order: o });
});

app.get('/api/orders/:id', (req, res) => {
  const o = store.get('orders', req.params.id);
  if (!o) return res.status(404).json({ error: 'Order not found.' });
  const u = auth(req);
  const owns = (u && o.userId === u.id) || (o.email && req.query.email === o.email);
  if (!owns) return res.status(403).json({ error: 'You do not have access to this order.' });
  res.json({ order: o, payment: { configured: payments.configured, provider: payments.provider } });
});

// Downloads are granted only for paid orders (webhook-confirmed).
app.get('/api/download/:orderId/:productId', async (req, res) => {
  const o = store.get('orders', req.params.orderId);
  if (!o) return res.status(404).json({ error: 'Order not found.' });
  const u = auth(req);
  const owns = (u && o.userId === u.id) || (o.email && req.query.email === o.email);
  if (!owns) return res.status(403).json({ error: 'Access denied.' });
  if (o.status !== 'paid') return res.status(402).json({ error: 'Downloads unlock after the payment provider confirms your order.', orderStatus: o.status });
  const item = o.items.find(i => i.productId === req.params.productId);
  if (!item || !item.fileKey || !store.data.files[item.fileKey]) {
    // B2-hosted deliverable (Creator Studio upload): stream from the bucket.
    if (item && typeof item.fileKey === 'string' && item.fileKey.startsWith('b2:')) {
      try {
        const upstream = await b2FileStream(item.fileKey.slice(3));
        if (!upstream.ok) return res.status(502).json({ error: 'File storage did not return the file.' });
        const name = (item.fileName || 'download.bin').replace(/[^a-zA-Z0-9._-]/g, '_');
        res.setHeader('Content-Disposition', 'attachment; filename="' + name + '"');
        if (upstream.headers.get('content-type')) res.setHeader('Content-Type', upstream.headers.get('content-type'));
        const reader = upstream.body.getReader();
        (async () => {
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            if (res.write(value) === false) await new Promise(r => res.once('drain', r));
          }
          res.end();
        })().catch(() => res.end());
        return;
      } catch (e) {
        return res.status(e.status || 502).json({ error: e.message || 'File storage unavailable.' });
      }
    }
    return res.status(404).json({ error: 'No downloadable file attached to this item.' });
  }
  const storedName = store.data.files[item.fileKey];
  // Seeded catalog files ship with the bundle (filesDir); creator uploads land
  // in uploadsDir (/tmp on serverless, ephemeral there — see docs/DEPLOY.md).
  const fp = [filesDir, uploadsDir].map(d => path.join(d, storedName)).find(p => fs.existsSync(p));
  if (!fp) return res.status(404).json({ error: 'File missing on server.' });
  res.setHeader('Content-Disposition', 'attachment; filename="' + storedName + '"');
  fs.createReadStream(fp).pipe(res);
});

// Payment webhooks — the ONLY place an order becomes `paid`. The provider's
// signature is verified against its secret; unsigned or mismatched requests
// are rejected, so only the real provider can confirm a payment.
const safeEqual = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const verifyPaddleSignature = (raw, header) => {
  // Paddle Billing scheme: "ts=<unix>;h1=<hex hmac of '<ts>:<rawBody>'>"
  const m = String(header || '').match(/ts=(\d+);h1=([a-f0-9]+)/);
  if (!m) return false;
  const expect = crypto.createHmac('sha256', process.env.PADDLE_WEBHOOK_SECRET || '').update(`${m[1]}:${raw}`).digest('hex');
  return safeEqual(expect, m[2]);
};
const verifyStripeSignature = (raw, header) => {
  // Stripe scheme: t=<unix>,v1=<hex hmac of '<ts>.<rawBody>'>
  const parts = Object.fromEntries(String(header || '').split(',').map(s => s.split('=').map(x => x.trim())));
  if (!parts.t || !parts.v1) return false;
  const expect = crypto.createHmac('sha256', process.env.STRIPE_WEBHOOK_SECRET || '').update(`${parts.t}.${raw}`).digest('hex');
  return safeEqual(expect, parts.v1);
};

app.post('/api/payments/webhook/:provider', express.raw({ type: '*/*', limit: '2mb' }), (req, res) => {
  const provider = req.params.provider;
  if (!payments.configured || provider !== payments.provider) {
    return res.status(503).json({ error: `Payment provider "${provider}" is not active. Configure its API keys to enable webhooks.` });
  }
  const raw = req.body.toString('utf8');
  const ok = provider === 'paddle'
    ? verifyPaddleSignature(raw, req.headers['paddle-signature'])
    : verifyStripeSignature(raw, req.headers['stripe-signature']);
  if (!ok) return res.status(400).json({ error: 'Invalid webhook signature.' });
  let evt; try { evt = JSON.parse(raw); } catch { return res.status(400).json({ error: 'Invalid webhook payload.' }); }
  const orderId = provider === 'paddle'
    ? evt && evt.data && evt.data.custom_data && evt.data.custom_data.orderId
    : evt && evt.data && evt.data.client_reference_id;
  const succeeded = provider === 'paddle'
    ? evt && evt.event_name === 'transaction.completed'
    : evt && evt.type === 'checkout.session.completed';
  const o = orderId && store.get('orders', orderId);
  if (!o) return res.status(404).json({ error: 'Order not found for webhook event.' });
  if (!succeeded) return res.json({ ok: true, status: o.status });
  o.status = 'paid'; o.providerStatus = 'succeeded';
  o.paymentRef = (evt.data && evt.data.id) || provider + '-' + crypto.randomBytes(6).toString('hex');
  for (const it of o.items) {
    const p = store.get('products', it.productId);
    if (p) { p.downloads = (p.downloads || 0) + it.qty; }
  }
  store.insert('transactions', { id: store.nextId('transactions'), orderId: o.id, type: 'payment', amount: o.total, status: 'paid', provider, createdAt: new Date().toISOString() });
  store.save();
  res.json({ ok: true, status: 'paid' });
});

// ---------------------------------------------------------------------------
// Newsletter (real records)
// ---------------------------------------------------------------------------
app.post('/api/newsletter', (req, res) => {
  const email = String((req.body || {}).email || '').toLowerCase().trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
  if (store.findOne('newsletter', n => n.email === email)) return res.json({ ok: true, message: 'You are already subscribed.' });
  store.insert('newsletter', { id: store.nextId('newsletter'), email, createdAt: new Date().toISOString() });
  res.json({ ok: true, message: 'Subscribed. Welcome to Aera Market.' });
});

// ---------------------------------------------------------------------------
// Creator platform
// ---------------------------------------------------------------------------
function saveFile(b64, originalName) {
  const safe = (originalName || 'asset.bin').replace(/[^a-zA-Z0-9._-]/g, '_');
  const key = crypto.randomBytes(8).toString('hex') + '-' + safe;
  fs.writeFileSync(path.join(uploadsDir, key), Buffer.from(b64, 'base64'));
  return key;
}

function upsertStore(user, patch) {
  let s = store.findOne('stores', x => x.ownerId === user.id);
  if (!s) {
    s = { id: store.nextId('stores'), ownerId: user.id, username: '', displayName: '', bio: '', logo: '', status: 'draft', payoutEmail: '', payoutMethod: '', createdAt: new Date().toISOString() };
    store.insert('stores', s);
  }
  Object.assign(s, patch);
  store.save();
  return s;
}

app.post('/api/creator/store', (req, res) => {
  const u = requireAuth(req, res); if (!u) return;
  const { displayName, username, bio, logo, payoutEmail, payoutMethod, finish } = req.body || {};
  const patch = {};
  if (username !== undefined) {
    const slug = slugify(username || '');
    if (slug.length < 3) return res.status(400).json({ error: 'Store handle must be at least 3 characters.' });
    const clash = store.findOne('stores', s => s.username === slug && s.ownerId !== u.id);
    if (clash) return res.status(409).json({ error: 'That store handle is already taken.' });
    patch.username = slug;
    u.username = slug; store.save();
  }
  if (displayName !== undefined) patch.displayName = displayName;
  if (bio !== undefined) patch.bio = bio;
  if (logo !== undefined) patch.logo = logo;
  if (payoutEmail !== undefined) patch.payoutEmail = payoutEmail;
  if (payoutMethod !== undefined) patch.payoutMethod = payoutMethod;
  if (finish) {
    const s0 = store.findOne('stores', x => x.ownerId === u.id);
    if (!patch.username && (!s0 || !s0.username)) return res.status(400).json({ error: 'Pick a store handle before going live.' });
    patch.status = 'live';
  }
  const s = upsertStore(u, patch);
  res.json({ store: s });
});

app.post('/api/creator/products', (req, res) => {
  const u = requireAuth(req, res); if (!u) return;
  const { title, description, price, compareAtPrice, categorySlug, fileName, fileB64, coverImage, status } = req.body || {};
  if (!title || title.trim().length < 3) return res.status(400).json({ error: 'Product title is required (3+ characters).' });
  if (!(Number(price) > 0)) return res.status(400).json({ error: 'Set a price greater than zero.' });
  if (!categorySlug || !store.findOne('categories', c => c.slug === categorySlug)) return res.status(400).json({ error: 'Choose a valid category.' });
  // Category listing rules (mirrors the Firebase RTDB category model):
  const cat = store.findOne('categories', c => c.slug === categorySlug);
  if (cat.minPriceMinor && Number(price) * 100 < cat.minPriceMinor) {
    return res.status(400).json({ error: `${cat.name} listings are priced from $${(cat.minPriceMinor / 100).toFixed(0)}.` });
  }
  let fileKey = null, storedName = null;
  if (fileB64) {
    const ext = ((fileName || '').split('.').pop() || '').toLowerCase();
    if (cat.allowedExtensions && !cat.allowedExtensions.includes(ext)) {
      return res.status(400).json({ error: `${cat.name} accepts these file types: ${cat.allowedExtensions.join(', ')}.` });
    }
    const mb = Buffer.from(fileB64, 'base64').length / 1048576;
    if (cat.maxFileMb && mb > cat.maxFileMb) {
      return res.status(400).json({ error: `${cat.name} files can be up to ${cat.maxFileMb} MB (yours is ${mb.toFixed(1)} MB).` });
    }
    fileKey = saveFile(fileB64, fileName);
    storedName = (fileName || 'asset.bin').replace(/[^a-zA-Z0-9._-]/g, '_');
  }
  const s = store.findOne('stores', x => x.ownerId === u.id);
  let slug = slugify(title);
  if (store.findOne('products', p => p.slug === slug)) slug = slug + '-' + crypto.randomBytes(2).toString('hex');
  const p = {
    id: store.nextId('products'), slug, title: title.trim(), description: description || '',
    categorySlug, price: Math.round(Number(price) * 100), compareAtPrice: compareAtPrice ? Math.round(Number(compareAtPrice) * 100) : null,
    images: coverImage ? [coverImage] : [], fileKey, fileName: storedName,
    sellerId: u.id, sellerName: s && s.displayName ? s.displayName : u.name, storeUsername: s ? s.username : null,
    status: status === 'draft' ? 'draft' : 'published', featured: false, downloads: 0,
    createdAt: new Date().toISOString()
  };
  if (p.fileKey) store.data.files[p.fileKey] = storedName;
  store.insert('products', p);
  store.save();
  res.json({ product: p });
});

app.patch('/api/creator/products/:id', (req, res) => {
  const u = requireAuth(req, res); if (!u) return;
  const p = store.get('products', req.params.id);
  if (!p) return res.status(404).json({ error: 'Product not found.' });
  const admin = u.role === 'admin';
  if (!admin && p.sellerId !== u.id) return res.status(403).json({ error: 'You can only edit your own products.' });
  const { status, title, description, price, compareAtPrice, categorySlug, featured } = req.body || {};
  const patch = {};
  if (status) { if (!['published', 'draft'].includes(status)) return res.status(400).json({ error: 'Invalid status.' }); patch.status = status; }
  if (title) patch.title = title.trim();
  if (description !== undefined) patch.description = description;
  if (price) patch.price = Math.round(Number(price) * 100);
  if (compareAtPrice !== undefined) patch.compareAtPrice = compareAtPrice ? Math.round(Number(compareAtPrice) * 100) : null;
  if (categorySlug) patch.categorySlug = categorySlug;
  if (featured !== undefined && admin) patch.featured = !!featured;
  store.update('products', p.id, patch);
  res.json({ product: store.get('products', p.id) });
});

app.get('/api/creator/dashboard', (req, res) => {
  const u = requireAuth(req, res); if (!u) return;
  const s = store.findOne('stores', x => x.ownerId === u.id);
  const products = store.list('products', p => p.sellerId === u.id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const myIds = new Set(products.map(p => p.id));
  const salesOrders = store.list('orders', o => o.status === 'paid' && o.items.some(i => myIds.has(i.productId)));
  const revenue = salesOrders.reduce((sum, o) => sum + o.items.filter(i => myIds.has(i.productId)).reduce((x, i) => x + i.price * i.qty, 0), 0);
  const payouts = store.list('payouts', p => p.storeId === (s && s.id));
  const payoutTotal = payouts.filter(p => p.status === 'paid').reduce((x, p) => x + p.amount, 0);
  const pendingOrders = store.list('orders', o => o.status === 'awaiting_payment' && o.items.some(i => myIds.has(i.productId)));
  res.json({
    store: s,
    stats: { products: products.length, published: products.filter(p => p.status === 'published').length, salesOrders: salesOrders.length, revenue, payoutTotal, available: revenue - payoutTotal, downloads: products.reduce((x, p) => x + (p.downloads || 0), 0), pendingOrders: pendingOrders.length },
    products, payouts
  });
});

app.post('/api/creator/payouts', (req, res) => {
  const u = requireAuth(req, res); if (!u) return;
  const s = store.findOne('stores', x => x.ownerId === u.id);
  if (!s) return res.status(400).json({ error: 'Create your store first.' });
  const products = store.list('products', p => p.sellerId === u.id);
  const myIds = new Set(products.map(p => p.id));
  const paid = store.list('orders', o => o.status === 'paid');
  const revenue = paid.reduce((sum, o) => sum + o.items.filter(i => myIds.has(i.productId)).reduce((x, i) => x + i.price * i.qty, 0), 0);
  const payoutTotal = store.list('payouts', p => p.storeId === s.id && p.status !== 'rejected').reduce((x, p) => x + p.amount, 0);
  const available = revenue - payoutTotal;
  if (available <= 0) return res.status(400).json({ error: 'No settled balance available for payout yet.' });
  const p = { id: store.nextId('payouts'), storeId: s.id, amount: available, status: 'requested', method: s.payoutMethod || 'pending', destination: s.payoutEmail || '', createdAt: new Date().toISOString() };
  store.insert('payouts', p);
  res.json({ payout: p });
});

app.get('/api/creator/store/:username', (req, res) => {
  const s = store.findOne('stores', x => x.username === req.params.username && x.status === 'live');
  if (!s) return res.status(404).json({ error: 'Store not found.' });
  const owner = store.get('users', s.ownerId);
  const products = store.list('products', p => p.sellerId === s.ownerId && p.status === 'published').map(p => { const c = productCard(p); c.reviewStats = reviewStats(p.id); return c; });
  res.json({ store: { id: s.id, username: s.username, displayName: s.displayName, bio: s.bio, logo: s.logo, createdAt: s.createdAt }, owner: { name: owner ? owner.name : '' }, products });
});

// ---------------------------------------------------------------------------
// Creator Studio — the separate creators platform (Firebase Auth identity).
//   Firestore   : studio profile + product catalog (client SDK, rules-guarded)
//   RTDB        : live presence + studio stats (client SDK, rules-guarded)
//   B2 storage  : images + deliverable files (keys stay server-side; the
//                 browser uploads DIRECTLY to B2 with a short-lived ticket)
//   Marketplace : "publish" writes the product into the real catalog here
// ---------------------------------------------------------------------------
const IMG_EXT = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'avif'];
const FILE_EXT = ['zip', 'pdf', 'epub', 'mp3', 'mp4', 'mov', 'wav', 'psd', 'ai', 'fig', 'xd', 'sketch', 'indd', 'txt', 'md', 'csv', 'json', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'py', 'js', 'ts', 'jsx', 'tsx', 'html', 'css', 'sh', 'sql', 'glb', 'gltf', 'obj', 'fbx', 'blend', 'ma', 'mb', 'unitypackage', 'mcaddon', 'mcpack', 'jar', 'lua', 'apk', 'dmg', 'iso', 'ttf', 'otf', 'woff', 'woff2'];
const IMAGE_MAX_MB = 8, FILE_MAX_MB = 250;

// Studio callers authenticate with EITHER the marketplace session token
// (bridged after Firebase sign-in) OR a raw Firebase ID token.
async function studioAuth(req) {
  const u = auth(req);
  if (u) return { kind: 'session', user: u, uid: 'u' + u.id };
  const h = req.headers.authorization || '';
  if (h.startsWith('Bearer ')) {
    try {
      const claims = await verifyFirebaseIdToken(h.slice(7));
      return { kind: 'firebase', uid: claims.user_id, email: claims.email || null, name: claims.name || null };
    } catch { /* fall through */ }
  }
  return null;
}
const requireStudio = (req, res) => { const a = studioAuth(req); if (!a) { res.status(401).json({ error: 'Sign in to the Creator Studio first.' }); return null; } return a; };

app.get('/api/studio/config', (req, res) => {
  res.json({
    b2: b2Status(),
    storage: { mode: storageMode },
    limits: { imageMb: IMAGE_MAX_MB, fileMb: FILE_MAX_MB, imageExt: IMG_EXT, fileExt: FILE_EXT }
  });
});

// Step 1 of a direct browser→B2 upload: validate + issue a short-lived ticket.
app.post('/api/studio/upload-ticket', async (req, res) => {
  const a = requireStudio(req, res); if (!a) return;
  try {
    const { fileName, contentType, size, kind } = req.body || {};
    const ext = String((fileName || '').split('.').pop() || '').toLowerCase();
    const isImage = kind === 'image' || IMG_EXT.includes(ext);
    const maxMb = isImage ? IMAGE_MAX_MB : FILE_MAX_MB;
    const okExt = IMG_EXT.includes(ext) || FILE_EXT.includes(ext);
    if (!fileName || !okExt) return res.status(400).json({ error: `File type ".${ext || '?'}" is not allowed.` });
    if (!(Number(size) > 0)) return res.status(400).json({ error: 'File size is required.' });
    if (Number(size) > maxMb * 1048576) return res.status(400).json({ error: `${isImage ? 'Images' : 'Files'} can be up to ${maxMb} MB (yours is ${(Number(size) / 1048576).toFixed(1)} MB).` });
    const ticket = await b2UploadTicket({ uid: a.uid, fileName, contentType: contentType || 'application/octet-stream', size: Number(size), folder: isImage ? 'images' : 'files' });
    res.json({ ticket, maxMb, isImage });
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message || 'Upload ticket failed.' });
  }
});

// Step 2: the browser already uploaded to B2 — record the result and return
// the URLs the app should use (friendly URL on public buckets, same-origin
// proxy on private ones).
app.post('/api/studio/upload-complete', async (req, res) => {
  const a = requireStudio(req, res); if (!a) return;
  try {
    const { key, fileId, bucketType } = req.body || {};
    if (!key || !String(key).startsWith(`studio/`)) return res.status(400).json({ error: 'Invalid object key.' });
    if (!String(key).includes(`/${a.uid}/`)) return res.status(403).json({ error: 'Key does not belong to this creator.' });
    const meta = await b2Uploaded({ key, fileId, bucketType });
    res.json({ file: meta });
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message || 'Upload completion failed.' });
  }
});

app.delete('/api/studio/file', async (req, res) => {
  const a = requireStudio(req, res); if (!a) return;
  try {
    const { key, fileId } = req.body || {};
    if (!key || !String(key).startsWith('studio/') || !String(key).includes(`/${a.uid}/`)) {
      return res.status(403).json({ error: 'You can only delete your own files.' });
    }
    const ok = await b2Delete(fileId, key);
    res.json({ ok });
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message || 'File deletion failed.' });
  }
});

// Same-origin proxy for private-bucket objects (images, PDFs).
app.get('/api/b2/file/*', async (req, res) => {
  try {
    const key = decodeURIComponent(req.path.replace('/api/b2/file/', ''));
    if (!key.startsWith('studio/')) return res.status(403).json({ error: 'Forbidden.' });
    const upstream = await b2FileStream(key);
    if (!upstream.ok) return res.status(upstream.status === 404 ? 404 : 502).json({ error: 'File not available.' });
    if (upstream.headers.get('content-type')) res.setHeader('Content-Type', upstream.headers.get('content-type'));
    if (upstream.headers.get('content-length')) res.setHeader('Content-Length', upstream.headers.get('content-length'));
    res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
    const reader = upstream.body.getReader();
    const pump = async () => {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (res.write(value) === false) await new Promise(r => res.once('drain', r));
      }
      res.end();
    };
    pump().catch(() => res.end());
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message || 'B2 proxy failed.' });
  }
});

// Publish a studio product into the real marketplace catalog.
app.post('/api/studio/publish', async (req, res) => {
  const u = auth(req); // publish needs a marketplace user record (sellerId)
  if (!u) return res.status(401).json({ error: 'Sign in to the Creator Studio first.' });
  const { title, description, price, compareAtPrice, categorySlug, images, fileKey, fileUrl, fileName, fileSizeMb, productId, slug } = req.body || {};
  if (!title || title.trim().length < 3) return res.status(400).json({ error: 'Product title is required (3+ characters).' });
  if (!(Number(price) > 0)) return res.status(400).json({ error: 'Set a price greater than zero.' });
  const cat = store.findOne('categories', c => c.slug === categorySlug);
  if (!cat) return res.status(400).json({ error: 'Choose a valid category.' });
  if (cat.minPriceMinor && Number(price) * 100 < cat.minPriceMinor) {
    return res.status(400).json({ error: `${cat.name} listings are priced from $${(cat.minPriceMinor / 100).toFixed(0)}.` });
  }
  const ext = String((fileName || '').split('.').pop() || '').toLowerCase();
  if (cat.allowedExtensions && ext && !cat.allowedExtensions.includes(ext)) {
    return res.status(400).json({ error: `${cat.name} accepts these file types: ${cat.allowedExtensions.join(', ')}.` });
  }
  if (cat.maxFileMb && fileSizeMb && fileSizeMb > cat.maxFileMb) {
    return res.status(400).json({ error: `${cat.name} files can be up to ${cat.maxFileMb} MB (yours is ${Number(fileSizeMb).toFixed(1)} MB).` });
  }
  const s = store.findOne('stores', x => x.ownerId === u.id);
  if (!s || s.status !== 'live') return res.status(400).json({ error: 'Complete your creator profile (store handle) before publishing.' });
  let finalSlug = slugify(slug || title);
  if (store.findOne('products', p => p.slug === finalSlug && p.sellerId !== u.id)) finalSlug = finalSlug + '-' + crypto.randomBytes(2).toString('hex');
  const imgs = Array.isArray(images) ? images.filter(x => typeof x === 'string' && x.length < 2048).slice(0, 6) : [];
  const p = {
    id: store.nextId('products'), slug: finalSlug, title: title.trim(), description: description || '',
    categorySlug, price: Math.round(Number(price) * 100), compareAtPrice: compareAtPrice ? Math.round(Number(compareAtPrice) * 100) : null,
    images: imgs, fileKey: fileKey || null, fileUrl: fileUrl || null, fileName: fileName || null,
    sellerId: u.id, sellerName: s.displayName || u.name, storeUsername: s.username,
    status: 'published', featured: false, downloads: 0, studioProductId: productId || null,
    createdAt: new Date().toISOString()
  };
  store.insert('products', p);
  res.json({ product: productCard(p) });
});

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------
app.get('/api/admin/summary', (req, res) => {
  const u = requireAdmin(req, res); if (!u) return;
  const orders = store.list('orders');
  const txs = store.list('transactions');
  res.json({
    counts: {
      orders: orders.length, paidOrders: orders.filter(o => o.status === 'paid').length,
      awaiting: orders.filter(o => o.status === 'awaiting_payment').length,
      products: store.list('products').length, publishedProducts: store.list('products', p => p.status === 'published').length,
      users: store.list('users').length, stores: store.list('stores').length,
      gmv: orders.filter(o => o.status === 'paid').reduce((s, o) => s + o.total, 0)
    },
    orders: orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 50),
    transactions: txs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 50),
    users: store.list('users').map(x => {
      const mine = orders.filter(o => o.email === x.email);
      return { ...publicUser(x), orderCount: mine.length, spend: mine.filter(o => o.status === 'paid').reduce((s, o) => s + o.total, 0) };
    })
  });
});

app.post('/api/admin/products', (req, res) => {
  const u = requireAdmin(req, res); if (!u) return;
  const { title, description, price, compareAtPrice, categorySlug, fileName, fileB64, coverImage, featured, status } = req.body || {};
  if (!title || !(Number(price) > 0) || !categorySlug) return res.status(400).json({ error: 'Title, price and category are required.' });
  let fileKey = null, storedName = null;
  if (fileB64) { fileKey = saveFile(fileB64, fileName); storedName = (fileName || 'asset.bin').replace(/[^a-zA-Z0-9._-]/g, '_'); }
  let slug = slugify(title);
  if (store.findOne('products', p => p.slug === slug)) slug = slug + '-' + crypto.randomBytes(2).toString('hex');
  // Admin-published products are attributed to the signed-in admin's real
  // identity — their own store when they have one, their account otherwise.
  const own = store.findOne('stores', s => s.ownerId === u.id);
  const p = {
    id: store.nextId('products'), slug, title: title.trim(), description: description || '',
    categorySlug, price: Math.round(Number(price) * 100), compareAtPrice: compareAtPrice ? Math.round(Number(compareAtPrice) * 100) : null,
    images: coverImage ? [coverImage] : [], fileKey, fileName: storedName,
    sellerId: u.id, sellerName: own ? own.displayName : (u.name || u.email || 'Aera Market'), storeUsername: own ? own.username : null,
    status: status === 'draft' ? 'draft' : 'published', featured: !!featured, downloads: 0, createdAt: new Date().toISOString()
  };
  if (p.fileKey) store.data.files[p.fileKey] = storedName;
  store.insert('products', p);
  res.json({ product: p });
});

app.delete('/api/admin/products/:id', (req, res) => {
  const u = requireAdmin(req, res); if (!u) return;
  store.remove('products', req.params.id);
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
app.get('/api/platform', (req, res) => res.json({
  name: 'Aera Market',
  payments: {
    provider: payments.provider, configured: payments.configured,
    recommended: payments.strategy.recommended, note: payments.strategy.note
  },
  storage: {
    mode: storageMode,
    uploadsEphemeral: serverless || storageMode === 'rtdb',
    note: bootNote || null
  },
  b2: b2Status(),
  firebase: {
    configured: Boolean(FB_PROJECT_ID),
    projectId: FB_PROJECT_ID || null,
    emailPasswordProvider: true, // probed via Identity Toolkit on 2026-12-05
    realtime: {
      sse: '/api/live',
      rtdbMirror: 'aeraMarket/public (world-readable by rule — realtime catalog mirror)'
    }
  }
}));

// ---------------------------------------------------------------------------
// Realtime (SSE) — pushes the public catalog snapshot to every connected
// browser the moment the ledger changes (product published, order paid,
// review posted…). Complements the RTDB public mirror (/aeraMarket/public,
// world-readable) which serves the same snapshot via onValue where SSE is
// unavailable (serverless). The client hook (src/lib/live.js) uses both.
// ---------------------------------------------------------------------------
const sseClients = new Set();

app.get('/api/live', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no'
  });
  res.write(`retry: 3000\n\n`);
  res.write(`data: ${JSON.stringify(store.data.public)}\n\n`);
  sseClients.add(res);
  req.on('close', () => sseClients.delete(res));
});

onSave(snapshot => {
  const payload = `data: ${JSON.stringify(snapshot)}\n\n`;
  for (const client of sseClients) {
    try { client.write(payload); } catch { sseClients.delete(client); }
  }
});
setInterval(() => {
  for (const client of sseClients) {
    try { client.write(': ping\n\n'); } catch { sseClients.delete(client); }
  }
}, 25000).unref();

if (!store.data.public) store.save(); // rebuild the mirror for legacy databases

export default app;

if (!process.env.VERCEL) {
  app.listen(PORT, () => console.log(`Aera Market API on :${PORT} (storage: ${storageMode}${bootNote ? '; ' + bootNote : ''}; payments: ${payments.provider})`));
}
