import React, { useEffect, useRef, useState } from 'react';
import { Link, useRouter } from '../lib/router.jsx';
import { api, useAuth } from '../lib/index.js';
import { money, shortDate } from '../lib/format.js';
import { UploadCloud, Plus, Store, LogOut, Wallet, RefreshCw } from 'lucide-react';

export default function CreatorDashboard() {
  const { user, store: myStore, refresh, signOut } = useAuth();
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [msg, setMsg] = useState(null);
  const [error, setError] = useState(null);
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState({ title: '', price: '', compareAtPrice: '', categorySlug: '', description: '', coverImage: '' });
  const [file, setFile] = useState(null);
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);

  const load = () => { api.get('/api/creator/dashboard').then(setData).catch(e => setError(e.message)); };
  useEffect(() => {
    if (!user) { navigate('/creator/login'); return; }
    load();
    fetch('/api/catalog').then(r => r.json()).then(d => setCategories(d.categories || [])).catch(() => {});
  }, [user]);

  if (!user) return null;
  if (error) return <main className="container" style={{ padding: 60 }}><div className="form-error">{error}</div></main>;
  if (!data) return <main className="container" style={{ padding: 60, color: 'var(--muted)' }}>Loading dashboard…</main>;

  const { store, stats, products, payouts } = data;

  const createProduct = async e => {
    e.preventDefault();
    setError(null); setBusy(true);
    try {
      if (!file) throw new Error('Attach the deliverable file customers will download.');
      const b64 = await new Promise((resolve, reject) => {
        const fr = new FileReader();
        fr.onload = () => resolve(String(fr.result).split(',')[1]);
        fr.onerror = reject;
        fr.readAsDataURL(file);
      });
      await api.post('/api/creator/products', {
        ...form,
        price: form.price, compareAtPrice: form.compareAtPrice || null,
        fileName: file.name, fileB64: b64, status: 'published'
      });
      setForm({ title: '', price: '', compareAtPrice: '', categorySlug: '', description: '', coverImage: '' });
      setFile(null);
      setShowForm(false);
      setMsg({ ok: true, text: 'Product published. It is live in the catalog now.' });
      load();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  const toggle = async p => {
    await api.patch(`/api/creator/products/${p.id}`, { status: p.status === 'published' ? 'draft' : 'published' });
    load();
  };

  const requestPayout = async () => {
    setError(null);
    try {
      const res = await api.post('/api/creator/payouts', {});
      setMsg({ ok: true, text: `Payout of ${money(res.payout.amount)} requested — it will show as “requested” until processed.` });
      load();
    } catch (err) { setError(err.message); }
  };

  return (
    <main className="container" style={{ padding: '34px var(--gutter) 80px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
        <div>
          <span className="eyebrow">Creator dashboard</span>
          <h1 style={{ font: '700 28px var(--font)', color: 'var(--ink)', marginTop: 8 }}>
            {store && store.displayName ? store.displayName : user.name}
            {store && store.username && <span style={{ color: 'var(--muted)', fontWeight: 400, fontSize: 16 }}> · /creator/{store.username}</span>}
          </h1>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {store && store.username && <Link to={`/creator/${store.username}`} className="btn btn-outline btn-sm"><Store size={15} /> View storefront</Link>}
          <button className="btn btn-outline btn-sm" onClick={async () => { await signOut(); navigate('/'); }}><LogOut size={15} /> Sign out</button>
        </div>
      </div>

      {msg && <div className="form-note" style={{ marginBottom: 14 }}>{msg.text}</div>}
      {error && <div className="form-error" style={{ marginBottom: 14 }}>{error}</div>}
      {!store || !store.username ? (
        <div className="form-note" style={{ marginBottom: 14 }}>
          Your store identity is incomplete — <Link to="/creator/onboarding" style={{ fontWeight: 700 }}>finish onboarding</Link> to pick a handle and go live.
        </div>
      ) : null}

      <div className="dash-stats">
        <div className="stat-card"><small>Products</small><b>{stats.products}</b></div>
        <div className="stat-card"><small>Published</small><b>{stats.published}</b></div>
        <div className="stat-card"><small>Confirmed sales</small><b>{stats.salesOrders}</b></div>
        <div className="stat-card"><small>Revenue (paid)</small><b className="mint">{money(stats.revenue)}</b></div>
        <div className="stat-card"><small>Available for payout</small><b className="mint">{money(stats.available)}</b></div>
        <div className="stat-card"><small>Downloads granted</small><b>{stats.downloads}</b></div>
      </div>

      <div className="dash-grid">
        <div className="panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <h3 style={{ marginBottom: 0 }}>Your products</h3>
            <button className="btn btn-green btn-sm" onClick={() => setShowForm(!showForm)}><Plus size={15} /> New product</button>
          </div>

          {showForm && (
            <form onSubmit={createProduct} style={{ border: '1px dashed var(--line)', borderRadius: 12, padding: 18, margin: '14px 0' }}>
              <label className="field">Title<input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} required placeholder="Product title" /></label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <label className="field">Category
                  <select value={form.categorySlug} onChange={e => setForm({ ...form, categorySlug: e.target.value })} required>
                    <option value="">Select…</option>
                    {categories.map(c => <option key={c.slug} value={c.slug}>{c.icon} {c.name}</option>)}
                  </select>
                </label>
                <label className="field">Price USD<input type="number" min="1" step="0.01" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} required /></label>
              </div>
              <label className="field">Description<textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <label className="field">Cover image URL<input value={form.coverImage} onChange={e => setForm({ ...form, coverImage: e.target.value })} placeholder="https://…" /></label>
                <label className="field">Deliverable file
                  <button type="button" className="btn btn-outline btn-sm" style={{ width: '100%', justifyContent: 'flex-start' }} onClick={() => fileRef.current.click()}>
                    <UploadCloud size={15} /> {file ? file.name : 'Choose file'}
                  </button>
                  <input ref={fileRef} type="file" hidden onChange={e => setFile(e.target.files[0] || null)} />
                </label>
              </div>
              <button className="btn btn-green" disabled={busy}>{busy ? 'Publishing…' : 'Publish product'}</button>
            </form>
          )}

          {products.length === 0 && <div className="empty-state">No products yet — publish your first one above.</div>}
          {products.map(p => (
            <div className="plist-row" key={p.id}>
              {p.images[0]
                ? <img src={p.images[0]} alt={p.title} />
                : <div style={{ width: 56, height: 56, borderRadius: 8, background: 'var(--mint-100)', display: 'grid', placeItems: 'center', color: 'var(--muted)' }}>—</div>}
              <div>
                <b>{p.title}</b>
                <small>{money(p.price)}{p.compareAtPrice ? ` · compare ${money(p.compareAtPrice)}` : ''} · {p.downloads} downloads · created {shortDate(p.createdAt)}</small>
              </div>
              <Link className="mini-link" to={`/product/${p.slug}`}>view</Link>
              <button className={'pub-toggle ' + (p.status === 'published' ? 'on' : 'off')} onClick={() => toggle(p)}>
                {p.status === 'published' ? 'Published' : 'Draft'}
              </button>
            </div>
          ))}
        </div>

        <div style={{ display: 'grid', gap: 22 }}>
          <div className="payout-box">
            <small>Available balance</small>
            <div className="amt">{money(stats.available)}</div>
            <button className="btn btn-mint" style={{ width: '100%' }} onClick={requestPayout}><Wallet size={16} /> Request payout</button>
            <p style={{ fontSize: 12, color: 'rgba(255,255,255,.65)', marginTop: 12, lineHeight: 1.5 }}>
              Payouts transfer via your chosen method once the platform's payment provider keys are configured.
              Requests are recorded and processed in order — never silently auto-approved.
            </p>
            {payouts.length > 0 && (
              <div style={{ marginTop: 14 }}>
                {payouts.map(p => (
                  <div className="payout-row" key={p.id}>
                    <span>{shortDate(p.createdAt)}</span>
                    <span>{money(p.amount)}</span>
                    <b style={{ textTransform: 'capitalize' }}>{p.status}</b>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="panel">
            <h3>Store settings</h3>
            <p style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.6 }}>
              Handle <b style={{ color: 'var(--ink)' }}>{store && store.username ? '@' + store.username : '— not set —'}</b><br />
              Status <b style={{ color: 'var(--ink)' }}>{store && store.status === 'live' ? 'Live' : 'Draft'}</b><br />
              Payout method <b style={{ textTransform: 'capitalize', color: 'var(--ink)' }}>{(store && store.payoutMethod) || 'not set'}</b>
            </p>
            <Link to="/creator/onboarding" className="btn btn-outline btn-sm" style={{ marginTop: 8 }}><RefreshCw size={14} /> Update settings</Link>
          </div>
        </div>
      </div>
    </main>
  );
}
