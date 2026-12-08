import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useRouter } from '../lib/router.jsx';
import { money, pctOff } from '../lib/format.js';
import { useCart } from '../lib/index.js';
import { useMarketLive, LiveDot } from '../lib/live.jsx';
import { Reveal } from '../site/index.js';
import { ArrowLeft, ArrowRight, ChevronRight, Zap, ShieldCheck, BadgeCheck, Percent, Store } from 'lucide-react';

/* Landing page — layout follows the approved reference shot (dark hero with
   bold uppercase headline, category tiles row, Trending Product, best deals,
   best selling, Latest from Creators, real testimonials). ALL content streams
   from the shared realtime snapshot (src/lib/live.jsx): a product published in
   the Studio appears here in milliseconds — nothing is hard-coded. */

const HERO_SLIDES = [
  { kicker: 'Fresh drops every week —', accent: 'MORE AND MORE', sub: 'Check out the newest tools, templates and game assets from verified creators.', img: 'photo-1498050108023-c5249f4df085', to: '/browse?sort=newest', cta: 'Shop Now' },
  { kicker: 'Discover the latest deals —', accent: 'UP TO 50% OFF', sub: 'Limited-time prices on premium digital products. Instant delivery, worldwide.', img: 'photo-1461749280684-dccba630e2f6', to: '/browse?deals=1', cta: 'Grab a Deal' },
  { kicker: 'Everything for your stack —', accent: 'ONE MARKETPLACE', sub: 'Source code, UI kits, plugins and Minecraft resources — all in one place.', img: 'photo-1499951360447-b19be8fe80f5', to: '/browse', cta: 'Start Exploring' }
];

