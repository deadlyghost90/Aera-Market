import React, { useEffect, useState } from 'react';
import { Link } from '../lib/router.jsx';
import { useCart } from '../lib/index.js';
import ProductCard from '../site/ProductCard.jsx';
import { Heart } from 'lucide-react';

export default function Saved() {
  const { saved } = useCart();
  const [products, setProducts] = useState(null);

  useEffect(() => {
    if (!saved.length) { setProducts([]); return; }
    fetch('/api/products?ids=' + saved.join(',')).then(r => r.json()).then(d => setProducts(d.products || [])).catch(() => setProducts([]));
  }, [saved.join(',')]);

  return (
    <main className="container" style={{ padding: '34px var(--gutter) 60px' }}>
      <div className="section-head">
        <h2>Saved products</h2>
        <Link to="/browse" className="btn btn-outline btn-sm">Continue browsing</Link>
      </div>
      {products === null ? (
        <p style={{ color: 'var(--muted)' }}>Loading…</p>
      ) : products.length === 0 ? (
        <div className="empty-state">
          <Heart size={30} style={{ margin: '0 auto 10px', color: 'var(--green-500)' }} />
          <p>Nothing saved yet. Tap the heart on any product to keep it here.</p>
          <Link to="/browse" className="btn btn-mint btn-sm" style={{ marginTop: 14 }}>Explore products</Link>
        </div>
      ) : (
        <div className="product-grid">
          {products.map(p => <ProductCard key={p.id} p={p} />)}
        </div>
      )}
    </main>
  );
}
