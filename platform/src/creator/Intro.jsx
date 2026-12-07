import React from 'react';
import { Link } from '../lib/router.jsx';
import { Zap, Wallet, Globe2, ShieldCheck, Rocket, LayoutDashboard, UploadCloud, BadgeDollarSign } from 'lucide-react';

export default function CreatorIntro() {
  return (
    <main>
      <section className="cr-hero">
        <div className="container">
          <div>
            <span className="eyebrow" style={{ color: 'var(--mint-200)' }}>Aera Market for creators</span>
            <h1 style={{ marginTop: 14 }}>
              Turn your craft into a <em>catalog</em> — and keep selling while you sleep.
            </h1>
            <p>
              Publish templates, guides, asset packs, courses or software. Aera Market handles the storefront,
              checkout, secure file delivery and payouts — you handle the making.
            </p>
            <div className="actions">
              <Link to="/creator/signup" className="btn btn-mint"><Rocket size={17} /> Start selling</Link>
              <Link to="/creator/login" className="btn btn-teal" style={{ border: '1px solid rgba(255,255,255,.35)' }}>I already sell here</Link>
            </div>
          </div>
          <div className="cr-hero-art">
            <div className="glow" />
            <div className="shot">
              <b>Today · your store</b>
              <div className="row"><span>Live products</span><b style={{ color: 'var(--ink)' }}>— real count —</b></div>
              <div className="row"><span>Confirmed sales</span><b style={{ color: 'var(--ink)' }}>— real orders —</b></div>
              <div className="row"><span>Available for payout</span><b style={{ color: 'var(--green-600)' }}>— real balance —</b></div>
              <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 12, lineHeight: 1.5 }}>
                Your dashboard only ever shows numbers produced by real orders. No projection, no filler.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head"><h2>Why creators choose Aera</h2></div>
          <div className="value-grid">
            <div className="value-card">
              <div className="ic"><Zap size={20} /></div>
              <h3>Instant digital delivery</h3>
              <p>Files unlock the moment the payment provider confirms an order — automatically, server-side, with zero manual sending.</p>
            </div>
            <div className="value-card">
              <div className="ic"><Globe2 size={20} /></div>
              <h3>Your own handle</h3>
              <p>Your storefront lives at <b>aeramarket.app/creator/your-handle</b> with your branding, bio and catalog.</p>
            </div>
            <div className="value-card">
              <div className="ic"><Wallet size={20} /></div>
              <h3>Payouts on your terms</h3>
              <p>Request a payout from your settled balance any time. Provider-backed transfers once payment keys are configured.</p>
            </div>
            <div className="value-card">
              <div className="ic"><ShieldCheck size={20} /></div>
              <h3>Trust by default</h3>
              <p>Verified-buyer reviews only. Every quote and rating traces back to a real, paid order.</p>
            </div>
            <div className="value-card">
              <div className="ic"><LayoutDashboard size={20} /></div>
              <h3>One honest dashboard</h3>
              <p>Products, orders, revenue and payouts in one place — computed from the ledger, not estimated.</p>
            </div>
            <div className="value-card">
              <div className="ic"><BadgeDollarSign size={20} /></div>
              <h3>Keep your pricing</h3>
              <p>Set your price, run limited-time discounts when you want. The marketplace never silently reprices your work.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head"><h2>Live in four steps</h2></div>
          <div className="steps">
            <div className="step-card"><h3>Creator profile</h3><p>Tell buyers who you are — name, studio, and a short bio.</p></div>
            <div className="step-card"><h3>Store identity</h3><p>Pick your display name and unique handle. It becomes your public storefront URL.</p></div>
            <div className="step-card"><h3>Payout preferences</h3><p>Choose where your earnings go and who gets notified.</p></div>
            <div className="step-card"><h3>First product</h3><p>Upload your file, set a price, publish. Your store goes live with it.</p></div>
          </div>
          <div className="cr-band">
            <h2>Ready when you are.</h2>
            <p>Four steps, one upload, zero rent. You only earn when your work sells.</p>
            <Link to="/creator/signup" className="btn btn-green"><UploadCloud size={17} /> Create my store</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
