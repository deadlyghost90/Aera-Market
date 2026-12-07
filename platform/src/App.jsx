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
import Onboarding from './creator/Onboarding.jsx';
import CreatorDashboard from './creator/Dashboard.jsx';
import PublicStore from './creator/PublicStore.jsx';
import AdminApp from './admin/AdminApp.jsx';

function titleFor(path) {
  if (path === '/') return 'Aera Market — Marketplace for Digital Products';
  if (path.startsWith('/browse')) return 'Browse the catalog — Aera Market';
  if (path.startsWith('/creators')) return 'Sell on Aera Market';
  if (path.startsWith('/admin')) return 'Admin — Aera Market';
  return 'Aera Market';
}

function AppInner() {
  const { path } = useRouter();
  const { ready } = useAuth();

  useEffect(() => { document.title = titleFor(path); }, [path]);

  if (!ready) {
    return <div style={{ padding: 80, color: 'var(--muted)', fontFamily: 'var(--font)' }}>Loading Aera Market…</div>;
  }

  // Admin keeps its own chrome (sidebar shell), no marketplace header/footer.
  if (path === '/admin' || path.startsWith('/admin/')) return <AdminApp />;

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
  else if (path === '/creator/signup') page = <CreatorAuth mode="signup" key="su" />;
  else if (path === '/creator/login') page = <CreatorAuth mode="login" key="li" />;
  else if (path === '/creator/onboarding') page = <Onboarding />;
  else if (path === '/creator/dashboard') page = <CreatorDashboard />;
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
      {page}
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
