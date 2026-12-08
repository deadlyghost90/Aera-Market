import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useRouter } from '../lib/router.jsx';
import { money, pctOff } from '../lib/format.js';
import { useCart } from '../lib/index.js';
import { Reveal } from '../site/index.js';
import { ArrowLeft, ArrowRight, ChevronRight, Zap, ShieldCheck, BadgeCheck, Percent } from 'lucide-react';

/* Landing page — layout, palette and type follow the Figma reference
   ("E-commerce Landing Page", node 5:797). Content is served by the API;
   nothing on this page is hard-coded inventory. */

const HERO_SLIDES = [
  { kicker: 'Discover the Latest Deals\u00a0\u2013', accent: 'Up to 50% Off!', img: 'photo-1498050108023-c5249f4df085', to: '/browse?deals=1', cta: 'Shop Now' },
  { kicker: 'Fresh Drops From Creators\u00a0\u2013', accent: 'New Arrivals Weekly!', img: 'photo-1499951360447-b19be8fe80f5', to: '/browse?sort=newest', cta: 'Explore New' },
  { kicker: 'Everything For Your Stack\u00a0\u2013', accent: 'One Marketplace.', img: 'photo-1461749280684-dccba630e2f6', to: '/browse', cta: 'Start Exploring' }
];

export default function Landing() {
  const [catalog, setCatalog] = useState({ categories: [], products: [] });
  const [stores, setStores] = useState([]);
  const [slide, setSlide] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch('/api/catalog').then(r => r.json()).catch(() => ({ categories: [], products: [] })),
      fetch('/api/stores').then(r => r.json()).catch(() => ({ stores: [] }))
    ]).then(([c, s]) => { setCatalog(c); setStores(s.stores || []); setLoading(false); });
  }, []);

  const products = catalog.products;
  const featured = useMemo(() => products.filter(p => p.featured), [products]);
  const deals = useMemo(() => products.filter(p => p.compareAtPrice && p.compareAtPrice > p.price), [products]);
  const trending = useMemo(() => products.filter(p => !p.featured), [products]);
  const hero = HERO_SLIDES[slide];

  // Bento picks (Figma structure: fashion card / accessory grid / promo stack)
  const bentoMain = featured[0] || products[0];
  const bentoMiddles = useMemo(() => {
    const cats = catalog.categories.map(c => c.slug);
    const mid = [];
    for (const c of cats) { mid.push(...products.filter(p => p.categorySlug === c)); if (mid.length >= 4) break; }
    return mid.slice(0, 4);
  }, [products, catalog]);
  const promoA = featured[1] || products[1];
  const promoB = featured[2] || products[2];

  const catName = slug => (catalog.categories.find(c => c.slug === slug) || {}).name || slug.replace(/-/g, ' ');
  const bestSelling = useMemo(
    () => [...products].sort((a, b) => (b.downloads - a.downloads) || (b.featured - a.featured)).slice(0, 8),
    [products]
  );

  return (
    <main>
      {/* ===================== Hero (Figma: dark teal, 494px, image right w/ gradient) ===================== */}
      <section className="hero">
        <div className="hero-img" key={'img' + slide} style={{ backgroundImage: `url(https://images.unsplash.com/${hero.img}?auto=format&fit=crop&w=1600&q=80)` }} />
        <div className="container hero-inner">
          <div className="hero-copy">
            <h1 key={'h1' + slide}>{hero.kicker}<em>{hero.accent}</em></h1>
            <Link to={hero.to} className="btn btn-mint" key={'cta' + slide}>{hero.cta} <ArrowRight size={17} /></Link>
          </div>
          <button className="hero-arrow left" onClick={() => setSlide((slide + HERO_SLIDES.length - 1) % HERO_SLIDES.length)} aria-label="Previous slide"><ArrowLeft size={20} /></button>
          <button className="hero-arrow right" onClick={() => setSlide((slide + 1) % HERO_SLIDES.length)} aria-label="Next slide"><ArrowRight size={20} /></button>
          <div className="hero-dots">{HERO_SLIDES.map((_, i) => <i key={i} className={i === slide ? 'on' : ''} onClick={() => setSlide(i)} role="tab" aria-label={`Slide ${i + 1}`} />)}</div>
        </div>
        <div className="hero-brandstrip">
          <div className="container hero-brandstrip-inner">
            <span className="store-chip ghost">Live creator stores</span>
            {stores.length === 0 && !loading && <span className="store-chip ghost">Be the first — open your store</span>}
            {stores.map(s => <Link key={s.id} className="store-chip" to={`/creator/${s.username}`}><b>{s.displayName}</b></Link>)}
            <Link className="store-chip ghost" to="/creators">+ Open your store</Link>
          </div>
        </div>
      </section>

      {/* ===================== Trending drops bento ===================== */}
      <section className="section">
        <div className="container">
          <div className="bento">
            {bentoMain && (
              <Reveal className="bento-card" variant="zoom">
                <h3>{catName(bentoMain.categorySlug)} spotlight</h3>
                <div className="bento-photo" style={{ backgroundImage: `url(${bentoMain.images[0]})` }} />
                <Link to={`/product/${bentoMain.slug}`} className="btn btn-mint btn-sm bento-cta">Shop Now</Link>
              </Reveal>
            )}
            <Reveal className="bento-card" variant="zoom" delay={90}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <h3>Tools &amp; templates</h3>
                <Link to="/browse" className="bento-link">See more</Link>
              </div>
              <div className="bento-mini-grid">
                {bentoMiddles.map(p => (
                  <Link key={p.id} to={`/product/${p.slug}`} className="bento-mini">
                    <img src={p.images[0]} alt={p.title} loading="lazy" />
                    <span>{p.title.length > 26 ? p.title.slice(0, 26) + '…' : p.title}</span>
                  </Link>
                ))}
                {bentoMiddles.length === 0 && <p className="desc">Catalog is empty — publish the first product from the admin panel.</p>}
              </div>
            </Reveal>
            <div className="bento-stack">
              {promoA && (
                <Reveal className="bento-promo" variant="right" delay={140}>
                  <img src={promoA.images[0]} alt={promoA.title} loading="lazy" />
                  <div>
                    {pctOff(promoA.price, promoA.compareAtPrice) && <span className="off-badge">{pctOff(promoA.price, promoA.compareAtPrice)}% OFF</span>}
                    <b>{promoA.title}</b>
                    <span className="price">{money(promoA.price)}</span>
                  </div>
                  <Link to={`/product/${promoA.slug}`} className="btn btn-teal btn-sm promo-cta">Shop Now</Link>
                </Reveal>
              )}
              {promoB && (
                <Reveal className="bento-promo" variant="right" delay={220}>
                  <img src={promoB.images[0]} alt={promoB.title} loading="lazy" />
                  <div>
                    <b>{promoB.title}</b>
                    <span className="price">{money(promoB.price)}</span>
                  </div>
                  <Link to={`/product/${promoB.slug}`} className="btn btn-teal btn-sm promo-cta">Shop Now</Link>
                </Reveal>
              )}
              {!promoA && !promoB && <div className="empty-state">Featured promos appear here once the catalog grows.</div>}
            </div>
          </div>
        </div>
      </section>

      {/* ===================== Marketplace pulse (real counts from the API) ===================== */}
      <section className="section" style={{ paddingTop: 34 }}>
        <div className="container">
          <div className="stats-band">
            <Reveal className="stat-g" delay={0}>
              <div className="num"><CountUp to={products.length} /></div>
              <small>Digital products</small>
            </Reveal>
            <Reveal className="stat-g" delay={80}>
              <div className="num"><CountUp to={catalog.categories.length} /></div>
              <small>Curated categories</small>
            </Reveal>
            <Reveal className="stat-g" delay={160}>
              <div className="num"><CountUp to={stores.length} /></div>
              <small>Live creator stores</small>
            </Reveal>
            <Reveal className="stat-g" delay={240}>
              <div className="num"><CountUp to={24} /><em>/7</em></div>
              <small>Instant delivery</small>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ===================== Trending Product (Figma heading + View All pill) ===================== */}
      <section className="section">
        <div className="container">
          <Reveal className="section-head">
            <h2>Trending Product</h2>
            <Link to="/browse" className="btn btn-outline btn-sm">View All</Link>
          </Reveal>
          <div className="product-grid">
            {products.slice(0, 3).map(p => <TrendCard key={p.id} p={p} />)}
            {catalog.categories[0] && (
              <Reveal className="collection-card" variant="zoom" delay={120}>
                <h3 style={{ textTransform: 'capitalize' }}>{catalog.categories[0].name} collection</h3>
                <div className="collection-items">
                  {products.filter(p => p.categorySlug === catalog.categories[0].slug).slice(0, 4).map(p => (
                    <Link key={p.id} to={`/product/${p.slug}`} className="collection-item">
                      <img src={p.images[0]} alt={p.title} loading="lazy" />
                      <span className="pr">{money(p.price)}</span>
                    </Link>
                  ))}
                </div>
                <Link to={`/browse?category=${catalog.categories[0].slug}`} className="btn btn-outline btn-sm" style={{ marginTop: 16, width: '100%' }}>View All</Link>
              </Reveal>
            )}
          </div>
          {loading && <p className="muted">Loading catalog…</p>}
        </div>
      </section>

      {/* ===================== Start exploring now (category cards) ===================== */}
      <section className="section">
        <div className="container">
          <Reveal className="section-head">
            <h2>Start exploring now</h2>
            <Link to="/browse" className="btn btn-outline btn-sm">View All</Link>
          </Reveal>
          <div className="cat-grid">
            {catalog.categories.slice(0, 6).map(c => {
              const sample = products.find(p => p.categorySlug === c.slug);
              return (
                <Link key={c.slug} to={`/browse?category=${c.slug}`} className="cat-card">
                  {sample ? <img src={sample.images[0]} alt={c.name} loading="lazy" /> : <div className="cat-emoji">{c.icon}</div>}
                  <span>{c.name}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* ===================== Best selling (real download counts) ===================== */}
      <section className="section">
        <div className="container">
          <Reveal className="section-head">
            <h2>Best selling product</h2>
            <Link to="/browse" className="btn btn-outline btn-sm">View All</Link>
          </Reveal>
          <div className="deal-grid">
            {bestSelling.slice(0, 7).map((p, i) => (
              <DealTile key={p.id} p={p} wide={i === 4} index={i} />
            ))}
            {bestSelling.length === 0 && <div className="empty-state" style={{ gridColumn: '1/-1' }}>No published products yet.</div>}
          </div>
        </div>
      </section>

      {/* ===================== Limited-Time Deal ===================== */}
      {deals.length > 0 && (
        <section className="section">
          <div className="container">
            <Reveal className="section-head">
              <h2>Limited-Time Deal</h2>
              <Link to="/browse?deals=1" className="btn btn-outline btn-sm">View All</Link>
            </Reveal>
            <div className="product-grid">
              {deals.slice(0, 4).map(p => <TrendCard key={p.id} p={p} />)}
            </div>
          </div>
        </section>
      )}

      {/* ===================== Our Happy Customers (real verified reviews only) ===================== */}
      <section className="section">
        <div className="container">
          <Reveal className="section-head center">
            <h2 style={{ color: 'var(--green-500)' }}>Our Happy Customers</h2>
            <p className="section-sub">Don't just take our word for it — see what verified buyers say about products they actually purchased on Aera Market.</p>
          </Reveal>
          <TestimonialBand />
          <div className="testi-cta">
            <Link to="/creators" className="btn btn-teal">GET STARTED</Link>
          </div>
        </div>
      </section>

      {/* ===================== Why Aera Market ===================== */}
      <section className="section">
        <div className="container">
          <Reveal className="section-head center">
            <span className="eyebrow">Why Aera Market</span>
            <h2>Built for buyers <em style={{ fontStyle: 'italic', color: 'var(--green-500)' }}>and</em> creators</h2>
          </Reveal>
          <div className="why-grid">
            <Reveal className="why-card" delay={0}>
              <div className="ic"><Zap size={24} strokeWidth={1.9} /></div>
              <h3>Instant delivery</h3>
              <p>Your files land in your library the moment payment clears — no shipping, no waiting, anywhere in the world.</p>
            </Reveal>
            <Reveal className="why-card" delay={80}>
              <div className="ic"><ShieldCheck size={24} strokeWidth={1.9} /></div>
              <h3>Secure checkout</h3>
              <p>Every payment is confirmed through signature-verified webhooks, so orders and downloads stay protected.</p>
            </Reveal>
            <Reveal className="why-card" delay={160}>
              <div className="ic"><BadgeCheck size={24} strokeWidth={1.9} /></div>
              <h3>Verified creators</h3>
              <p>Stores go through onboarding before they can publish — you always know who you are buying from.</p>
            </Reveal>
            <Reveal className="why-card" delay={240}>
              <div className="ic"><Percent size={24} strokeWidth={1.9} /></div>
              <h3>Fair revenue share</h3>
              <p>Creators keep the majority of every sale, with transparent earnings and no hidden platform cuts.</p>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ===================== How it works ===================== */}
      <section className="section">
        <div className="container">
          <Reveal className="section-head center">
            <span className="eyebrow">How it works</span>
            <h2>From discovery to download in three steps</h2>
          </Reveal>
          <div className="how-grid">
            <Reveal className="how-card" delay={0}>
              <h3>Browse &amp; pick</h3>
              <p>Explore the catalog by category, compare verified buyer reviews and find the right asset for your project.</p>
            </Reveal>
            <Reveal className="how-card" delay={100}>
              <h3>Check out securely</h3>
              <p>Pay through the protected checkout. Your order is confirmed in real time and tied to your account.</p>
            </Reveal>
            <Reveal className="how-card" delay={200}>
              <h3>Download instantly</h3>
              <p>Your files arrive in your library right away — re-download them anytime from your account page.</p>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ===================== Creator CTA band ===================== */}
      <section className="section" style={{ paddingBottom: 56 }}>
        <div className="container">
          <Reveal className="cook-band" variant="zoom">
            <div className="cook-inner">
              <div>
                <h2>Make something great? <em>Sell it here.</em></h2>
                <p>Open your store, upload your products and reach buyers on market.aeraint.online. Onboarding takes minutes — your store goes live the same day.</p>
              </div>
              <div className="actions">
                <Link to="/creator/signup" className="btn btn-mint glow-pulse">Become a seller <ArrowRight size={17} /></Link>
                <Link to="/creators" className="btn glass-dark" style={{ color: '#fff' }}>Learn more <ChevronRight size={16} /></Link>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </main>
  );
}

