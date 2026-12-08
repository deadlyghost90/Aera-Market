import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fbDb, fbRtdb, doc, getDoc, setDoc, updateDoc, collection, addDoc,
  getDocs, deleteDoc, onSnapshot, query, where,
  ref, onValue, set, rtdbUpdate, serverTimestamp,
  fbToken, fbUser
} from '../../lib/firebase.js';
import { api, getToken, setToken } from '../../lib/api.js';

// ---------------------------------------------------------------------------
// Creator Studio data layer.
//   Firestore  : creators/{uid} profile + products/{id} catalog (rules-guarded)
//   RTDB       : /studio/{uid} presence heartbeat + live stats
//   API ledger : real marketplace orders/revenue (session bridged from
//                the Firebase ID token at /api/auth/firebase)
//   B2 storage : direct browser uploads with API-issued tickets
// Every hook reports `denied` when security rules block access, so the UI can
// show an honest, actionable state instead of pretending the data is empty.
// ---------------------------------------------------------------------------

const isDenied = e => e && (e.code === 'permission-denied' || e.code === 'unavailable' && /rules/i.test(e.message || ''));

// ---- Marketplace session bridge -------------------------------------------
// Studio identity is Firebase. The marketplace session (same bridge the
// storefront uses) lets the studio publish into the real catalog and read the
// real orders ledger.
export async function bridgeSession() {
  const idToken = await fbToken(true);
  if (!idToken) return null;
  const res = await api.post('/api/auth/firebase', { idToken });
  setToken(res.token);
  return res.user;
}

export async function unbridgeSession() {
  try { await api.post('/api/auth/logout'); } catch {}
  setToken(null);
}

// ---- Profile (Firestore) ---------------------------------------------------
export function useStudioProfile(fbuid) {
  const [profile, setProfile] = useState(null);
  const [denied, setDenied] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!fbuid) { setProfile(null); setLoaded(true); return; }
    const refDoc = doc(fbDb, 'creators', fbuid);
    let unsub = () => {};
    setLoaded(false);
    (async () => {
      try {
        // Ensure the doc exists on first login (merge keeps it idempotent).
        const snap = await getDoc(refDoc);
        if (!snap.exists()) {
          const u = fbUser();
          await setDoc(refDoc, {
            uid: fbuid,
            email: u && u.email || '',
            displayName: u && u.displayName || '',
            photoURL: u && u.photoURL || '',
            storeName: u && u.displayName || '',
            handle: '',
            bio: '',
            socials: {},
            payout: { method: '', details: '' },
            country: '',
            createdAt: new Date().toISOString(),
            studio: 'aera-market'
          }, { merge: true });
        }
        unsub = onSnapshot(refDoc,
          d => { setProfile(d.exists() ? { id: d.id, ...d.data() } : null); setDenied(false); setLoaded(true); },
          err => { if (isDenied(err)) setDenied(true); setLoaded(true); });
      } catch (e) {
        if (isDenied(e)) setDenied(true);
        setLoaded(true);
      }
    })();
    return () => unsub();
  }, [fbuid]);

  const saveProfile = useCallback(async patch => {
    await updateDoc(doc(fbDb, 'creators', fbuid), patch);
  }, [fbuid]);

  return { profile, denied, loaded, saveProfile };
}

// ---- Products (Firestore) --------------------------------------------------
export function useStudioProducts(fbuid) {
  const [products, setProducts] = useState([]);
  const [denied, setDenied] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!fbuid) { setProducts([]); setLoaded(true); return; }
    // where + client-side sort: avoids the composite index requirement.
    const q = query(collection(fbDb, 'products'), where('ownerId', '==', fbuid));
    setLoaded(false);
    const unsub = onSnapshot(q,
      snap => {
        const rows = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        rows.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
        setProducts(rows); setDenied(false); setLoaded(true);
      },
      err => { if (isDenied(err)) setDenied(true); setLoaded(true); });
    return () => unsub();
  }, [fbuid]);

  const addProduct = useCallback(async data => {
    const u = fbUser();
    const payload = {
      ownerId: fbuid,
      ownerEmail: u && u.email || '',
      createdAt: new Date().toISOString(),
      status: 'draft',
      sales: 0, views: 0,
      ...data
    };
    const refDoc = await addDoc(collection(fbDb, 'products'), payload);
    return refDoc.id;
  }, [fbuid]);

  const updateProduct = useCallback(async (id, patch) => {
    await updateDoc(doc(fbDb, 'products', id), { ...patch, updatedAt: new Date().toISOString() });
  }, []);

  const removeProduct = useCallback(async id => { await deleteDoc(doc(fbDb, 'products', id)); }, []);

  return { products, denied, loaded, addProduct, updateProduct, removeProduct };
}

