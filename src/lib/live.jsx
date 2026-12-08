import { useSyncExternalStore } from 'react';
import { fbRtdb, ref, onValue } from './firebase.js';

// ---------------------------------------------------------------------------
// Realtime market data — ONE shared stream for the whole storefront.
//
// Sources, tried simultaneously, newest-wins by timestamp:
//   1. SSE  /api/live        — node server (dev, container, VPS): every ledger
//                              save (publish, order, review…) is pushed instantly.
//   2. RTDB aeraMarket/public — Firebase Realtime Database mirror written by
//                              the API on every save; world-readable by rule,
//                              works without the node server (Vercel serverless).
//   3. REST /api/catalog + /api/stores + /api/reviews/latest — baseline fetch.
//
// `useMarketLive()` returns { products, categories, stores, reviews, stats,
// live, ts } where live is 'sse' | 'rtdb' | null. Every page renders from this
// one snapshot, so a product published in the Studio appears on the landing
// page, in Browse and in the header within milliseconds — real products, real
// users, real time, no refresh.
// ---------------------------------------------------------------------------

const EMPTY = Object.freeze({
  categories: [], products: [], stores: [], reviews: [], stats: null,
  ts: 0, live: null
});

let state = EMPTY;
const subs = new Set();
let es = null;
let rtdbStarted = false;
let baselineDone = false;
// Per-source monotonic timestamps — avoids rejecting updates because of
// client↔server clock skew (the baseline ts comes from the client clock).
let sseTs = 0;
let rtdbTs = 0;

function emit() { subs.forEach(cb => { try { cb(); } catch {} }); }

function setState(patch) {
  state = { ...EMPTY, ...state, ...patch };
  emit();
}

async function baseline() {
  if (baselineDone) return;
  baselineDone = true;
  const safe = p => fetch(p).then(r => (r.ok ? r.json() : null)).catch(() => null);
  const [catalog, storesRes, reviewsRes] = await Promise.all([
    safe('/api/catalog'), safe('/api/stores'), safe('/api/reviews/latest')
  ]);
  if (!catalog) return;
  setState({
    categories: catalog.categories || [],
    products: catalog.products || [],
    stores: (storesRes && storesRes.stores) || [],
    reviews: (reviewsRes && reviewsRes.reviews) || [],
    ts: Date.now()
  });
}

function startSSE() {
  if (es || typeof window === 'undefined' || typeof EventSource === 'undefined') return;
  try {
    es = new EventSource('/api/live');
    es.onopen = () => setState({ live: 'sse' });
    es.onmessage = e => {
      try {
        const d = JSON.parse(e.data);
        if (d && d.ts && d.ts >= sseTs) { sseTs = d.ts; setState({ ...d, live: 'sse' }); }
      } catch { /* keep-alive comments / partials */ }
    };
    es.onerror = () => {
      // Connection lost — EventSource retries automatically; reflect the state.
      if (state.live === 'sse') setState({ live: null });
    };
  } catch { es = null; }
}

function startRtdb() {
  if (rtdbStarted || !fbRtdb) return;
  rtdbStarted = true;
  try {
    onValue(ref(fbRtdb, 'aeraMarket/public'), snap => {
      const d = snap.val();
      if (d && d.ts && d.ts >= rtdbTs) { rtdbTs = d.ts; setState({ ...d, live: state.live || 'rtdb' }); }
    }, () => { /* rules block or offline — SSE / REST remain the sources */ });
  } catch { /* RTDB not configured */ }
}

export function startMarketLive() {
  baseline();
  startSSE();
  startRtdb();
}

const subscribe = cb => { subs.add(cb); return () => subs.delete(cb); };
const getSnapshot = () => state;
const getServerSnapshot = () => EMPTY;

export function useMarketLive() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

// Small pill showing the live connection state — used by the header/hero.
export function LiveDot({ className = '' }) {
  const { live } = useMarketLive();
  return (
    <span className={'live-dot ' + (live ? 'on ' + live : '') + ' ' + className} title={
      live === 'sse' ? 'Streaming live from the Aera server' :
      live === 'rtdb' ? 'Streaming live from Firebase Realtime Database' :
      'Reconnecting…'
    }>
      <i /> {live ? 'Live' : 'Connecting…'}
    </span>
  );
}
