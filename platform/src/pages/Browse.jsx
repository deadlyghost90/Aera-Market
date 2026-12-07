import React, { useEffect, useState } from 'react';
import { Link, useRouter } from '../lib/router.jsx';
import ProductCard from '../site/ProductCard.jsx';
import { Search } from 'lucide-react';

export default function Browse() {
  const { search, path } = useRouter();
  const params = new URLSearchParams(search || '');
  const [q, setQ] = useState(params.get('q') || '');
  const [category, setCategory] = useState(params.get('category') || '');
  const [deals, setDeals] = useState(params.get('deals') === '1');
  const [sort, setSort] = useState(params.get('sort') || 'featured');
  const [data, setData] = useState({ categories: [], products: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setQ(params.get('q') || '');
    setCategory(params.get('category') || '');
    setDeals(params.get('deals') === '1');
    setSort(params.get('sort') || 'featured');
  }, [search]);

  useEffect(() => {
    setLoading(true);
    const usp = new URLSearchParams();
    if (q.trim()) usp.set('q', q.trim());
    if (category) usp.set('category', category);
    if (deals) usp.set('deals', '1');
    if (sort) usp.set('sort', sort);
    fetch('/api/products?' + usp.toString()).then(r => r.json()).then(d => { setData(prev => ({ categories: prev.categories, products: d.products || [] })); setLoading(false); })
      .catch(() => setLoading(false));
    if (!data.categories.length) fetch('/api/catalog').then(r => r.json()).then(d => setData(prev => ({ ...prev, categories: d.categories || [] }))).catch(() => {});
  }, [q, category, deals, sort]);

  const title = q ? `Results for “${q}”` : category
    ? (data.categories.find(c => c.slug === category)?.name || 'Catalog')
    : deals ? 'Deals' : 'All products';

  return (
    <main className="container" style={{ padding: '34px var(--gutter) 60px' }}>
      <div className="browse-layout">
        <aside className="filter-card">
          <h4>Categories</h4>
          <button className={'filter-item' + (!category ? ' on' : '')} onClick={() => setCategory('')}>
            All products
          </button>
          {data.categories.map(c => (
            <button key={c.slug} className={'filter-item' + (category === c.slug ? ' on' : '')} onClick={() => setCategory(c.slug)}>
              <span>{c.icon} {c.name}</span>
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
                {loading ? 'Searching…' : `${data.products.length} ${data.products.length === 1 ? 'product' : 'products'}`}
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

          {loading ? (
            <p style={{ color: 'var(--muted)' }}>Loading products…</p>
          ) : data.products.length === 0 ? (
            <div className="empty-state">
              <p style={{ fontWeight: 700, color: 'var(--ink)', marginBottom: 6 }}>No products match your filters.</p>
              <p>Try clearing the search or exploring another category.</p>
            </div>
          ) : (
            <div className="product-grid">
              {data.products.map(p => <ProductCard key={p.id} p={p} />)}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
