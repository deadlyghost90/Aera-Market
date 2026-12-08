import React, { useEffect } from 'react';
import { RouterProvider, matchPath, useRouter } from './lib/router.jsx';
import { useAuth, useCart } from './lib/index.js';
import { Header, Footer } from './site/index.js';
import Landing from './pages/Landing.jsx';
import Browse from './pages/Browse.jsx';
import ProductDetail from './pages/ProductDetail.jsx';
import CartPage from './pages/CartPage.jsx';
import Checkout from './pages/Checkout.jsx';
import Account from './pages/Account.jsx';
import Saved from './pages/Saved.jsx';
import { About, Contact, Legal } from './pages/Static.jsx';
import CreatorIntro from './creator/Intro.jsx';
import CreatorAuth from './creator/Auth.jsx';
import PublicStore from './creator/PublicStore.jsx';
import StudioApp from './creator/studio/StudioApp.jsx';
import AdminApp from './admin/AdminApp.jsx';

const ORIGIN = 'https://market.aeraint.online';

function metaFor(path) {
  if (path === '/') return {
    title: 'Aera Market — Premium Digital Products Marketplace',
    description: 'Buy templates, UI kits, tools, e-books and game assets from verified creators. Instant delivery, secure checkout — by Aera Intelligence.'
  };
  if (path.startsWith('/browse')) return {
    title: 'Browse the catalog — Aera Market',
    description: 'Explore every digital product on Aera Market: templates, UI kits, tools and assets from verified creators, with instant delivery.'
  };
  if (path.startsWith('/product/')) return {
    title: 'Product — Aera Market',
    description: 'Product details, verified reviews and instant download on Aera Market.'
  };
  if (path.startsWith('/creators')) return {
    title: 'Sell on Aera Market — Creator Platform',
    description: 'Open your studio on Aera Market: a full creator panel with products, orders, customers and payouts. Firebase Auth, Firestore, realtime stats and B2 file delivery. Powered by Aera Intelligence.'
  };
  if (path === '/creator/login' || path === '/creator/signup' || path.startsWith('/studio') || path.startsWith('/creator/onboarding') || path.startsWith('/creator/dashboard')) return {
    title: 'Creator Studio — Aera Market',
    description: 'The Aera Market Creator Studio: your dashboard, catalog, orders, customers and payouts.'
  };
  if (path.startsWith('/cart')) return { title: 'Your cart — Aera Market', description: 'Review your digital products and check out on Aera Market.' };
  if (path.startsWith('/checkout')) return { title: 'Checkout — Aera Market', description: 'Secure checkout with instant delivery on Aera Market.' };
  if (path.startsWith('/about')) return { title: 'About — Aera Market', description: 'Aera Market is built by Aera Intelligence, founded by DeadlyGhost (BilalMohsin).' };
  if (path.startsWith('/admin')) return { title: 'Admin — Aera Market', description: 'Aera Market administration.' };
  return { title: 'Aera Market', description: 'Premium digital products marketplace by Aera Intelligence.' };
}

function setMeta(name, content, attr = 'name') {
  let el = document.head.querySelector(`meta[${attr}="${name}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, name);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

// Legacy creator routes (old onboarding / dashboard pages) now live in the
// separate Creator Studio at /studio.
function StudioRedirect() {
  const { navigate } = useRouter();
  useEffect(() => { navigate('/studio'); }, [navigate]);
  return <div style={{ padding: 80, color: 'var(--muted)', fontFamily: 'var(--font)' }}>Redirecting to the Creator Studio…</div>;
}

function AppInner() {
  const { path } = useRouter();
  const { ready } = useAuth();
  useEffect(() => {
    const m = metaFor(path);
    document.title = m.title;
    setMeta('description', m.description);
    setMeta('og:title', m.title, 'property');
    setMeta('og:description', m.description, 'property');
    setMeta('og:url', ORIGIN + path, 'property');
    const canonical = document.head.querySelector('link[rel="canonical"]');
    if (canonical) canonical.setAttribute('href', ORIGIN + path);
    // The studio and its auth screens are a private app — keep them out of search indexes.
    setMeta('robots', /\/(studio(\/|$)|creator\/(login|signup|onboarding|dashboard))/.test(path) ? 'noindex, nofollow' : 'index, follow');
  }, [path]);

  if (!ready) {
    return <div style={{ padding: 80, color: 'var(--muted)', fontFamily: 'var(--font)' }}>Loading Aera Market…</div>;
  }

  // Admin and the Creator Studio keep their own chrome (sidebar shells),
  // no marketplace header/footer.
  if (path === '/admin' || path.startsWith('/admin/')) return <AdminApp />;
  if (path === '/studio' || path.startsWith('/studio/')) return <StudioApp />;
  if (path === '/creator/login' || path === '/creator/signup') {
    return <CreatorAuth mode={path.endsWith('signup') ? 'signup' : 'login'} key={path} />;
  }

  const product = matchPath('/product/:slug', path);
  const creatorStore = matchPath('/creator/:username', path);

  let page;
  if (path === '/') page = <Landing />;
  else if (path === '/browse' || path.startsWith('/browse?')) page = <Browse />;
  else if (product) page = <ProductDetail slug={product.slug} />;
  else if (path === '/cart') page = <CartPage />;
  else if (path === '/checkout') page = <Checkout />;
  else if (path === '/account') page = <Account />;
  else if (path === '/saved') page = <Saved />;
  else if (path === '/about') page = <About />;
  else if (path === '/contact') page = <Contact />;
  else if (path === '/legal') page = <Legal />;
  else if (path === '/creators') page = <CreatorIntro />;
  else if (path === '/creator/onboarding' || path === '/creator/dashboard') page = <StudioRedirect />;
  else if (creatorStore) page = <PublicStore username={creatorStore.username} />;
  else page = (
    <main className="container" style={{ padding: '90px var(--gutter)' }}>
      <div className="empty-state">
        <p style={{ fontWeight: 700, color: 'var(--ink)', fontSize: 18 }}>Page not found</p>
        <p style={{ marginTop: 8 }}>The address {path} doesn't exist on Aera Market.</p>
        <a className="btn btn-mint btn-sm" href="/" style={{ marginTop: 16, display: 'inline-flex' }}>Back to home</a>
      </div>
    </main>
  );

  return (
    <>
      <Header />
      <div className="page-fade" key={path}>
        {page}
      </div>
      <Footer />
    </>
  );
}

export default function App() {
  return (
    <RouterProvider>
      <AppInner />
    </RouterProvider>
  );
}
