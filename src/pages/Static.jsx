import React from 'react';
import { Link } from '../lib/router.jsx';

export function About() {
  return (
    <main className="container" style={{ padding: '60px var(--gutter) 80px' }}>
      <div className="prose">
        <h1>About Aera Market</h1>
        <p>
          Aera Market is a marketplace for digital products. Creators open a storefront in minutes, publish
          downloadable goods — templates, guides, asset packs, courses, software — and get paid for what they sell.
          Customers browse a single, trusted catalog, check out once, and keep lifetime access to everything they buy.
        </p>
        <h3>What we stand for</h3>
        <p>
          Real numbers only. Sales, revenue and reviews on this platform come from actual orders and verified
          buyers — you will never see us inflate a chart or fabricate a testimonial. Payments are confirmed
          server-side by our payment provider before any download unlocks, and every file is licensed for
          commercial use unless the creator states otherwise.
        </p>
        <h3>For creators</h3>
        <p>
          Your store lives at your own handle, onboarding takes four short steps, and payouts are requested
          from your settled balance whenever you like. <Link to="/creators" style={{ color: 'var(--green-600)', fontWeight: 700 }}>Start selling →</Link>
        </p>
        <h3>For customers</h3>
        <p>
          Guest checkout with email delivery, or an account that keeps your library organized forever.
          <Link to="/browse" style={{ color: 'var(--green-600)', fontWeight: 700 }}> Browse the catalog →</Link>
        </p>
      </div>
    </main>
  );
}

export function Contact() {
  return (
    <main className="container" style={{ padding: '60px var(--gutter) 80px' }}>
      <div className="prose">
        <h1>Contact &amp; support</h1>
        <p>
          Questions about an order, a license, or selling on Aera Market? Email us at
          <a href="mailto:support@aeramarket.app" style={{ color: 'var(--green-600)', fontWeight: 700 }}> support@aeramarket.app</a> — include your order code (it looks like <b>AEM-XXXXXX</b>) for the fastest help.
        </p>
        <h3>Order &amp; downloads</h3>
        <p>Open <Link to="/account" style={{ color: 'var(--green-600)', fontWeight: 700 }}>your account</Link> to see order status and re-download files. Guest orders can be looked up with the email used at checkout.</p>
        <h3>Creators</h3>
        <p>Store, product and payout questions are answered from your <Link to="/creator/dashboard" style={{ color: 'var(--green-600)', fontWeight: 700 }}>creator dashboard</Link> documentation and this address.</p>
        <h3>Policies</h3>
        <p>Refund window, licensing terms and privacy details are covered in the <Link to="/legal" style={{ color: 'var(--green-600)', fontWeight: 700 }}>legal summary</Link>.</p>
      </div>
    </main>
  );
}

export function Legal() {
  return (
    <main className="container" style={{ padding: '60px var(--gutter) 80px' }}>
      <div className="prose">
        <h1>Legal summary</h1>
        <h3>Terms of service</h3>
        <p>By using Aera Market you agree to use purchased files according to the license attached to each product and not to redistribute source files as your own catalog. Creators are responsible for the rights to everything they publish.</p>
        <h3>Privacy</h3>
        <p>We store only what operating a marketplace requires: account credentials (salted, hashed passwords), order records, download grants, and newsletter subscriptions if you opt in. Nothing is sold or shared for advertising.</p>
        <h3>Refunds</h3>
        <p>Digital goods are refundable within 14 days if the files are defective or materially different from their description. Refunds are issued through the original payment provider once confirmed.</p>
        <h3>Cookies</h3>
        <p>Essential storage only: your session token, cart and saved items live in local browser storage. No tracking cookies are set.</p>
      </div>
    </main>
  );
}
