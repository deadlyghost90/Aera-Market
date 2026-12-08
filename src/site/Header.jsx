import React, { useEffect, useState } from 'react';
import { Link, useRouter } from '../lib/router.jsx';
import { useCart, useAuth } from '../lib/index.js';
import { Search, MapPin, ShoppingCart, UserRound, Menu, ChevronDown } from 'lucide-react';

export default function Header() {
  const { path, navigate } = useRouter();
  const { count } = useCart();
  const { user } = useAuth();
  const [q, setQ] = useState('');
  const [cats, setCats] = useState([]);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    apiGetCats();
    async function apiGetCats() {
      try { const { categories } = await (await fetch('/api/catalog')).json(); setCats(categories || []); } catch {}
    }
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 72);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const submit = e => { e.preventDefault(); navigate('/browse' + (q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '')); };
  const catActive = path.startsWith('/browse');
  const navLink = (to, label) => (
    <Link to={to} className={path === to || (to !== '/' && path.startsWith(to)) ? 'active' : ''}>{label}</Link>
  );

  return (
    <header className={'mk-header' + (scrolled ? ' scrolled' : '')}>
      <div className="container">
        <div className="mk-header-top">
          <Link to="/" className="brand" aria-label="Aera Market home">
            <span className="cart-glyph"><ShoppingCart size={16} strokeWidth={2.4} /></span>
            AERA<b>MARKET</b>
          </Link>
          <div className="deliver-chip">
            <MapPin size={26} strokeWidth={1.6} />
            <div>
              <small>Instant delivery</small>
              <span>Direct to your inbox</span>
            </div>
          </div>
          <form className="mk-search" onSubmit={submit}>
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="What are you looking for?" aria-label="Search products" />
            <button type="submit"><Search size={16} /> Search</button>
          </form>
          <div className="mk-header-actions">
            <Link to="/account" className="icon-link" title={user ? `Account: ${user.name}` : 'Sign in'}>
              <UserRound size={22} strokeWidth={1.7} />
            </Link>
            <Link to="/cart" className="icon-link">
              <ShoppingCart size={21} strokeWidth={1.7} />
              Cart{count > 0 && <span className="badge">{count}</span>}
            </Link>
          </div>
        </div>

        <div className="mk-nav-row">
          <div className="mk-nav-left">
            <Link to="/browse" className="menu-btn"><Menu size={20} /> Menu</Link>
            <span className="sep" />
            <Link to="/browse">Explore</Link>
            <Link to="/browse?deals=1">Deals</Link>
            <Link to="/saved">Saved</Link>
          </div>
          <nav className="mk-nav-right">
            {navLink('/', 'Home')}
            {navLink('/browse', 'Products')}
            {navLink('/about', 'About Us')}
            {navLink('/contact', 'Contact')}
          </nav>
        </div>

        <nav className="mk-catbar" aria-label="Categories">
          {cats.slice(0, 10).map(c => (
            <Link key={c.slug} to={`/browse?category=${c.slug}`}>{c.name}</Link>
          ))}
          <Link to="/browse" className="see-more">See more</Link>
        </nav>
      </div>
    </header>
  );
}
