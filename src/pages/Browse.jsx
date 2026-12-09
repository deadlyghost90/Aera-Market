import React, { useEffect, useMemo, useState } from 'react';
import ProductCard from '../site/ProductCard.jsx';
import { useMarketLive } from '../lib/live.jsx';
import { CatIcon } from '../lib/catIcons.jsx';
import { Link, useRouter } from '../lib/router.jsx';
import { Search } from 'lucide-react';

/* Browse — filters run against the shared realtime snapshot, so new products,
   price changes and unpublishes reflect here instantly (no refresh). */
export default function Browse() {
  const { search } = useRouter();
  const params = new URLSearchParams(search || '');
  const { products, categories, ts } = useMarketLive();
  const [q, setQ] = useState(params.get('q') || '');
  const [category, setCategory] = useState(params.get('category') || '');
  const [deals, setDeals] = useState(params.get('deals') === '1');
  const [sort, setSort] = useState(params.get('sort') || 'featured');

  useEffect(() => {
    setQ(params.get('q') || '');
    setCategory(params.get('category') || '');
    setDeals(params.get('deals') === '1');
    setSort(params.get('sort') || 'featured');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const filtered = useMemo(() => {
    let items = products;
    if (q.trim()) {
      const needle = q.trim().toLowerCase();
      items = items.filter(p => (p.title + ' ' + p.description + ' ' + p.sellerName).toLowerCase().includes(needle));
    }
    if (category) items = items.filter(p => p.categorySlug === category);
    if (deals) items = items.filter(p => p.compareAtPrice && p.compareAtPrice > p.price);
    const sorted = [...items];
    if (sort === 'price-asc') sorted.sort((a, b) => a.price - b.price);
    else if (sort === 'price-desc') sorted.sort((b, a) => a.price - b.price);
    else if (sort === 'newest') sorted.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    else sorted.sort((a, b) => (b.featured - a.featured) || (b.downloads - a.downloads) || (new Date(b.createdAt) - new Date(a.createdAt)));
    return sorted;
  }, [products, q, category, deals, sort]);

  const title = q ? `Results for “${q}”` : category
    ? (categories.find(c => c.slug === category)?.name || 'Catalog')
    : deals ? 'Deals' : 'All products';

  return (
    <main className="container" style={{ padding: '34px var(--gutter) 60px' }}>
      <div className="browse-layout">
        <aside className="filter-card">
          <h4>Categories</h4>
          <button className={'filter-item' + (!category ? ' on' : '')} onClick={() => setCategory('')}>
            All products
          </button>
          {categories.map(c => (
            <button key={c.slug} className={'filter-item' + (category === c.slug ? ' on' : '')} onClick={() => setCategory(c.slug)}>
              <span className="filter-cat"><CatIcon slug={c.slug} size={15} /> {c.name}</span>
            </button>
          ))}
          <h4>Offers</h4>
          <button className={'filter-item' + (deals ? ' on' : '')} onClick={() => setDeals(!deals)}>
            <span>Discounted only</span>
          </button>
        </aside>

        <section>
          <div className="browse-toolbar">
            <div>
              <h1 style={{ font: '700 26px var(--font)', color: 'var(--ink)' }}>{title}</h1>
              <p style={{ color: 'var(--muted)', fontSize: 13, marginTop: 4 }}>
                {ts === 0 ? 'Connecting…' : `${filtered.length} ${filtered.length === 1 ? 'product' : 'products'} · live catalog`}
              </p>
            </div>
            <div className="sortsel">
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <Search size={15} />
                <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search catalog"
                  style={{ border: '1px solid var(--line)', borderRadius: 200, padding: '8px 16px', outlineColor: 'var(--green-500)', width: 'min(220px, 46vw)', minWidth: 120 }} />
              </label>
              <select value={sort} onChange={e => setSort(e.target.value)} aria-label="Sort products">
                <option value="featured">Featured</option>
                <option value="newest">Newest</option>
                <option value="price-asc">Price: low to high</option>
                <option value="price-desc">Price: high to low</option>
              </select>
            </div>
          </div>

          {ts === 0 ? (
            <p style={{ color: 'var(--muted)' }}>Loading products…</p>
          ) : filtered.length === 0 ? (
            <div className="empty-state">
              <p style={{ fontWeight: 700, color: 'var(--ink)', marginBottom: 6 }}>No products match your filters.</p>
              <p>Try clearing the search or exploring another category.</p>
            </div>
          ) : (
            <div className="product-grid">
              {filtered.map(p => <ProductCard key={p.id} p={p} />)}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
