import React, { useState } from 'react';
import { Link, useRouter } from '../lib/router.jsx';
import { useCart } from '../lib/index.js';
import { money, pctOff } from '../lib/format.js';
import { Heart, Check } from 'lucide-react';

export default function ProductCard({ p, showSeller = true }) {
  const { add, saved, toggleSaved } = useCart();
  const { navigate } = useRouter();
  const [added, setAdded] = useState(false);
  const isSaved = saved.includes(p.id);
  const off = pctOff(p.price, p.compareAtPrice);
  const stars = p.reviewStats ? '★'.repeat(Math.round(p.reviewStats.avg)) + '☆'.repeat(5 - Math.round(p.reviewStats.avg)) : null;

  const addToCart = () => {
    add(p.id, 1);
    setAdded(true);
    setTimeout(() => setAdded(false), 1400);
  };

  return (
    <article className="pcard">
      <Link to={`/product/${p.slug}`} className="pcard-img" aria-label={p.title}>
        <img src={p.images[0]} alt={p.title} loading="lazy" />
      </Link>
      <button
        className={'pcard-heart' + (isSaved ? ' saved' : '')}
        onClick={() => toggleSaved(p.id)}
        title={isSaved ? 'Remove from saved' : 'Save for later'}
        aria-label={isSaved ? 'Remove from saved' : 'Save for later'}>
        <Heart size={15} fill={isSaved ? 'currentColor' : 'none'} />
      </button>
      <h3><Link to={`/product/${p.slug}`}>{p.title}</Link></h3>
      <p className="desc">{p.description}</p>
      {stars && (
        <div className="pcard-stars">
          <span className="stars" aria-label={`${p.reviewStats.avg} out of 5`}>{stars}</span>
          <span>({p.reviewStats.count} {p.reviewStats.count === 1 ? 'review' : 'reviews'})</span>
        </div>
      )}
      <div className="pcard-price">
        <span className="now">{money(p.price)}</span>
        {p.compareAtPrice && <span className="was">{money(p.compareAtPrice)}</span>}
        {off && <span className="off">{off}% Off</span>}
      </div>
      {showSeller && p.storeUsername && (
        <div className="pcard-seller">by <Link to={`/creator/${p.storeUsername}`}>{p.sellerName}</Link></div>
      )}
      <div className="pcard-actions">
        <Link to={`/product/${p.slug}`} className="view">View Details</Link>
        <button className="btn btn-green btn-sm" onClick={addToCart}>
          {added ? <><Check size={14} /> Added</> : 'Add to cart'}
        </button>
      </div>
    </article>
  );
}
