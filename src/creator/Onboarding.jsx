import React, { useEffect, useRef, useState } from 'react';
import { Link, useRouter } from '../lib/router.jsx';
import { api, useAuth } from '../lib/index.js';
import { ArrowLeft, ArrowRight, UploadCloud, Check } from 'lucide-react';

const STEPS = ['Profile', 'Store identity', 'Payouts', 'First product'];

export default function Onboarding() {
  const { user, store: myStore, refresh } = useAuth();
  const { navigate } = useRouter();
  const [step, setStep] = useState(0);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(null); // null=idle, true=available, false=taken

  const [profile, setProfile] = useState({ displayName: user ? user.name : '', bio: '' });
  const [identity, setIdentity] = useState({ displayName: user ? user.name : '', username: '' });
  const [payout, setPayout] = useState({ payoutEmail: user ? user.email : '', payoutMethod: 'bank_transfer' });
  const [product, setProduct] = useState({ title: '', price: '', compareAtPrice: '', categorySlug: '', description: '', coverImage: '' });
  const [file, setFile] = useState(null);
  const [categories, setCategories] = useState([]);
  const fileRef = useRef(null);

  useEffect(() => {
    if (!user) { navigate('/creator/login'); return; }
    if (myStore && myStore.status === 'live') { navigate('/creator/dashboard'); return; }
    fetch('/api/catalog').then(r => r.json()).then(d => setCategories(d.categories || [])).catch(() => {});
  }, [user, myStore]);

  if (!user) return null;

  const checkHandle = async () => {
    const u = identity.username.trim().toLowerCase();
    setChecking(null);
    if (u.length < 3) return;
    try {
      const res = await fetch(`/api/creator/store/${encodeURIComponent(u)}`);
      setChecking(!res.ok); // 404 = available
    } catch { setChecking(null); }
  };

  const saveStore = async patch => {
    const res = await api.post('/api/creator/store', patch);
    return res.store;
  };

  const next = async () => {
    setError(null); setBusy(true);
    try {
      if (step === 0) {
        await saveStore({ displayName: profile.displayName || user.name, bio: profile.bio });
        setStep(1);
      } else if (step === 1) {
        await saveStore({ displayName: identity.displayName, username: identity.username });
        await refresh();
        setStep(2);
      } else if (step === 2) {
        await saveStore({ payoutEmail: payout.payoutEmail, payoutMethod: payout.payoutMethod });
        setStep(3);
      }
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  const publish = async () => {
    setError(null); setBusy(true);
    try {
      if (!product.title.trim() || !(Number(product.price) > 0) || !product.categorySlug) {
        throw new Error('Title, a price and a category are required to publish.');
      }
      if (!file) throw new Error('Attach the deliverable file customers will download.');
      const b64 = await new Promise((resolve, reject) => {
        const fr = new FileReader();
        fr.onload = () => resolve(String(fr.result).split(',')[1]);
        fr.onerror = reject;
        fr.readAsDataURL(file);
      });
      await api.post('/api/creator/products', {
        title: product.title, description: product.description, price: product.price,
        compareAtPrice: product.compareAtPrice || null, categorySlug: product.categorySlug,
        coverImage: product.coverImage || '', fileName: file.name, fileB64: b64, status: 'published'
      });
      await saveStore({ finish: true });
      await refresh();
      navigate('/creator/dashboard?welcome=1');
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <main className="onb-wrap">
      <span className="eyebrow">Creator onboarding</span>
      <h1 style={{ font: '700 30px var(--font)', color: 'var(--ink)', marginTop: 10 }}>
        {step === 3 ? 'Upload your first product' : `Step ${step + 1} of 4 — ${STEPS[step]}`}
      </h1>
      <div className="onb-progress">
        {STEPS.map((s, i) => (
          <div key={s} className={'dot' + (i <= step ? ' done' : '')}><span>{`0${i + 1} ${s}`}</span></div>
        ))}
      </div>

      {error && <div className="form-error">{error}</div>}

      {step === 0 && (
        <div className="onb-panel">
          <h2>Tell buyers who you are</h2>
          <p className="hint">This appears on your storefront and on every product you sell.</p>
          <label className="field">Display name<input value={profile.displayName} onChange={e => setProfile({ ...profile, displayName: e.target.value })} placeholder="e.g. Pixel Forge Studio" /></label>
          <label className="field">Short bio<textarea value={profile.bio} onChange={e => setProfile({ ...profile, bio: e.target.value })} placeholder="What you make and who it's for." /></label>
          <div className="onb-actions">
            <span />
            <button className="btn btn-green" onClick={next} disabled={busy}>Continue <ArrowRight size={16} /></button>
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="onb-panel">
          <h2>Pick your store identity</h2>
          <p className="hint">Your handle becomes your public URL: aeramarket.app/creator/<b>{identity.username || 'your-handle'}</b></p>
          <label className="field">Store display name<input value={identity.displayName} onChange={e => setIdentity({ ...identity, displayName: e.target.value })} placeholder="Public store name" /></label>
          <label className="field">Store handle
            <span className="handle-input">
              <span className="at">@</span>
              <input value={identity.username} onChange={e => { setIdentity({ ...identity, username: e.target.value.toLowerCase() }); setChecking(null); }}
                onBlur={checkHandle} placeholder="your-handle" />
            </span>
          </label>
          {checking === true && <p className="handle-status ok"><Check size={13} style={{ verticalAlign: -2 }} /> @{identity.username} is available</p>}
          {checking === false && <p className="handle-status bad">That handle is taken — try another.</p>}
          <div className="onb-actions">
            <button className="btn btn-outline" onClick={() => setStep(0)}><ArrowLeft size={16} /> Back</button>
            <button className="btn btn-green" onClick={next} disabled={busy || identity.username.trim().length < 3}>Continue <ArrowRight size={16} /></button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="onb-panel">
          <h2>Payout preferences</h2>
          <p className="hint">Where your settled balance goes when you request a payout.</p>
          <label className="field">Payout email<input type="email" value={payout.payoutEmail} onChange={e => setPayout({ ...payout, payoutEmail: e.target.value })} placeholder="billing@yourstudio.com" /></label>
          <label className="field">Preferred method
            <select value={payout.payoutMethod} onChange={e => setPayout({ ...payout, payoutMethod: e.target.value })}>
              <option value="payoneer">Payoneer (worldwide — local banks, JazzCash in Pakistan)</option>
              <option value="bank_transfer">Bank transfer</option>
              <option value="wise">Wise (where available)</option>
              <option value="jazzcash">JazzCash (Pakistan)</option>
            </select>
          </label>
          <div className="form-note">
            Aera Market pays creators through Payoneer, which supports Pakistan via local banks and JazzCash.
            Your preference is stored now and used the moment payout processing goes live.
          </div>
          <div className="onb-actions">
            <button className="btn btn-outline" onClick={() => setStep(1)}><ArrowLeft size={16} /> Back</button>
            <button className="btn btn-green" onClick={next} disabled={busy}>Continue <ArrowRight size={16} /></button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="onb-panel">
          <h2>Upload your first product</h2>
          <p className="hint">Publishing this product takes your store live instantly.</p>
          <label className="field">Product title<input value={product.title} onChange={e => setProduct({ ...product, title: e.target.value })} placeholder="e.g. Minimal Icon System" /></label>
          <label className="field">Category
            <select value={product.categorySlug} onChange={e => setProduct({ ...product, categorySlug: e.target.value })}>
              <option value="">Select a category</option>
              {categories.map(c => <option key={c.slug} value={c.slug}>{c.icon} {c.name}</option>)}
            </select>
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <label className="field">Price (USD)<input type="number" min="1" step="0.01" value={product.price} onChange={e => setProduct({ ...product, price: e.target.value })} placeholder="19.00" /></label>
            <label className="field">Compare-at price (optional)<input type="number" min="0" step="0.01" value={product.compareAtPrice} onChange={e => setProduct({ ...product, compareAtPrice: e.target.value })} placeholder="29.00" /></label>
          </div>
          <label className="field">Description<textarea value={product.description} onChange={e => setProduct({ ...product, description: e.target.value })} placeholder="What's inside, license, formats…" /></label>
          <label className="field">Cover image URL (optional)<input value={product.coverImage} onChange={e => setProduct({ ...product, coverImage: e.target.value })} placeholder="https://…" /></label>
          <label className="field">Deliverable file
            <button className="btn btn-outline" style={{ width: '100%', marginTop: 8, justifyContent: 'flex-start', gap: 12 }} onClick={() => fileRef.current.click()}>
              <UploadCloud size={18} /> {file ? file.name : 'Choose the file customers will download'}
            </button>
            <input ref={fileRef} type="file" hidden onChange={e => setFile(e.target.files[0] || null)} />
          </label>
          <div className="onb-actions">
            <button className="btn btn-outline" onClick={() => setStep(2)}><ArrowLeft size={16} /> Back</button>
            <button className="btn btn-green" onClick={publish} disabled={busy}>{busy ? 'Publishing…' : 'Publish & go live'}</button>
          </div>
        </div>
      )}

      <p style={{ marginTop: 18, fontSize: 13, color: 'var(--muted)' }}>
        Rather browse first? <Link to="/" style={{ color: 'var(--green-600)', fontWeight: 700 }}>Back to the marketplace</Link>
      </p>
    </main>
  );
}
