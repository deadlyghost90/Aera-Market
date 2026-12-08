import React, { useEffect, useMemo, useState } from 'react';
import { Link } from '../../../lib/router.jsx';
import { useStudio } from '../StudioApp.jsx';
import { useStudioProducts, publishToMarketplace } from '../data.js';
import { money } from '../../../lib/format.js';
import { Plus, Pencil, Trash2, UploadCloud, Search, Package, Globe } from 'lucide-react';

/* Product List — studio catalog from Firestore (the creator's own products),
   with publish-to-marketplace actions. Real documents only. */

export default function Products() {
  const { fbu, navigate } = useStudio();
  const { products, denied, loaded, updateProduct, removeProduct } = useStudioProducts(fbu && fbu.uid);
  const [tab, setTab] = useState('all');
  const [q, setQ] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    const onSearch = e => { setQ(e.detail || ''); setTab('all'); };
    window.addEventListener('studio-search', onSearch);
    return () => window.removeEventListener('studio-search', onSearch);
  }, []);

  const filtered = useMemo(() => products.filter(p => {
    if (tab === 'published' && p.status !== 'published') return false;
    if (tab === 'draft' && p.status !== 'draft') return false;
    if (tab === 'sale' && !(p.compareAtPrice && p.compareAtPrice > p.price)) return false;
    if (q && !(p.title || '').toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  }), [products, tab, q]);

  const publish = async p => {
    setBusyId(p.id); setMsg(null);
    try {
      await publishToMarketplace(p);
      await updateProduct(p.id, { status: 'published', publishedAt: new Date().toISOString() });
      setMsg({ ok: true, text: `"${p.title}" is live on the marketplace.` });
    } catch (e) {
      setMsg({ ok: false, text: e.message });
    } finally { setBusyId(null); }
  };

  const unpublish = async p => {
    setBusyId(p.id); setMsg(null);
    try {
      // The catalog copy is removed by the admin API only if it exists — the
      // studio marks the Firestore doc as draft either way.
      await updateProduct(p.id, { status: 'draft' });
      setMsg({ ok: true, text: `"${p.title}" was unpublished from your studio catalog.` });
    } finally { setBusyId(null); }
  };

  const del = async p => {
    if (!window.confirm(`Delete "${p.title}" from your studio? The marketplace listing (if published) is managed from the admin panel.`)) return;
    setBusyId(p.id);
    try { await removeProduct(p.id); } finally { setBusyId(null); }
  };

  const counts = {
    all: products.length,
    published: products.filter(p => p.status === 'published').length,
    draft: products.filter(p => p.status === 'draft').length,
    sale: products.filter(p => p.compareAtPrice && p.compareAtPrice > p.price).length
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 18, flexWrap: 'wrap' }}>
        <span className="sd-tabs">
          {[['all', `All (${counts.all})`], ['published', `Published (${counts.published})`], ['draft', `Drafts (${counts.draft})`], ['sale', `On Sale (${counts.sale})`]].map(([k, label]) => (
            <button key={k} className={'sd-tab' + (tab === k ? ' active' : '')} onClick={() => setTab(k)}>{label}</button>
          ))}
        </span>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 12, alignItems: 'center' }}>
          <div className="sd-search" style={{ width: 240, margin: 0 }}>
            <Search size={15} />
            <input placeholder="Search your product" value={q} onChange={e => setQ(e.target.value)} />
          </div>
          <Link to="/studio/products/new" className="sd-btn sd-btn-primary"><Plus size={15} /> Add Product</Link>
        </div>
      </div>

      {msg && <div className={'sd-banner ' + (msg.ok ? 'info' : 'err')}>{msg.text}</div>}

      <div className="sd-card" style={{ padding: 18 }}>
        {denied ? (
          <div className="sd-banner info">Firestore rules are not deployed yet — deploy <code>firebase/firestore.rules</code> to enable your product catalog. See <code>docs/CREATORS.md</code>.</div>
        ) : loaded && filtered.length === 0 ? (
          <div className="sd-empty">
            <Package size={34} strokeWidth={1.6} style={{ marginBottom: 10, color: 'var(--sd-muted)' }} />
            <div className="big">{products.length === 0 ? 'No products yet' : 'Nothing matches this filter'}</div>
            {products.length === 0 && <p style={{ margin: '6px 0 16px' }}>Create your first digital product — upload the file, add cover images and set a price.</p>}
            {products.length === 0 && <Link to="/studio/products/new" className="sd-btn sd-btn-primary" style={{ display: 'inline-flex' }}><Plus size={15} /> Add your first product</Link>}
          </div>
        ) : (
          <div className="sd-table-wrap">
            <table className="sd-table">
              <thead>
                <tr><th>No.</th><th>Product</th><th>Price</th><th>Status</th><th>Created</th><th style={{ width: 130 }}>Action</th></tr>
              </thead>
              <tbody>
                {filtered.map((p, i) => (
                  <tr key={p.id}>
                    <td>{i + 1}</td>
                    <td>
                      <div className="prod">
                        {p.images && p.images[0] ? <img src={p.images[0]} alt="" /> : <span className="ph"><Package size={16} /></span>}
                        <b>{p.title}</b>
                      </div>
                    </td>
                    <td>
                      <b style={{ color: 'var(--sd-ink)' }}>{money(Math.round(Number(p.price || 0) * 100))}</b>
                      {p.compareAtPrice && p.compareAtPrice > p.price && <span style={{ marginLeft: 8, color: 'var(--sd-muted)', textDecoration: 'line-through', fontSize: 12.5 }}>{money(Math.round(p.compareAtPrice * 100))}</span>}
                    </td>
                    <td>
                      <span className={'st ' + (p.status === 'published' ? 'green' : 'amber')}>
                        <span className="dt" />{p.status === 'published' ? 'Published' : 'Draft'}
                      </span>
                    </td>
                    <td>{p.createdAt ? new Date(p.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 8 }}>
                        {p.status !== 'published'
                          ? <button className="sd-iconbtn" title="Publish to marketplace" disabled={busyId === p.id} onClick={() => publish(p)}><UploadCloud size={15} /></button>
                          : <button className="sd-iconbtn" title="Unpublish (draft)" disabled={busyId === p.id} onClick={() => unpublish(p)}><Globe size={15} /></button>}
                        <button className="sd-iconbtn" title="Edit" onClick={() => navigate(`/studio/products/${p.id}/edit`)}><Pencil size={15} /></button>
                        <button className="sd-iconbtn danger" title="Delete" disabled={busyId === p.id} onClick={() => del(p)}><Trash2 size={15} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
