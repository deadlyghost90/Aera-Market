import './env.mjs';

// ---------------------------------------------------------------------------
// Backblaze B2 storage service (server-side only — the application key never
// leaves this process). Used by the Creator Studio for product images and
// deliverable files under the key namespace  studio/<firebaseUid>/<name>.
//
// Upload strategy (works on Vercel serverless where request bodies are capped
// at ~4.5 MB): the API issues a SHORT-LIVED upload ticket (b2_get_upload_url);
// the browser uploads the file DIRECTLY to B2 and reports back. Files never
// pass through the API, so there is no size bottleneck.
//
// Required env:
//   B2_APPLICATION_KEY_ID  — the key's ID (e.g. 0038419aba147b90000000001)
//   B2_APPLICATION_KEY     — the key's SECRET (shown only when the key is created)
//   B2_BUCKET              — optional override; otherwise auto-discovered via
//                            b2_list_buckets (prefers a bucket named aera*)
// ---------------------------------------------------------------------------
const KEY_ID = process.env.B2_APPLICATION_KEY_ID || '';
const APP_KEY = process.env.B2_APPLICATION_KEY || '';
const BUCKET_OVERRIDE = process.env.B2_BUCKET || '';
const API_IDENTITY = 'https://api.backblazeb2.com';

const b64 = s => Buffer.from(s, 'utf8').toString('base64');

let session = null;              // {authorizationToken, apiUrl, downloadUrl, expiresAt}
let bucket = null;               // {id, name, type: 'allPublic'|'allPrivate'}
let uploadTicket = null;         // {uploadUrl, authorizationToken, expiresAt}
let downloadAuth = null;         // {token, expiresAt} — for private-bucket reads

export const b2Enabled = Boolean(KEY_ID && APP_KEY);
export const b2Configured = b2Enabled;

function requireEnabled() {
  if (!b2Enabled) {
    const e = new Error('B2 storage is not configured — set B2_APPLICATION_KEY_ID and B2_APPLICATION_KEY.');
    e.status = 503; e.code = 'B2_DISABLED';
    throw e;
  }
}

