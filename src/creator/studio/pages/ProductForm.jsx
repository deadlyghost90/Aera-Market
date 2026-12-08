import React, { useEffect, useMemo, useState } from 'react';
import { Link, useRouter } from '../../../lib/router.jsx';
import { useStudio } from '../StudioApp.jsx';
import { useStudioProducts, useLedger, b2Upload, b2Remove, publishToMarketplace } from '../data.js';
import { X, ImageIcon, Plus, Save, UploadCloud, FileUp, Loader2, AlertTriangle } from 'lucide-react';

/* Add / Edit Product — layout follows the "Add Product" reference:
   Basic Details + Pricing + Inventory on the left, Upload Product Image +
   Categories + tags on the right. The deliverable file and every image go
   straight to Backblaze B2 with an API-issued ticket (never through /api). */

const ACCENTS = ['#3f9d6e', '#e57373', '#a7c4b5', '#f2d57e', '#2f4038'];

export default function ProductForm({ productId }) {
  const { fbu, profile, config, navigate, ledger } = useStudio();
  const { products, addProduct, updateProduct, denied } = useStudioProducts(fbu && fbu.uid);
  const editing = useMemo(() => products.find(p => p.id === productId), [products, productId]);
  const { reload: reloadLedger } = useLedger(Boolean(fbu && ledger));

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [compareAt, setCompareAt] = useState('');
  const [taxIncluded, setTaxIncluded] = useState('yes');
  const [stock, setStock] = useState('');
  const [unlimited, setUnlimited] = useState(true);
  const [stockStatus, setStockStatus] = useState('In Stock');
  const [featured, setFeatured] = useState(false);
  const [categorySlug, setCategorySlug] = useState('');
  const [tags, setTags] = useState('');
  const [accent, setAccent] = useState(ACCENTS[0]);
  const [images, setImages] = useState([]);       // [{key,url,name,...}]
  const [file, setFile] = useState(null);         // deliverable meta
  const [cats, setCats] = useState([]);
  const [busy, setBusy] = useState(null);         // 'img' | 'file' | 'save' | 'publish'
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    fetch('/api/catalog').then(r => r.json()).then(d => setCats(d.categories || [])).catch(() => {});
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (editing && !hydrated) {
      setTitle(editing.title || '');
      setDescription(editing.description || '');
      setPrice(editing.price != null ? String(editing.price) : '');
      setCompareAt(editing.compareAtPrice != null ? String(editing.compareAtPrice) : '');
      setTaxIncluded(editing.taxIncluded || 'yes');
      setStock(editing.stock != null ? String(editing.stock) : '');
      setUnlimited(editing.unlimited !== false);
      setStockStatus(editing.stockStatus || 'In Stock');
      setFeatured(!!editing.featured);
      setCategorySlug(editing.categorySlug || '');
      setTags(Array.isArray(editing.tags) ? editing.tags.join(', ') : (editing.tags || ''));
      setAccent(editing.accent || ACCENTS[0]);
      setImages(editing.images || []);
      setFile(editing.file || null);
      setHydrated(true);
    }
    if (!productId) setHydrated(true);
  }, [editing, productId, hydrated]);

  const payload = () => ({
    title: title.trim(),
    description: description.trim(),
    price: Number(price),
    compareAtPrice: compareAt ? Number(compareAt) : null,
    taxIncluded, stock: unlimited ? null : Number(stock || 0), unlimited, stockStatus,
    featured, categorySlug,
    tags: tags.split(',').map(t => t.trim()).filter(Boolean).slice(0, 8),
    accent,
    images: images.map(i => i.url),
    imageFiles: images,
    file
  });

  const validate = () => {
    if (!title.trim() || title.trim().length < 3) return 'Product name is required (3+ characters).';
    if (!(Number(price) > 0)) return 'Set a product price greater than zero.';
    if (!categorySlug) return 'Choose a product category.';
    return null;
  };

  const save = async (publishAfter, status) => {
    const v = validate(); if (v) { setError(v); return; }
    setError(null); setBusy(publishAfter ? 'publish' : 'save');
    try {
      let id = productId;
      if (id) await updateProduct(id, { ...payload(), status: publishAfter ? 'published' : status });
      else id = await addProduct({ ...payload(), status: publishAfter ? 'published' : status });
      if (publishAfter) {
        const doc0 = { id, ...payload(), status: 'published' };
        await publishToMarketplace(doc0);
        await updateProduct(id, { publishedAt: new Date().toISOString() });
        reloadLedger();
      }
      navigate('/studio/products');
    } catch (e) {
      setError(e.message);
    } finally { setBusy(null); }
  };

  const uploadImage = async fileList => {
    const list = [...fileList].filter(f => f.type.startsWith('image/')).slice(0, 6 - images.length);
    if (!list.length) return;
    setError(null);
    for (const f of list) {
      setBusy('img'); setProgress(0);
      try {
        const meta = await b2Upload(f, 'image', setProgress);
        setImages(cur => [...cur, meta].slice(0, 6));
      } catch (e) { setError(e.message); break; }
    }
    setBusy(null); setProgress(0);
  };

  const uploadFile = async f => {
    if (!f) return;
    setError(null); setBusy('file'); setProgress(0);
    try {
      const meta = await b2Upload(f, 'file', setProgress);
      setFile(meta);
    } catch (e) { setError(e.message); }
    finally { setBusy(null); setProgress(0); }
  };

  const removeImage = async i => {
    await b2Remove(i);
    setImages(cur => cur.filter(x => x.key !== i.key));
  };

  const b2Ready = config && config.b2 && config.b2.enabled;
  const storeLive = profile.profile && profile.profile.handle;

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18, flexWrap: 'wrap' }}>
        <h2 style={{ font: '700 20px Lato', color: 'var(--sd-ink)', margin: 0 }}>{productId ? 'Edit Product' : 'Add New Product'}</h2>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 10 }}>
          <button className="sd-btn sd-btn-outline" disabled={!!busy || denied} onClick={() => save(false, 'draft')}>
            <Save size={15} /> {busy === 'save' ? 'Saving…' : 'Save to draft'}
          </button>
          <button className="sd-btn sd-btn-primary" disabled={!!busy || denied} onClick={() => save(true)}>
            {busy === 'publish' ? <Loader2 size={15} className="spin" /> : <UploadCloud size={15} />}
            {busy === 'publish' ? 'Publishing…' : 'Publish Product'}
          </button>
        </div>
      </div>

      {error && <div className="sd-banner err"><AlertTriangle size={16} /> {error}</div>}
      {!b2Ready && <div className="sd-banner warn"><AlertTriangle size={16} /> Backblaze B2 is not configured on the server yet — image and file uploads are disabled until <code>B2_APPLICATION_KEY</code> is set (see docs/CREATORS.md).</div>}
      {denied && <div className="sd-banner info"><AlertTriangle size={16} /> Firestore rules are not deployed yet — saving needs them (see docs/CREATORS.md).</div>}
      {!storeLive && <div className="sd-banner info"><AlertTriangle size={16} /> Publishing to the marketplace needs your store handle — set it in <Link to="/studio/settings" style={{ fontWeight: 700 }}>Settings</Link> first. You can still save drafts.</div>}

      <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 1fr', gap: 18, alignItems: 'start' }} className="sd-form-grid">
        {/* ------------------------------ Left ------------------------------ */}
        <div style={{ display: 'grid', gap: 18 }}>
          <div className="sd-card sd-card-pad">
            <div className="sd-card-head"><h2>Basic Details</h2></div>
            <label className="sd-field"><span>Product Name</span>
              <input className="sd-input" value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Nova Admin Dashboard Template" />
            </label>
            <label className="sd-field"><span>Product Description</span>
              <textarea className="sd-textarea" value={description} onChange={e => setDescription(e.target.value)} placeholder="What is inside, who it is for, what buyers get…" />
            </label>
          </div>

          <div className="sd-card sd-card-pad">
            <div className="sd-card-head"><h2>Pricing</h2></div>
            <label className="sd-field"><span>Product Price (USD)</span>
              <input className="sd-input" type="number" min="0" step="0.01" value={price} onChange={e => setPrice(e.target.value)} placeholder="49.99" />
            </label>
            <div className="sd-row">
              <label className="sd-field"><span>Discounted Price <small style={{ color: 'var(--sd-muted)' }}>(optional)</small></span>
                <input className="sd-input" type="number" min="0" step="0.01" value={compareAt} onChange={e => setCompareAt(e.target.value)} placeholder="29.99" />
              </label>
              <div className="sd-field"><span>Tax Included</span>
                <div style={{ display: 'flex', gap: 22, paddingTop: 10 }}>
                  <label className="sd-radio"><input type="radio" name="tax" checked={taxIncluded === 'yes'} onChange={() => setTaxIncluded('yes')} /> Yes</label>
                  <label className="sd-radio"><input type="radio" name="tax" checked={taxIncluded === 'no'} onChange={() => setTaxIncluded('no')} /> No</label>
                </div>
              </div>
            </div>
          </div>

          <div className="sd-card sd-card-pad">
            <div className="sd-card-head"><h2>Inventory</h2></div>
            <div className="sd-row">
              <label className="sd-field"><span>Stock Quantity</span>
                <input className="sd-input" value={unlimited ? 'Unlimited' : stock} disabled={unlimited} onChange={e => setStock(e.target.value)} placeholder="Unlimited" />
              </label>
              <label className="sd-field"><span>Stock Status</span>
                <select className="sd-select" value={stockStatus} onChange={e => setStockStatus(e.target.value)}>
                  <option>In Stock</option><option>Out of Stock</option>
                </select>
              </label>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 2 }}>
              <span className="sd-switch"><input type="checkbox" checked={unlimited} onChange={e => setUnlimited(e.target.checked)} aria-label="Unlimited stock" /><span className="tr" /></span>
              <span style={{ fontSize: 14 }}>Unlimited</span>
            </div>
            <label className="sd-check" style={{ marginTop: 16 }}>
              <input type="checkbox" checked={featured} onChange={e => setFeatured(e.target.checked)} />
              Highlight this product in a featured section.
            </label>
          </div>

          <div className="sd-card sd-card-pad">
            <div className="sd-card-head"><h2>Product File (deliverable)</h2></div>
            <p style={{ fontSize: 13, color: 'var(--sd-muted)', margin: '0 0 12px' }}>
              The file buyers receive after a confirmed payment. Uploaded directly to Backblaze B2 — delivered automatically, server-side, only for paid orders.
            </p>
            {file ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, border: '1px solid var(--sd-border)', borderRadius: 12, padding: '12px 14px' }}>
                <FileUp size={18} style={{ color: 'var(--sd-green)' }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b style={{ color: 'var(--sd-ink)', fontSize: 14, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{file.name}</b>
                  <small style={{ color: 'var(--sd-muted)' }}>{file.sizeMb} MB · stored on B2 · {file.access} access</small>
                </div>
                <button className="sd-iconbtn danger" onClick={() => { b2Remove(file); setFile(null); }} aria-label="Remove file"><X size={15} /></button>
              </div>
            ) : (
              <label className="sd-drop" style={{ display: 'block' }}>
                <input type="file" style={{ display: 'none' }} disabled={!b2Ready || busy === 'file'} onChange={e => uploadFile(e.target.files[0])} />
                {busy === 'file' ? <Loader2 size={22} style={{ margin: '0 auto 8px' }} /> : <UploadCloud size={22} style={{ margin: '0 auto 8px' }} />}
                <div><b>Choose the product file</b> or drop it here</div>
                <small style={{ display: 'block', marginTop: 4 }}>zip, pdf, epub, mp4, psd, unitypackage… up to 250 MB</small>
              </label>
            )}
            {busy === 'file' && progress > 0 && <div className="sd-prog"><i style={{ width: progress + '%' }} /></div>}
          </div>
        </div>

        {/* ------------------------------ Right ----------------------------- */}
        <div style={{ display: 'grid', gap: 18 }}>
          <div className="sd-card sd-card-pad">
            <div className="sd-card-head"><h2>Upload Product Image</h2></div>
            <label className="sd-drop" style={{ display: 'block' }}>
              <input type="file" accept="image/*" multiple style={{ display: 'none' }} disabled={!b2Ready || busy === 'img'} onChange={e => uploadImage(e.target.files)} />
              {busy === 'img' ? <Loader2 size={22} style={{ margin: '0 auto 8px' }} /> : <ImageIcon size={22} style={{ margin: '0 auto 8px' }} />}
              <div><b>Browse</b> or drop up to 6 images</div>
              <small style={{ display: 'block', marginTop: 4 }}>PNG · JPG · WEBP · SVG — first image becomes the cover</small>
            </label>
            {busy === 'img' && progress > 0 && <div className="sd-prog"><i style={{ width: progress + '%' }} /></div>}
            {images.length > 0 && (
              <div className="sd-thumbs">
                {images.map(img => (
                  <div className="sd-thumb" key={img.key}>
                    <img src={img.url} alt="" />
                    <button className="x" onClick={() => removeImage(img)} aria-label="Remove image"><X size={11} /></button>
                  </div>
                ))}
                {images.length < 6 && (
                  <label className="sd-thumb-add"><input type="file" accept="image/*" style={{ display: 'none' }} disabled={!b2Ready || busy === 'img'} onChange={e => uploadImage(e.target.files)} /><Plus size={16} /></label>
                )}
              </div>
            )}
          </div>

          <div className="sd-card sd-card-pad">
            <div className="sd-card-head"><h2>Categories</h2></div>
            <label className="sd-field"><span>Product Category</span>
              <select className="sd-select" value={categorySlug} onChange={e => setCategorySlug(e.target.value)}>
                <option value="">Select your product category</option>
                {cats.map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}
              </select>
            </label>
            <label className="sd-field" style={{ marginBottom: 0 }}><span>Product Tags</span>
              <input className="sd-input" value={tags} onChange={e => setTags(e.target.value)} placeholder="react, dashboard, template" />
            </label>
          </div>

          <div className="sd-card sd-card-pad">
            <div className="sd-card-head"><h2>Accent Color</h2></div>
            <div style={{ display: 'flex', gap: 12 }}>
              {ACCENTS.map(c => (
                <button key={c} onClick={() => setAccent(c)} aria-label={'Accent ' + c}
                  style={{ width: 42, height: 42, borderRadius: 10, background: c, border: accent === c ? '2.5px solid var(--sd-ink)' : '2.5px solid transparent', boxShadow: accent === c ? '0 4px 12px rgba(23,37,31,.25)' : 'none', cursor: 'pointer' }} />
              ))}
            </div>
          </div>
        </div>
      </div>

      <style>{`@media (max-width: 1080px){ .sd-form-grid{ grid-template-columns: 1fr !important; } }`}</style>
    </div>
  );
}
