import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Link, useRouter, matchPath } from '../../lib/router.jsx';
import { watchFbUser, fbLogout, fbUser as fbCurrentUser } from '../../lib/firebase.js';
import { useLedger, bridgeSession, unbridgeSession, useStudioProfile } from './data.js';
import { api } from '../../lib/api.js';
import {
  LayoutDashboard, ShoppingCart, Users, CreditCard, PlusCircle, Package,
  Settings as SettingsIcon, PanelLeft, LogOut, ExternalLink, Bell, Search, Menu
} from 'lucide-react';
import Dashboard from './pages/Dashboard.jsx';
import Products from './pages/Products.jsx';
import ProductForm from './pages/ProductForm.jsx';
import Orders from './pages/Orders.jsx';
import Customers from './pages/Customers.jsx';
import Transactions from './pages/Transactions.jsx';
import Settings from './pages/Settings.jsx';
import './studio.css';

// ---------------------------------------------------------------------------
// Creator Studio — the creators' own admin panel (separate from the storefront
// and from the marketplace admin). Identity: Firebase Auth. Data: Firestore
// (profile/products), RTDB (live stats), API (real orders ledger, publish).
// ---------------------------------------------------------------------------
const Ctx = createContext(null);
export const useStudio = () => useContext(Ctx);