async function apiBase() {
  if (session && Date.now() < session.expiresAt) return session;
  const res = await fetch(`${API_IDENTITY}/b2api/v3/b2_authorize_account`, {
    headers: { Authorization: 'Basic ' + b64(`${KEY_ID}:${APP_KEY}`) }
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    const e = new Error(`B2 authorization failed (${res.status})${detail ? ': ' + detail.slice(0, 160) : ''}`);
    e.status = 503; e.code = 'B2_AUTH_FAILED';
    throw e;
  }
  const d = await res.json();
  session = { authorizationToken: d.authorizationToken, apiUrl: d.apiUrl, downloadUrl: d.downloadUrl, accountId: d.accountId, expiresAt: Date.now() + 20 * 3600e3 };
  bucket = null; uploadTicket = null; downloadAuth = null;
  return session;
}

async function resolveBucket(force = false) {
  if (bucket && !force) return bucket;
  const s = await apiBase();
  const res = await fetch(`${s.apiUrl}/b2api/v3/b2_list_buckets`, {
    method: 'POST',
    headers: { Authorization: s.authorizationToken, 'Content-Type': 'application/json' },
    body: JSON.stringify({ accountId: s.accountId, maxBucketCount: 100 })
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    const e = new Error(`B2 list_buckets failed (${res.status})${detail ? ': ' + detail.slice(0, 160) : ''}`);
    e.status = 503; e.code = 'B2_LIST_FAILED';
    throw e;
  }
  const d = await res.json();
  const list = (d.buckets || []).map(b => ({ id: b.bucketId, name: b.bucketName, type: b.bucketType }));
  bucket =
    (BUCKET_OVERRIDE && list.find(b => b.name === BUCKET_OVERRIDE)) ||
    list.find(b => b.name.toLowerCase().startsWith('aera')) ||
    list[0] ||
    null;
  if (!bucket) {
    const e = new Error('No B2 bucket found for this key — create one in the Backblaze console or set B2_BUCKET.');
    e.status = 503; e.code = 'B2_NO_BUCKET';
    throw e;
  }
  return bucket;
}

async function getUploadTicket(force = false) {
  if (uploadTicket && Date.now() < uploadTicket.expiresAt && !force) return uploadTicket;
  const s = await apiBase();
  const b = await resolveBucket();
  const res = await fetch(`${s.apiUrl}/b2api/v3/b2_get_upload_url`, {
    method: 'POST',
    headers: { Authorization: s.authorizationToken, 'Content-Type': 'application/json' },
    body: JSON.stringify({ bucketId: b.id })
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    const e = new Error(`B2 get_upload_url failed (${res.status})${detail ? ': ' + detail.slice(0, 160) : ''}`);
    e.status = 503; e.code = 'B2_TICKET_FAILED';
    throw e;
  }
  const d = await res.json();
  uploadTicket = { uploadUrl: d.uploadUrl, authorizationToken: d.authorizationToken, expiresAt: Date.now() + 3 * 3600e3 };
  return uploadTicket;
}

// ---- Public API ------------------------------------------------------------

export function b2Status() {
  return { enabled: b2Enabled, bucket: bucket ? bucket.name : (BUCKET_OVERRIDE || null), kind: bucket ? bucket.type : null };
}

// Namespaced object key: studio/<uid>/<12hex>-<safe-name>
export function studioKey(uid, originalName, folder = 'files') {
  const safe = String(originalName || 'asset.bin').replace(/[^a-zA-Z0-9._-]/g, '_').slice(-120);
  return `studio/${folder}/${uid}/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}-${safe}`;
}

export const b2PublicUrl = key => key.startsWith('http') ? key : null; // resolved lazily — needs downloadUrl

export async function b2UploadTicket({ uid, fileName, contentType, size, folder = 'files' }) {
  requireEnabled();
  const s = await apiBase();
  const b = await resolveBucket();
  const key = studioKey(uid, fileName, folder);
  const t = await getUploadTicket();
  return {
    key,
    bucket: b.name,
    bucketType: b.type,
    uploadUrl: t.uploadUrl,
    authorizationToken: t.authorizationToken,
    headers: {
      Authorization: t.authorizationToken,
      'X-Bz-File-Name': encodeURIComponent(key),
      'Content-Type': contentType || 'application/octet-stream'
    }
  };
}

// After the browser uploaded directly to B2, build the URLs the app will use.
// Public  buckets → the friendly URL (browser fetches B2 directly).
// Private buckets → same-origin proxy (/api/b2/file/<key>) that the server
//                   serves with a cached download authorization.
export async function b2Uploaded({ key, fileId, bucketType }) {
  const s = await apiBase();
  const b = await resolveBucket();
  const friendly = `${s.downloadUrl}/file/${encodeURIComponent(b.name)}/${key.split('/').map(encodeURIComponent).join('/')}`;
  const isPublic = (bucketType || b.type) === 'allPublic';
  return {
    key, fileId: fileId || null, bucket: b.name,
    url: isPublic ? friendly : `/api/b2/file/${key}`,
    proxyUrl: `/api/b2/file/${key}`,
    friendlyUrl: friendly,
    access: isPublic ? 'public' : 'private'
  };
}

// Stream a stored object (private buckets use a 1-week download authorization).
export async function b2FileStream(key) {
  requireEnabled();
  const s = await apiBase();
  await resolveBucket();
  if (!downloadAuth || Date.now() > downloadAuth.expiresAt) {
    const res = await fetch(`${s.apiUrl}/b2api/v3/b2_get_download_authorization`, {
      method: 'POST',
      headers: { Authorization: s.authorizationToken, 'Content-Type': 'application/json' },
      body: JSON.stringify({ bucketId: bucket.id, fileNamePrefix: 'studio/', validDurationInSeconds: 604800 })
    });
    if (!res.ok) {
      const e = new Error(`B2 download authorization failed (${res.status})`);
      e.status = 503; e.code = 'B2_DLAUTH_FAILED';
      throw e;
    }
    const d = await res.json();
    downloadAuth = { token: d.authorizationToken, expiresAt: Date.now() + (604800 - 3600) * 1000 };
  }
  const friendly = `${s.downloadUrl}/file/${encodeURIComponent(bucket.name)}/${key}`;
  return fetch(friendly, { headers: { Authorization: downloadAuth.token } });
}

export async function b2Delete(fileId, key) {
  requireEnabled();
  const s = await apiBase();
  const res = await fetch(`${s.apiUrl}/b2api/v3/b2_delete_file_version`, {
    method: 'POST',
    headers: { Authorization: s.authorizationToken, 'Content-Type': 'application/json' },
    body: JSON.stringify(fileId ? { fileId, fileName: key } : { fileName: key, bucketId: (await resolveBucket()).id })
  });
  return res.ok;
}
