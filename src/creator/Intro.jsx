import React from 'react';
import { Link } from '../lib/router.jsx';
import { Zap, Wallet, ShieldCheck, Rocket, LayoutDashboard, UploadCloud, BadgeDollarSign, Package, ShoppingCart, CreditCard, Users } from 'lucide-react';

/* /creators — the Creator Platform landing. Funnel: start selling → Firebase
   auth → the separate Creator Studio panel (/studio). Numbers shown are
   descriptive of the platform, not invented marketplace metrics. */

function StudioPreview() {
  return (
    <div className="cr-studio-preview" aria-label="Preview of the Creator Studio panel">
      <div className="cr-sp-side"><i /><i /><i /></div>
      <div className="cr-sp-rows">
        <div className="cr-sp-row">
          <span className="ic"><LayoutDashboard size={13} /></span>
          <div className="grow"><span>Dashboard</span><div className="bar"><i style={{ width: '72%' }} /></div></div>
          <span className="val">live</span>
        </div>
        <div className="cr-sp-row">
          <span className="ic"><Package size={13} /></span>
          <div className="grow"><span>Products</span><div className="bar"><i style={{ width: '55%' }} /></div></div>
          <span className="val">B2</span>
        </div>
        <div className="cr-sp-row">
          <span className="ic"><ShoppingCart size={13} /></span>
          <div className="grow"><span>Orders</span><div className="bar"><i style={{ width: '64%' }} /></div></div>
          <span className="val">real</span>
        </div>
        <div className="cr-sp-row">
          <span className="ic"><Users size={13} /></span>
          <div className="grow"><span>Customers</span><div className="bar"><i style={{ width: '40%' }} /></div></div>
          <span className="val">ledger</span>
        </div>
        <div className="cr-sp-row">
          <span className="ic"><CreditCard size={13} /></span>
          <div className="grow"><span>Payouts</span><div className="bar"><i style={{ width: '48%' }} /></div></div>
          <span className="val">on demand</span>
        </div>
      </div>
    </div>
  );
}

export default function CreatorIntro() {
  return (
    <main>
      <section className="cr-hero">
        <div className="container">
          <div>
            <span className="eyebrow" style={{ color: 'var(--mint-200)' }}>The separate creators platform</span>
            <h1 style={{ marginTop: 14 }}>
              Your own studio — <em>dashboard, catalog, orders, payouts</em>.
            </h1>
            <p>
              Aera Market gives every creator a full admin panel: publish digital products with direct-to-cloud uploads,
              watch real orders land in real time, manage customers and request payouts — while the marketplace brings the buyers.
            </p>
            <div className="actions">
              <Link to="/creator/signup" className="btn btn-mint"><Rocket size={17} /> Start selling</Link>
              <Link to="/studio" className="btn btn-teal" style={{ border: '1px solid rgba(255,255,255,.35)' }}>Open the Studio</Link>
            </div>
            <p style={{ marginTop: 18, fontSize: 13, color: 'rgba(255,255,255,.65)' }}>
              Firebase Auth sign-in · Firestore catalog · Realtime stats · Backblaze B2 file delivery
            </p>
          </div>
          <div className="cr-hero-art">
            <div className="glow" />
            <StudioPreview />
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head"><h2>What the Studio gives you</h2></div>
          <div className="value-grid">
            <div className="value-card">
              <div className="ic"><LayoutDashboard size={20} /></div>
              <h3>A real dashboard</h3>
              <p>Revenue over time, order counts and download numbers — computed from the marketplace ledger. Nothing seeded, nothing estimated.</p>
            </div>
            <div className="value-card">
              <div className="ic"><UploadCloud size={20} /></div>
              <h3>Direct-to-cloud uploads</h3>
              <p>Product files and images upload straight to Backblaze B2 with short-lived tickets — fast, secure, no server bottleneck.</p>
            </div>
            <div className="value-card">
              <div className="ic"><Zap size={20} /></div>
              <h3>Instant delivery</h3>
              <p>Buyers get their download the moment the payment provider confirms. Paid orders only, enforced server-side.</p>
            </div>
            <div className="value-card">
              <div className="ic"><Users size={20} /></div>
              <h3>Your customers</h3>
              <p>Every buyer, lifetime spend and order history — derived from real checkouts, with one-click customer profiles.</p>
            </div>
            <div className="value-card">
              <div className="ic"><Wallet size={20} /></div>
              <h3>Payouts on demand</h3>
              <p>See your settled balance at a glance and request a payout any time — Payoneer, bank transfer, JazzCash or PayPal.</p>
            </div>
            <div className="value-card">
              <div className="ic"><BadgeDollarSign size={20} /></div>
              <h3>Keep your pricing</h3>
              <p>Set your price, run discounts when you want. The marketplace never silently reprices your work.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head"><h2>Live in four steps</h2></div>
          <div className="steps">
            <div className="step-card"><h3>Create the account</h3><p>Email + password or Google — Firebase Auth, takes a minute.</p></div>
            <div className="step-card"><h3>Set your handle</h3><p>Pick your public storefront address in Studio → Settings.</p></div>
            <div className="step-card"><h3>Add your product</h3><p>Upload the file and cover images, set a price, save as draft.</p></div>
            <div className="step-card"><h3>Publish</h3><p>One click — your product goes live on the marketplace catalog.</p></div>
          </div>
          <div className="cr-band">
            <h2>Your studio is waiting.</h2>
            <p>One account, one upload, zero rent. You only earn when your work sells.</p>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
              <Link to="/creator/signup" className="btn btn-green"><UploadCloud size={17} /> Create my studio</Link>
              <Link to="/creator/login" className="btn btn-outline" style={{ background: '#fff' }}>Sign in</Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
