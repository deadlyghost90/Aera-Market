import React, { useState } from 'react';
import { Link } from '../lib/router.jsx';
import { Mail, Send, ShoppingCart, Globe } from 'lucide-react';

export default function Footer() {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState(null);
  const subscribe = async e => {
    e.preventDefault();
    setMsg(null);
    try {
      const res = await fetch('/api/newsletter', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) });
      const data = await res.json();
      setMsg({ ok: res.ok, text: data.message || data.error });
      if (res.ok) setEmail('');
    } catch { setMsg({ ok: false, text: 'Network error — please try again.' }); }
  };

  return (
    <footer className="mk-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <h4>Company Info</h4>
            <Link to="/about">About Us</Link>
            <Link to="/creator/signup">Become A Seller</Link>
            <Link to="/contact">Contact</Link>
            <Link to="/browse">Catalog</Link>
          </div>
          <div>
            <h4>Customer Support</h4>
            <Link to="/contact">Help Center</Link>
            <Link to="/account">Track My Order</Link>
            <Link to="/contact">Refund &amp; Return Policy</Link>
            <Link to="/contact">Delivery Information</Link>
          </div>
          <div className="footer-news">
            <Link to="/" className="footer-brand">AERA<span>MARKET</span></Link>
            <p style={{ marginTop: 14 }}>Newsletter Signup</p>
            <form onSubmit={subscribe}>
              <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="Enter your email address" aria-label="Email address" />
              <button type="submit">Subscribe</button>
            </form>
            {msg && <p style={{ marginTop: 10, color: msg.ok ? 'var(--green-600)' : '#b3261e', fontSize: 13 }}>{msg.text}</p>}
          </div>
          <div>
            <h4>Legal</h4>
            <Link to="/legal">Terms &amp; Conditions</Link>
            <Link to="/legal">Privacy Policy</Link>
            <Link to="/legal">Cookie Policy</Link>
            <Link to="/legal">Licenses</Link>
          </div>
        </div>
        <p className="footer-credit">
          A product of <a href="https://aeraint.online" target="_blank" rel="noopener">Aera Intelligence</a> — founded by <b>DeadlyGhost (BilalMohsin)</b>
        </p>
      </div>
      <div className="footer-bottom">
        <div className="container footer-bottom-inner">
          <span>© 2026 Aera Market · Aera Intelligence. All rights reserved</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 14 }}>
            <a href="mailto:support@aeramarket.app" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Mail size={15} /> support@aeramarket.app</a>
            <a href="https://aeraint.online" target="_blank" rel="noopener" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Globe size={15} /> aeraint.online</a>
            <a href="/creator/signup" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Send size={15} /> Become A Seller</a>
          </span>
        </div>
      </div>
    </footer>
  );
}