const NAV = [
  { group: 'Main menu', items: [
    { to: '/studio', end: true, icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/studio/orders', icon: ShoppingCart, label: 'Order Management' },
    { to: '/studio/customers', icon: Users, label: 'Customers' },
    { to: '/studio/transactions', icon: CreditCard, label: 'Transaction' }
  ]},
  { group: 'Product', items: [
    { to: '/studio/products/new', icon: PlusCircle, label: 'Add Product' },
    { to: '/studio/products', icon: Package, label: 'Product List', match: p => p === '/studio/products' || /^\/studio\/products\/[^/]+\/edit$/.test(p) }
  ]},
  { group: 'Account', items: [
    { to: '/studio/settings', icon: SettingsIcon, label: 'Settings' }
  ]}
];

const TITLES = [
  [/^\/studio\/products\/new$/, 'Add Product'],
  [/^\/studio\/products\/[^/]+\/edit$/, 'Edit Product'],
  [/^\/studio\/products/, 'Product List'],
  [/^\/studio\/orders/, 'Order Management'],
  [/^\/studio\/customers/, 'Customers'],
  [/^\/studio\/transactions/, 'Transaction'],
  [/^\/studio\/settings/, 'Settings'],
  [/^\/studio\/$/, 'Dashboard']
];

export default function StudioApp() {
  const { path, navigate } = useRouter();
  const [fbu, setFbu] = useState(fbCurrentUser());
  const [authReady, setAuthReady] = useState(false);
  const [sessionUser, setSessionUser] = useState(null);
  const [bridgeErr, setBridgeErr] = useState(null);
  const [rail, setRail] = useState(false);
  const [sidenav, setSidenav] = useState(false);
  const [config, setConfig] = useState(null);

  useEffect(() => watchFbUser(u => { setFbu(u); setAuthReady(true); }), []);

  // Bridge the marketplace session once per Firebase login so the studio can
  // read the real orders ledger and publish into the real catalog.
  useEffect(() => {
    if (!fbu) { setSessionUser(null); return; }
    let alive = true;
    (async () => {
      try {
        const user = await bridgeSession();
        if (alive) { setSessionUser(user); setBridgeErr(null); }
      } catch (e) { if (alive) setBridgeErr(e.message); }
    })();
    return () => { alive = false; };
  }, [fbu && fbu.uid]);

  useEffect(() => { api.get('/api/studio/config').then(setConfig).catch(() => {}); }, []);

  const profile = useStudioProfile(fbu && fbu.uid);
  const ledger = useLedger(Boolean(fbu && sessionUser));

  // Auth guard: wait for Firebase's first auth callback, then redirect if
  // signed out. Never navigate during render.
  useEffect(() => {
    if (authReady && !fbu) navigate('/creator/login');
  }, [authReady, fbu, navigate]);

  const value = useMemo(() => ({ fbu, sessionUser, bridgeErr, config, profile, ledger, navigate }), [fbu, sessionUser, bridgeErr, config, profile, ledger, navigate]);

  if (!authReady || !fbu) {
    return <div style={{ padding: 80, fontFamily: 'Lato', color: '#879a8f' }}>Loading Creator Studio…</div>;
  }

  const title = (TITLES.find(([re]) => re.test(path)) || [null, 'Creator Studio'])[1];
  const editMatch = matchPath('/studio/products/:id/edit', path);
  const newProduct = path === '/studio/products/new';

  let page;
  if (newProduct || editMatch) page = <ProductForm productId={editMatch && editMatch.id} />;
  else if (path === '/studio' || path === '/studio/') page = <Dashboard />;
  else if (path.startsWith('/studio/products')) page = <Products />;
  else if (path.startsWith('/studio/orders')) page = <Orders />;
  else if (path.startsWith('/studio/customers')) page = <Customers />;
  else if (path.startsWith('/studio/transactions')) page = <Transactions />;
  else if (path.startsWith('/studio/settings')) page = <Settings />;
  else page = <Dashboard />;

  const storeUrl = profile.profile && profile.profile.handle ? `/creator/${profile.profile.handle}` : '/creators';
  const initial = (fbu.displayName || fbu.email || 'A').trim().charAt(0).toUpperCase();

  const logout = async () => { await fbLogout(); await unbridgeSession(); navigate('/creators'); };

  return (
    <Ctx.Provider value={value}>
      <div className={'sd-shell' + (rail ? ' rail' : '') + (sidenav ? ' sidenav' : '')}>
        <aside className="sd-side">
          <div className="sd-brand-row">
            <Link to="/studio" className="sd-brand" aria-label="Creator Studio home">
              <span className="glyph"><Package size={16} strokeWidth={2.4} /></span>
              <span>AERA<b>STUDIO</b></span>
            </Link>
            <button className="sd-collapse" onClick={() => setRail(r => !r)} aria-label="Collapse sidebar"><PanelLeft size={17} /></button>
          </div>
          <nav className="sd-nav">
            {NAV.map(group => (
              <div key={group.group}>
                <div className="sd-nav-group">{group.group}</div>
                {group.items.map(it => {
                  const active = it.match ? it.match(path) : (it.end ? path === it.to : path.startsWith(it.to) && it.to !== '/studio');
                  const Icon = it.icon;
                  return (
                    <Link key={it.to} to={it.to} className={'sd-nav-item' + (active ? ' active' : '')} onClick={() => setSidenav(false)}>
                      <Icon size={18} strokeWidth={2.1} />
                      <span className="lbl">{it.label}</span>
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>
          <div className="sd-side-foot">
            <div className="sd-me">
              {fbu.photoURL ? <img src={fbu.photoURL} alt="" referrerPolicy="no-referrer" /> : <span className="ph">{initial}</span>}
              <div>
                <b>{fbu.displayName || (fbu.email || '').split('@')[0]}</b>
                <small>{fbu.email}</small>
              </div>
              <button className="out" onClick={logout} aria-label="Sign out" title="Sign out"><LogOut size={17} /></button>
            </div>
            <a className="sd-viewstore" href={storeUrl} target="_blank" rel="noreferrer">
              <ExternalLink size={16} />
              <span className="lbl">View your store</span>
              <ExternalLink size={13} />
            </a>
          </div>
        </aside>
        {sidenav && <div className="sd-scrim" onClick={() => setSidenav(false)} />}

        <div className="sd-main">
          <header className="sd-top">
            <button className="sd-burger" onClick={() => setSidenav(true)} aria-label="Open menu"><Menu size={20} /></button>
            <h1>{title}</h1>
            <div className="sd-search">
              <Search size={16} />
              <input placeholder="Search data, users, or reports" aria-label="Search" onKeyDown={e => {
                if (e.key === 'Enter' && e.currentTarget.value.trim()) {
                  navigate('/studio/products'); window.dispatchEvent(new CustomEvent('studio-search', { detail: e.currentTarget.value.trim() }));
                }
              }} />
            </div>
            <Link to="/studio/orders" className="sd-bell" aria-label="Orders activity">
              <Bell size={19} />
              <span className="dot" />
            </Link>
            <div className="sd-me">
              {fbu.photoURL ? <img src={fbu.photoURL} alt="" referrerPolicy="no-referrer" /> : <span className="ph">{initial}</span>}
            </div>
          </header>
          <div className="sd-body">
            <div className="sd-page" key={path}>{page}</div>
          </div>
        </div>
      </div>
    </Ctx.Provider>
  );
}
