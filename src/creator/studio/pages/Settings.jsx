import React, { useRef, useState } from 'react';
import { updatePassword, updateProfile, reauthenticateWithCredential, EmailAuthProvider, GoogleAuthProvider, reauthenticateWithPopup } from 'firebase/auth';
import { fbAuth, authError } from '../../../lib/firebase.js';
import { api } from '../../../lib/api.js';
import { useStudio } from '../StudioApp.jsx';
import { b2Upload, b2Remove } from '../data.js';
import { Pencil, Share2, Eye, EyeOff, Loader2, UploadCloud, Trash2, AlertTriangle, Check } from 'lucide-react';

/* Settings — Profile / Change Password / Profile Update (left column) and
   Store Identity + Payout preferences (right column), following the "Admin
   role / About section" reference. Avatar & logo upload direct to B2. */

export default function Settings() {
  const { fbu, profile, sessionUser, ledger, config, reload: reloadLedger } = useStudio();
  const p = profile.profile || {};
  const store = (ledger && ledger.store) || null;

  const [displayName, setDisplayName] = useState(p.displayName || '');
  const [photo, setPhoto] = useState(fbu && fbu.photoURL);
  const [bio, setBio] = useState(p.bio || '');
  const [country, setCountry] = useState(p.country || '');
  const [storeName, setStoreName] = useState(p.storeName || (store && store.displayName) || '');
  const [handle, setHandle] = useState(p.handle || (store && store.username) || '');
  const [storeBio, setStoreBio] = useState((store && store.bio) || '');
  const [logo, setLogo] = useState((store && store.logo) || p.logoURL || '');
  const [payoutMethod, setPayoutMethod] = useState(p.payout && p.payout.method || (store && store.payoutMethod) || '');
  const [payoutEmail, setPayoutEmail] = useState(p.payout && p.payout.details || (store && store.payoutEmail) || '');

  const [curPw, setCurPw] = useState(''), [newPw, setNewPw] = useState(''), [repPw, setRepPw] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(null);
  const [msg, setMsg] = useState(null);
  const [progress, setProgress] = useState(0);
  const fileRef = useRef(null), logoRef = useRef(null);

  const saveProfile = async () => {
    setBusy('profile'); setMsg(null);
    try {
      await profile.saveProfile({ displayName, bio, country });
      if (displayName && fbu.displayName !== displayName) await updateProfile(fbAuth.currentUser, { displayName });
      setMsg({ ok: true, text: 'Profile saved.' });
    } catch (e) { setMsg({ ok: false, text: authError(e) }); }
    finally { setBusy(null); }
  };

  const saveStore = async goLive => {
    setBusy('store'); setMsg(null);
    try {
      await api.post('/api/creator/store', { displayName: storeName, username: handle, bio: storeBio, logo, payoutEmail, payoutMethod, finish: goLive });
      await profile.saveProfile({ storeName, handle, logoURL: logo });
      await reloadLedger();
      setMsg({ ok: true, text: goLive ? 'Store saved and live — your storefront is public.' : 'Store identity saved.' });
    } catch (e) { setMsg({ ok: false, text: e.message }); }
    finally { setBusy(null); }
  };

  const changePassword = async () => {
    setMsg(null);
    if (newPw.length < 6) { setMsg({ ok: false, text: 'New password needs at least 6 characters.' }); return; }
    if (newPw !== repPw) { setMsg({ ok: false, text: 'The two new passwords do not match.' }); return; }
    setBusy('pw');
    try {
      const user = fbAuth.currentUser;
      const providers = user.providerData.map(x => x.providerId);
      if (providers.includes('google.com')) {
        await reauthenticateWithPopup(user, new GoogleAuthProvider());
      } else {
        await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, curPw));
      }
      await updatePassword(user, newPw);
      setCurPw(''); setNewPw(''); setRepPw('');
      setMsg({ ok: true, text: 'Password updated.' });
    } catch (e) { setMsg({ ok: false, text: authError(e) }); }
    finally { setBusy(null); }
  };

  const uploadPhoto = async f => {
    if (!f) return;
    setBusy('photo'); setProgress(0);
    try {
      const meta = await b2Upload(f, 'image', setProgress);
      if (photo && photo.startsWith('/api/b2/file/')) { /* old proxied photo cleanup skipped: key unknown client-side */ }
      setPhoto(meta.url);
      await updateProfile(fbAuth.currentUser, { photoURL: meta.url });
      await profile.saveProfile({ photoURL: meta.url });
      setMsg({ ok: true, text: 'Profile photo updated.' });
    } catch (e) { setMsg({ ok: false, text: e.message }); }
    finally { setBusy(null); setProgress(0); }
  };

  const uploadLogo = async f => {
    if (!f) return;
    setBusy('logo'); setProgress(0);
    try {
      const meta = await b2Upload(f, 'image', setProgress);
      setLogo(meta.url);
      setMsg({ ok: true, text: 'Logo uploaded — press Save store to apply.' });
    } catch (e) { setMsg({ ok: false, text: e.message }); }
    finally { setBusy(null); setProgress(0); }
  };

  const b2Ready = config && config.b2 && config.b2.enabled;
  const providers = fbu ? fbu.providerData.map(x => x.providerId) : [];
  const socials = [
    { id: 'google.com', label: 'Google', on: providers.includes('google.com') },
    { id: 'password', label: 'Email', on: providers.includes('password') }
  ];

  return (
    <div>
      {msg && <div className={'sd-banner ' + (msg.ok ? 'info' : 'err')}><Check size={16} /> {msg.text}</div>}
      {!b2Ready && <div className="sd-banner warn"><AlertTriangle size={16} /> B2 storage is not configured on the server — photo/logo uploads need <code>B2_APPLICATION_KEY</code> (docs/CREATORS.md).</div>}
      {profile.denied && <div className="sd-banner info"><AlertTriangle size={16} /> Firestore rules are not deployed — profile saving needs them (docs/CREATORS.md).</div>}

      <div className="sd-profile-grid">
        {/* ------------------------------ Left ------------------------------ */}
        <div style={{ display: 'grid', gap: 18 }}>
          <div className="sd-card sd-card-pad" style={{ textAlign: 'center' }}>
            <div className="sd-card-head"><h2>Profile</h2><button className="sd-iconbtn" aria-label="Change photo" onClick={() => fileRef.current && fileRef.current.click()}><Pencil size={14} /></button></div>
            {photo ? <img className="sd-avatar-xl" src={photo} alt="" referrerPolicy="no-referrer" /> : <div className="sd-avatar-xl" style={{ display: 'grid', placeItems: 'center', font: '800 34px Lato', color: 'var(--sd-green)', background: 'var(--sd-green-soft)' }}>{(fbu.email || 'A').charAt(0).toUpperCase()}</div>}
            <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={e => uploadPhoto(e.target.files[0])} />
            <b style={{ display: 'block', marginTop: 12, font: '700 17px Lato', color: 'var(--sd-ink)' }}>{displayName || (fbu.email || '').split('@')[0]}</b>
            <div style={{ color: 'var(--sd-muted)', fontSize: 13.5, marginTop: 3 }}>{fbu.email}</div>
            <div style={{ margin: '16px 0 10px', fontSize: 13, color: 'var(--sd-muted)' }}>Linked with</div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
              {socials.map(s => <span key={s.id} className={'sd-social-chip' + (s.on ? ' on' : '')}>{s.label} · {s.on ? 'Linked' : 'Off'}</span>)}
            </div>
            {busy === 'photo' && <div className="sd-prog" style={{ marginTop: 14 }}><i style={{ width: progress + '%' }} /></div>}
          </div>

          <div className="sd-card sd-card-pad">
            <div className="sd-card-head"><h2>Change Password</h2></div>
            {providers.includes('google.com') && !providers.includes('password') ? (
              <div className="sd-banner info" style={{ margin: 0 }}>You signed in with Google — password management is handled by your Google account.</div>
            ) : (
              <div style={{ display: 'grid', gap: 14 }}>
                {[['Current Password', curPw, setCurPw], ['New Password', newPw, setNewPw], ['Re-enter Password', repPw, setRepPw]].map(([label, val, set], i) => (
                  <label className="sd-field" style={{ marginBottom: 0 }} key={label}>
                    <span>{label}</span>
                    <div style={{ position: 'relative' }}>
                      <input className="sd-input" type={showPw ? 'text' : 'password'} value={val} onChange={e => set(e.target.value)} placeholder={i === 0 ? 'Enter current password' : 'Enter new password'} />
                      <button type="button" onClick={() => setShowPw(s => !s)} style={{ position: 'absolute', right: 10, top: 10, border: 0, background: 'none', color: 'var(--sd-muted)', cursor: 'pointer' }} aria-label="Toggle password visibility">
                        {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </label>
                ))}
                <button className="sd-btn sd-btn-primary" style={{ justifyContent: 'center' }} disabled={busy === 'pw'} onClick={changePassword}>
                  {busy === 'pw' ? <Loader2 size={15} className="spin" /> : null} Save Change
                </button>
              </div>
            )}
          </div>
        </div>

        {/* ------------------------------ Right ----------------------------- */}
        <div style={{ display: 'grid', gap: 18 }}>
          <div className="sd-card sd-card-pad">
            <div className="sd-card-head"><h2>Profile Update</h2></div>
            <div className="sd-row">
              <label className="sd-field"><span>Display Name</span><input className="sd-input" value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="Your name or studio" /></label>
              <label className="sd-field"><span>E-mail</span><input className="sd-input" value={fbu.email || ''} disabled /></label>
            </div>
            <label className="sd-field"><span>Location</span><input className="sd-input" value={country} onChange={e => setCountry(e.target.value)} placeholder="City, Country" /></label>
            <label className="sd-field"><span>Biography</span><textarea className="sd-textarea" value={bio} onChange={e => setBio(e.target.value)} placeholder="Tell buyers who you are and what you make…" /></label>
            <button className="sd-btn sd-btn-primary" disabled={busy === 'profile' || profile.denied} onClick={saveProfile}>
              {busy === 'profile' ? <Loader2 size={15} className="spin" /> : null} Save profile
            </button>
          </div>

          <div className="sd-card sd-card-pad">
            <div className="sd-card-head">
              <h2>Store Identity</h2>
              {store && store.status === 'live' && <span className="st green"><span className="dt" />Live</span>}
            </div>
            <p style={{ fontSize: 13, color: 'var(--sd-muted)', margin: '0 0 14px' }}>
              Your public storefront at <b>aeramarket.app/creator/<i>{handle || 'your-handle'}</i></b>. Publishing products requires a live handle.
            </p>
            <div className="sd-row">
              <label className="sd-field"><span>Store Name</span><input className="sd-input" value={storeName} onChange={e => setStoreName(e.target.value)} placeholder="e.g. Pixel Forge" /></label>
              <label className="sd-field"><span>Handle</span><input className="sd-input" value={handle} onChange={e => setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))} placeholder="pixel-forge" /></label>
            </div>
            <label className="sd-field"><span>Store Bio</span><textarea className="sd-textarea" style={{ minHeight: 80 }} value={storeBio} onChange={e => setStoreBio(e.target.value)} placeholder="One or two lines about your store" /></label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              {logo ? <img src={logo} alt="" style={{ width: 54, height: 54, borderRadius: 12, objectFit: 'cover', border: '1px solid var(--sd-border)' }} /> : <div style={{ width: 54, height: 54, borderRadius: 12, background: 'var(--sd-green-soft)', display: 'grid', placeItems: 'center', color: 'var(--sd-green)' }}><UploadCloud size={18} /></div>}
              <button className="sd-btn sd-btn-outline sd-btn-sm" onClick={() => logoRef.current && logoRef.current.click()} disabled={!b2Ready}><UploadCloud size={14} /> Upload logo</button>
              {logo && <button className="sd-iconbtn danger" onClick={() => { b2Remove({ key: logo.split('/api/b2/file/')[1] }); setLogo(''); }} aria-label="Remove logo"><Trash2 size={14} /></button>}
              <input ref={logoRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={e => uploadLogo(e.target.files[0])} />
            </div>
            {busy === 'logo' && <div className="sd-prog" style={{ marginTop: 12 }}><i style={{ width: progress + '%' }} /></div>}
          </div>

          <div className="sd-card sd-card-pad">
            <div className="sd-card-head"><h2>Payout Preferences</h2></div>
            <div className="sd-row">
              <label className="sd-field"><span>Method</span>
                <select className="sd-select" value={payoutMethod} onChange={e => setPayoutMethod(e.target.value)}>
                  <option value="">Choose a method</option>
                  <option>Payoneer</option><option>Bank transfer</option><option>JazzCash</option><option>PayPal</option>
                </select>
              </label>
              <label className="sd-field"><span>Destination (email / account id)</span><input className="sd-input" value={payoutEmail} onChange={e => setPayoutEmail(e.target.value)} placeholder="payouts@yourstudio.com" /></label>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button className="sd-btn sd-btn-outline" disabled={busy === 'store'} onClick={() => saveStore(false)}>{busy === 'store' ? <Loader2 size={15} className="spin" /> : null} Save store</button>
              <button className="sd-btn sd-btn-primary" disabled={busy === 'store' || !handle || handle.length < 3} onClick={() => saveStore(true)}>{busy === 'store' ? <Loader2 size={15} className="spin" /> : null} Save & go live</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