/* Animated counter that starts when scrolled into view (real values only). */
function CountUp({ to, duration = 1100 }) {
  const ref = useRef(null);
  const [val, setVal] = useState(0);
  const started = useRef(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const run = () => {
      const t0 = performance.now();
      const tick = now => {
        const p = Math.min((now - t0) / duration, 1);
        setVal(Math.round(to * (1 - Math.pow(1 - p, 3))));
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    if (typeof IntersectionObserver === 'undefined') { setVal(to); return; }
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting && !started.current) { started.current = true; run(); io.disconnect(); } });
    }, { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, [to, duration]);
  return <span ref={ref}>{val}</span>;
}

/* Product card inline variant (shares .pcard styles) with Add-to-cart */
function TrendCard({ p }) {
  const { add } = useCart();
  const [added, setAdded] = useState(false);
  const { navigate } = useRouter();
  const off = pctOff(p.price, p.compareAtPrice);
  const stars = p.reviewStats ? '★'.repeat(Math.round(p.reviewStats.avg)) + '☆'.repeat(5 - Math.round(p.reviewStats.avg)) : null;
  return (
    <article className="pcard">
      <Link to={`/product/${p.slug}`} className="pcard-img">
        <img src={p.images[0]} alt={p.title} loading="lazy" />
      </Link>
      <h3><Link to={`/product/${p.slug}`}>{p.title}</Link></h3>
      <p className="desc">{p.description}</p>
      {stars && (
        <div className="pcard-stars">
          <span className="stars">{stars}</span>
          <span>({p.reviewStats.count} {p.reviewStats.count === 1 ? 'review' : 'reviews'})</span>
        </div>
      )}
      <div className="pcard-price">
        <span className="now">{money(p.price)}</span>
        {p.compareAtPrice && <span className="was">{money(p.compareAtPrice)}</span>}
        {off && <span className="off">{off}% Off</span>}
      </div>
      <div className="pcard-actions">
        <button className="view" onClick={() => navigate(`/product/${p.slug}`)}>View Details</button>
        <button className="btn btn-green btn-sm" onClick={() => { add(p.id); setAdded(true); setTimeout(() => setAdded(false), 1400); }}>
          {added ? 'Added ✓' : 'Add to cart'}
        </button>
      </div>
    </article>
  );
}