export default function Landing() {
  const { products, categories, stores, reviews, stats, ts } = useMarketLive();
  const [slide, setSlide] = useState(0);
  const loading = ts === 0;

  const featured = useMemo(() => products.filter(p => p.featured), [products]);
  const deals = useMemo(() => products.filter(p => p.compareAtPrice && p.compareAtPrice > p.price), [products]);
  const trending = useMemo(() => {
    const pick = featured[0] ? products.filter(p => p.id !== featured[0].id) : products;
    return pick.filter(p => !featured.some(f => f.id === p.id)).slice(0, 3);
  }, [products, featured]);
  const hero = HERO_SLIDES[slide];

  // Bento picks (reference structure: spotlight card / mini grid / promo stack)
  const bentoMain = featured[0] || products[0];
  const bentoMiddles = useMemo(() => {
    const mid = [];
    for (const c of categories) { mid.push(...products.filter(p => p.categorySlug === c.slug)); if (mid.length >= 4) break; }
    return mid.slice(0, 4);
  }, [products, categories]);
  const promoA = featured[1] || products[1];
  const promoB = featured[2] || products[2];

  const catName = slug => (categories.find(c => c.slug === slug) || {}).name || slug.replace(/-/g, ' ');
  const bestSelling = useMemo(
    () => [...products].sort((a, b) => (b.downloads - a.downloads) || (b.featured - a.featured)).slice(0, 8),
    [products]
  );

  return (
    <main>
      {/* ===================== Hero (dark photo, bold uppercase headline) ===================== */}
      <section className="hero">
        <div className="hero-img" key={'img' + slide} style={{ backgroundImage: `url(https://images.unsplash.com/${hero.img}?auto=format&fit=crop&w=1600&q=80)` }} />
        <div className="container hero-inner">
          <div className="hero-copy">
            <h1 key={'h1' + slide}>
              <span className="hero-kicker">{hero.kicker}</span>
              <em>{hero.accent}</em>
              <span className="hero-sub">{hero.sub}</span>
            </h1>
            <Link to={hero.to} className="btn btn-mint" key={'cta' + slide}>{hero.cta} <ArrowRight size={17} /></Link>
          </div>
          <button className="hero-arrow left" onClick={() => setSlide((slide + HERO_SLIDES.length - 1) % HERO_SLIDES.length)} aria-label="Previous slide"><ArrowLeft size={20} /></button>
          <button className="hero-arrow right" onClick={() => setSlide((slide + 1) % HERO_SLIDES.length)} aria-label="Next slide"><ArrowRight size={20} /></button>
          <div className="hero-dots">{HERO_SLIDES.map((_, i) => <i key={i} className={i === slide ? 'on' : ''} onClick={() => setSlide(i)} role="tab" aria-label={`Slide ${i + 1}`} />)}</div>
          <div className="hero-live"><LiveDot /></div>
        </div>
        <div className="hero-brandstrip">
          <div className="container hero-brandstrip-inner">
            <span className="store-chip ghost">Live creator stores</span>
            {stores.map(s => <Link key={s.id} className="store-chip" to={`/creator/${s.username}`}><b>{s.displayName}</b></Link>)}
            <Link className="store-chip ghost" to="/creators">+ Open your store</Link>
          </div>
        </div>
      </section>

      {/* ===================== Start exploring now — category tiles row ===================== */}
      <section className="section" style={{ paddingTop: 44 }}>
        <div className="container">
          <Reveal className="section-head">
            <h2>Start exploring now</h2>
            <Link to="/browse" className="btn btn-outline btn-sm">View All</Link>
          </Reveal>
          <div className="cat-grid">
            {categories.slice(0, 6).map((c, i) => {
              const sample = products.find(p => p.categorySlug === c.slug);
              return (
                <Reveal key={c.slug} delay={i * 60}>
                  <Link to={`/browse?category=${c.slug}`} className="cat-card">
                    {sample ? <img src={sample.images[0]} alt={c.name} loading="lazy" /> : <div className="cat-emoji">{c.icon}</div>}
                    <span>{c.name}</span>
                  </Link>
                </Reveal>
              );
            })}
            {loading && <p className="muted">Loading catalog…</p>}
          </div>
        </div>
      </section>

      {/* ===================== Marketplace pulse (real counts from the live ledger) ===================== */}
      <section className="section" style={{ paddingTop: 8 }}>
        <div className="container">
          <div className="stats-band">
            <Reveal className="stat-g" delay={0}>
              <div className="num"><CountUp to={(stats && stats.products) || products.length} /></div>
              <small>Digital products</small>
            </Reveal>
            <Reveal className="stat-g" delay={80}>
              <div className="num"><CountUp to={(stats && stats.categories) || categories.length} /></div>
              <small>Curated categories</small>
            </Reveal>
            <Reveal className="stat-g" delay={160}>
              <div className="num"><CountUp to={(stats && stats.stores) || stores.length} /></div>
              <small>Live creator stores</small>
            </Reveal>
            <Reveal className="stat-g" delay={240}>
              <div className="num"><CountUp to={(stats && stats.downloads) || 0} /></div>
              <small>Real downloads served</small>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ===================== Trending Product (reference heading + View All pill) ===================== */}
      <section className="section">
        <div className="container">
          <Reveal className="section-head">
            <h2>Trending Product</h2>
            <Link to="/browse" className="btn btn-outline btn-sm">View All</Link>
          </Reveal>
          <div className="product-grid">
            {trending.map(p => <TrendCard key={p.id} p={p} />)}
            {loading && <p className="muted">Loading products…</p>}
            {categories[0] && !loading && (
              <Reveal className="collection-card" variant="zoom" delay={120}>
                <h3 style={{ textTransform: 'capitalize' }}>{categories[0].name} collection</h3>
                <div className="collection-items">
                  {products.filter(p => p.categorySlug === categories[0].slug).slice(0, 4).map(p => (
                    <Link key={p.id} to={`/product/${p.slug}`} className="collection-item">
                      <img src={p.images[0]} alt={p.title} loading="lazy" />
                      <span className="pr">{money(p.price)}</span>
                    </Link>
                  ))}
                </div>
                <Link to={`/browse?category=${categories[0].slug}`} className="btn btn-outline btn-sm" style={{ marginTop: 16, width: '100%' }}>View All</Link>
              </Reveal>
            )}
          </div>
        </div>
      </section>

      {/* ===================== Best finished deals (photo tiles + price pills) ===================== */}
      <section className="section">
        <div className="container">
          <Reveal className="section-head">
            <h2>Best finished deals</h2>
            <Link to="/browse?deals=1" className="btn btn-outline btn-sm">View All</Link>
          </Reveal>
          <div className="deal-grid">
            {(deals.length ? deals : bestSelling).slice(0, 7).map((p, i) => (
              <DealTile key={p.id} p={p} wide={i === 4} index={i} />
            ))}
            {!loading && bestSelling.length === 0 && <div className="empty-state" style={{ gridColumn: '1/-1' }}>No published products yet — publish the first one from the Creator Studio.</div>}
          </div>
        </div>
      </section>

      {/* ===================== Best selling product (real download counts) ===================== */}
      <section className="section">
        <div className="container">
          <Reveal className="section-head">
            <h2>Best selling product</h2>
            <Link to="/browse" className="btn btn-outline btn-sm">View All</Link>
          </Reveal>
          <div className="cat-grid">
            {bestSelling.slice(0, 6).map((p, i) => (
              <Reveal key={p.id} delay={i * 50}>
                <Link to={`/product/${p.slug}`} className="cat-card selling">
                  <img src={p.images[0]} alt={p.title} loading="lazy" />
                  <span>{p.title.length > 30 ? p.title.slice(0, 30) + '…' : p.title}</span>
                  <span className="pr">{money(p.price)}</span>
                </Link>
              </Reveal>
            ))}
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

      {/* ===================== Latest from Creators (real live stores) ===================== */}
      <section className="section">
        <div className="container">
          <Reveal className="section-head">
            <h2>Latest from Creators</h2>
            <Link to="/creators" className="btn btn-outline btn-sm">Open your store</Link>
          </Reveal>
          <div className="creator-cards">
            {stores.map((s, i) => (
              <Reveal key={s.id} className="creator-card" variant="zoom" delay={i * 80}>
                <span className="creator-avatar">{(s.displayName || 'A').slice(0, 1).toUpperCase()}</span>
                <h3><Link to={`/creator/${s.username}`}>{s.displayName}</Link></h3>
                <p className="desc">{s.bio}</p>
                <div className="creator-meta">
                  <span><Store size={14} /> {s.productCount || products.filter(p => p.storeUsername === s.username).length} products</span>
                </div>
                <Link to={`/creator/${s.username}`} className="btn btn-green btn-sm">Visit store <ChevronRight size={14} /></Link>
              </Reveal>
            ))}
            {!loading && stores.length === 0 && (
              <div className="empty-state" style={{ gridColumn: '1/-1' }}>
                No creator stores are live yet — open yours in minutes from the <Link to="/creator/signup">Creator Studio</Link>.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ===================== Our Happy Customers (real verified reviews only) ===================== */}
      <section className="section">
        <div className="container">
          <Reveal className="section-head center">
            <h2 style={{ color: 'var(--green-500)' }}>Our Happy Customers</h2>
            <p className="section-sub">Don't just take our word for it — see what verified buyers say about products they actually purchased on Aera Market.</p>
          </Reveal>
          <TestimonialBand reviews={reviews} loading={loading} />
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

/* Deal tiles (reference: photo tiles with price pill + Visit store / Buy now) */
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

/* Testimonials: rendered from real reviews in the live ledger only. */
function TestimonialBand({ reviews, loading }) {
  if (loading) return <p style={{ textAlign: 'center', color: 'var(--muted)' }}>Loading reviews…</p>;
  if (!reviews || reviews.length === 0) {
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