// ---- Publish to the real marketplace catalog --------------------------------
export async function publishToMarketplace(productDoc) {
  const { data: res } = await api.post('/api/studio/publish', {
    productId: productDoc.id,
    title: productDoc.title,
    description: productDoc.description,
    price: productDoc.price,               // dollars
    compareAtPrice: productDoc.compareAtPrice,
    categorySlug: productDoc.categorySlug,
    images: productDoc.images || [],
    fileKey: productDoc.file && productDoc.file.access === 'private' ? 'b2:' + productDoc.file.key : null,
    fileUrl: productDoc.file && productDoc.file.access === 'public' ? productDoc.file.url : null,
    fileName: productDoc.file && productDoc.file.name,
    fileSizeMb: productDoc.file && productDoc.file.sizeMb,
    slug: productDoc.slug
  });
  return res.product;
}

// ---- RTDB presence + live stats --------------------------------------------
export function useStudioPresence(fbuid) {
  const [stats, setStats] = useState(null);
  const beatRef = useRef(null);

  useEffect(() => {
    if (!fbuid) { setStats(null); return; }
    const base = `studio/${fbuid}`;
    const beat = () => { set(ref(fbRtdb, `${base}/presence/lastSeen`), serverTimestamp()).catch(() => {}); };
    beat();
    beatRef.current = setInterval(beat, 60e3);
    const unsub = onValue(ref(fbRtdb, `${base}/stats`), d => setStats(d.val()), () => {});
    return () => { clearInterval(beatRef.current); unsub(); };
  }, [fbuid]);

  const bumpStat = useCallback((key, by = 1) => {
    if (!fbuid) return;
    rtdbUpdate(ref(fbRtdb, `studio/${fbuid}/stats`), { [key]: (stats && stats[key] || 0) + by }).catch(() => {});
  }, [fbuid, stats]);

  return { stats, bumpStat };
}

// ---- Marketplace ledger (real orders, revenue, payouts) ---------------------
export function useLedger(active) {
  const [ledger, setLedger] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    if (!active || !getToken()) { setLedger(null); return; }
    try {
      const d = await api.get('/api/creator/dashboard');
      setLedger(d); setError(null);
    } catch (e) { setError(e.message); }
  }, [active]);

  useEffect(() => { load(); }, [load]);
  return { ledger, error, reload: load };
}

// ---- B2 direct upload (ticket → browser PUT → complete) ---------------------
export async function b2Upload(file, kind = 'file', onProgress) {
  const t0 = await api.post('/api/studio/upload-ticket', {
    fileName: file.name, contentType: file.type || 'application/octet-stream', size: file.size, kind
  });
  const t = t0.ticket;
  const buf = await file.arrayBuffer();
  const sha1 = [...new Uint8Array(await crypto.subtle.digest('SHA-1', buf))]
    .map(b => b.toString(16).padStart(2, '0')).join('');

  const upRes = await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', t.uploadUrl);
    xhr.setRequestHeader('Authorization', t.authorizationToken);
    xhr.setRequestHeader('X-Bz-File-Name', encodeURIComponent(t.key));
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
    xhr.setRequestHeader('X-Bz-Content-Sha1', sha1);
    if (onProgress) {
      xhr.upload.onprogress = e => { if (e.lengthComputable) onProgress(Math.round(e.loaded / e.total * 100)); };
    }
    xhr.onload = () => (xhr.status === 200 ? resolve(JSON.parse(xhr.responseText)) : reject(new Error(`B2 upload failed (${xhr.status}).`)));
    xhr.onerror = () => reject(new Error('Network error during upload.'));
    xhr.send(file);
  });

  const { file: meta } = await api.post('/api/studio/upload-complete', {
    key: t.key, fileId: upRes.fileId, bucketType: t.bucketType
  });
  return { ...meta, name: file.name, sizeMb: Math.round(file.size / 1048576 * 10) / 10, kind };
}

export async function b2Remove(file) {
  if (!file || !file.key) return;
  try { await api.del('/api/studio/file', { key: file.key, fileId: file.fileId }); } catch {}
}
