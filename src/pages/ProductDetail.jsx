import React, { useEffect, useState } from 'react';
import { Link, useRouter } from '../lib/router.jsx';
import { useCart, useAuth } from '../lib/index.js';
import { useMarketLive } from '../lib/live.jsx';
import { money, pctOff } from '../lib/format.js';
import ProductCard from '../site/ProductCard.jsx';
import { Heart, FileDown, ShieldCheck, Zap } from 'lucide-react';

export default function ProductDetail({ slug }) {
  const { add, saved, toggleSaved } = useCart();
  const { user } = useAuth();
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  const [err, setErr] = useState(null);
  const [added, setAdded] = useState(false);
  const { products } = useMarketLive();

  const load = React.useCallback(() => {
    fetch(`/api/products/${encodeURIComponent(slug)}`)
      .then(r => r.json().then(d => ({ ok: r.ok, d })))
      .then(({ ok, d }) => { if (ok) setData(d); else setErr(d.error || 'Product not found.'); })
      .catch(() => setErr('Network error.'));
  }, [slug]);

  useEffect(() => {
    setData(null); setErr(null);
    load();
  }, [load]);

  // Realtime: when the shared snapshot shows THIS product changed (price,
  // title, publish state), refresh the detail view immediately.
  const liveP = data && products.find(p => p.id === data.product.id);
  useEffect(() => {
    if (!liveP || !data) return;
    const p = data.product;
    if (liveP.title !== p.title || liveP.price !== p.price || liveP.compareAtPrice !== p.compareAtPrice) load();
  }, [liveP && liveP.title, liveP && liveP.price, liveP && liveP.compareAtPrice, data, load]);

  if (err) return (
    <main className="container" style={{ padding: '80px var(--gutter)' }}>
      <div className="empty-state"><p style={{ fontWeight: 700, color: 'var(--ink)' }}>{err}</p><Link to="/browse" className="btn btn-mint btn-sm" style={{ marginTop: 14 }}>Back to catalog</Link></div>
    </main>
  );
  if (!data) return <main className="container" style={{ padding: '80px var(--gutter)', color: 'var(--muted)' }}>Loading product…</main>;

  const p = data.product;
  const off = pctOff(p.price, p.compareAtPrice);
  const isSaved = saved.includes(p.id);

  return (
    <main className="container" style={{ padding: '34px var(--gutter) 60px' }}>
      <div className="detail-layout">
        <div className="detail-img"><img src={p.images[0]} alt={p.title} /></div>
        <div className="detail-info">
          <h1>{p.title}</h1>
          <p className="seller">
            by {p.storeUsername ? <Link to={`/creator/${p.storeUsername}`}>{p.sellerName}</Link> : <b>{p.sellerName}</b>}
            {' · '}in <Link to={`/browse?category=${p.categorySlug}`} style={{ textTransform: 'capitalize' }}>{p.categorySlug.replace(/-/g, ' ')}</Link>
          </p>
          {p.reviewStats && (
            <div className="pcard-stars" style={{ marginBottom: 8 }}>
              <span className="stars" style={{ color: 'var(--star-500)' }}>{'★'.repeat(Math.round(p.reviewStats.avg))}</span>
              <span>{p.reviewStats.avg} · {p.reviewStats.count} verified {p.reviewStats.count === 1 ? 'review' : 'reviews'}</span>
            </div>
          )}
          <div className="detail-price">
            <span className="now">{money(p.price)}</span>
            {p.compareAtPrice && <span className="was">{money(p.compareAtPrice)}</span>}
            {off && <span className="off">{off}% Off</span>}
          </div>
          <p className="detail-desc">{p.description}</p>
          <div className="detail-cta">
            <button className="btn btn-green" onClick={() => { add(p.id); setAdded(true); setTimeout(() => setAdded(false), 1500); }}>
              {added ? 'Added to cart ✓' : 'Add to cart'}
            </button>
            <button className="btn btn-teal" onClick={() => { add(p.id); navigate('/checkout'); }}>Buy now</button>
            <button className={'pcard-heart' + (isSaved ? ' saved' : '')} style={{ position: 'static', width: 44, height: 44 }} onClick={() => toggleSaved(p.id)} aria-label="Save">
              <Heart size={18} fill={isSaved ? 'currentColor' : 'none'} />
            </button>
          </div>
          <div className="detail-meta">
            <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}><FileDown size={15} /> Instant download{p.fileName ? ` — ${p.fileName}` : ''}</span>
            <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}><ShieldCheck size={15} /> Files unlock automatically once payment is confirmed by the payment provider</span>
            <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}><Zap size={15} /> Delivered to {user ? user.email : 'your email'} — keep your order code for access</span>
          </div>
          {p.reviews && p.reviews.length > 0 && (
            <div className="review-box">
              <b>Recent verified reviews</b>
              {p.reviews.map(r => <p key={r.id} style={{ marginTop: 8 }}>“{r.body}” — {r.authorName}</p>)}
            </div>
          )}
          {(!p.reviews || p.reviews.length === 0) && (
            <div className="review-box">
              No verified reviews yet. Reviews can only be written by customers whose paid order included this product.
            </div>
          )}
        </div>
      </div>

      {data.related.length > 0 && (
        <section className="section">
          <div className="section-head"><h2>More in this category</h2></div>
          <div className="product-grid">
            {data.related.map(rp => <ProductCard key={rp.id} p={rp} />)}
          </div>
        </section>
      )}
    </main>
  );
}