/* Deal tiles (Figma: photo tiles with price pill + Visit store / Buy now) */
function DealTile({ p, wide, index }) {
  const { add } = useCart();
  const { navigate } = useRouter();
  const cta = index % 2 === 0
    ? { label: 'Visit store', cls: '', onClick: () => p.storeUsername ? navigate(`/creator/${p.storeUsername}`) : navigate(`/product/${p.slug}`) }
    : { label: 'Buy Now', cls: 'dark', onClick: () => { add(p.id); navigate('/cart'); } };
  return (
    <div className={'deal-tile' + (wide ? ' wide' : '')}>
      <img src={p.images[0]} alt={p.title} loading="lazy" />
      <span className="price-tag">{money(p.price)}</span>
      <button className={'cta ' + cta.cls} onClick={cta.onClick}>
        {cta.label} <ChevronRight size={14} />
      </button>
    </div>
  );
}

/* Testimonials: rendered from real reviews in the database only. */
function TestimonialBand() {
  const [reviews, setReviews] = useState(null);
  useEffect(() => {
    fetch('/api/reviews/latest').then(r => r.ok ? r.json() : { reviews: [] }).then(d => setReviews(d.reviews || [])).catch(() => setReviews([]));
  }, []);
  if (reviews === null) return <p style={{ textAlign: 'center', color: 'var(--muted)' }}>Loading reviews…</p>;
  if (reviews.length === 0) {
    return (
      <div className="review-box" style={{ maxWidth: 680, margin: '0 auto', textAlign: 'center' }}>
        Verified-buyer reviews will appear here as customers review their purchases.
        Aera Market never displays invented testimonials — every quote you will see is tied to a real order.
      </div>
    );
  }
  return (
    <div className="testi-grid">
      {reviews.slice(0, 6).map((r, i) => (
        <Reveal key={r.id} className={'testi-card' + (i === 1 ? ' hl' : '')} variant="zoom" delay={i * 70}>
          <div className="testi-top">
            <b>{r.authorName}</b>
            <span className="stars">{'★'.repeat(r.rating)}</span>
          </div>
          <p>“{r.body}”</p>
        </Reveal>
      ))}
    </div>
  );
}
