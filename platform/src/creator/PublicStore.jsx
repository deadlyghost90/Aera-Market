import React, { useEffect, useState } from 'react';
import { Link, useRouter } from '../lib/router.jsx';
import ProductCard from '../site/ProductCard.jsx';

export default function PublicStore({ username }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState(null);

  useEffect(() => {
    setData(null); setErr(null);
    fetch(`/api/creator/store/${encodeURIComponent(username)}`)
      .then(r => r.json().then(d => ({ ok: r.ok, d })))
      .then(({ ok, d }) => { if (ok) setData(d); else setErr(d.error || 'Store not found.'); })
      .catch(() => setErr('Network error.'));
  }, [username]);

  if (err) return (
    <main className="container" style={{ padding: '80px var(--gutter)' }}>
      <div className="empty-state">
        <p style={{ fontWeight: 700, color: 'var(--ink)' }}>{err}</p>
        <Link to="/browse" className="btn btn-mint btn-sm" style={{ marginTop: 14 }}>Back to catalog</Link>
      </div>
    </main>
  );
  if (!data) return <main className="container" style={{ padding: 60, color: 'var(--muted)' }}>Loading store…</main>;

  const { store, products } = data;
  return (
    <main>
      <section className="store-hero">
        <div className="container">
          <div className="avatar">{(store.displayName || store.username).slice(0, 1).toUpperCase()}</div>
          <h1>{store.displayName}</h1>
          {store.bio && <p>{store.bio}</p>}
          <p style={{ marginTop: 16, fontSize: 13, color: 'rgba(255,255,255,.6)' }}>
            @{store.username} · storefront on Aera Market · {products.length} published product{products.length === 1 ? '' : 's'}
          </p>
        </div>
      </section>
      <section className="container" style={{ padding: '40px var(--gutter) 60px' }}>
        {products.length === 0 ? (
          <div className="empty-state">This store hasn't published any products yet.</div>
        ) : (
          <div className="product-grid">
            {products.map(p => <ProductCard key={p.id} p={p} showSeller={false} />)}
          </div>
        )}
      </section>
    </main>
  );
}
