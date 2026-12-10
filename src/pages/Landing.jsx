import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useRouter } from '../lib/router.jsx';
import { money, pctOff } from '../lib/format.js';
import { useCart } from '../lib/index.js';
import { useMarketLive, LiveDot } from '../lib/live.jsx';
import { Reveal } from '../site/index.js';
import { CatIcon } from '../lib/catIcons.jsx';
import { ArrowLeft, ArrowRight, ChevronRight, Zap, ShieldCheck, BadgeCheck, Percent, Check, ShoppingCart, Heart } from 'lucide-react';

/* Landing page — hero + category chips + product grid follow the ZERO
   reference shot (light rounded hero card, centered copy with teal gradient
   title, real product photo right, circular category chips, "Everyone's
   Favourite" grid with image tiles, corner tags and "% OFF" rows). Creator
   sections stay OUT of the main store — the only seller entry point is the
   "Become A Seller" button in the header. ALL content streams from the shared
   realtime snapshot (src/lib/live.jsx): a product published in the Studio
   appears here in milliseconds — nothing is hard-coded, no emoji anywhere. */

const FALLBACK_SLIDES = [
  { productTitle: 'Aera Market Catalog', category: 'Digital products marketplace', price: null, off: null, img: 'photo-1498050108023-c5249f4df085', to: '/browse' },
  { productTitle: 'New Arrivals', category: 'Fresh drops every week', price: null, off: null, img: 'photo-1461749280684-dccba630e2f6', to: '/browse?sort=newest' },
  { productTitle: 'Best Deals', category: 'Limited launch pricing', price: null, off: null, img: 'photo-1499951360447-b19be8fe80f5', to: '/browse?deals=1' }
];

export default function Landing() {
  const { products, categories, reviews, stats, ts } = useMarketLive();
  const [slide, setSlide] = useState(0);
  const loading = ts === 0;

  const featured = useMemo(() => products.filter(p => p.featured), [products]);
  const catName = slug => (categories.find(c => c.slug === slug) || {}).name || slug.replace(/-/g, ' ');

  /* Hero slides are REAL products from the live ledger — featured first. */
  const slides = useMemo(() => {
    const picks = [...featured, ...products.filter(p => !p.featured)].slice(0, 4);
    if (!picks.length) return FALLBACK_SLIDES;
    return picks.map(p => ({
      productTitle: p.title || 'Featured drop',
      category: catName(p.categorySlug),
      price: money(p.price),
      off: pctOff(p.price, p.compareAtPrice),
      img: p.images[0],
      to: `/product/${p.slug}`
    }));
  }, [products, featured, categories]);

  const hero = slides[Math.min(slide, slides.length - 1)];

  // Auto-advance the hero every 6.5s (pauses while the tab is hidden).
  useEffect(() => {
    if (typeof document === 'undefined' || document.hidden) return;
    const t = setInterval(() => setSlide(s => (s + 1) % slides.length), 6500);
    return () => clearInterval(t);
  }, [slides.length]);

  const deals = useMemo(() => products.filter(p => p.compareAtPrice && p.compareAtPrice > p.price), [products]);
  const favourites = useMemo(() => {
    const ordered = [...featured, ...products.filter(p => !p.featured)];
    return ordered.slice(0, 8);
  }, [products, featured]);
  const trending = useMemo(() => {
    const pick = featured[0] ? products.filter(p => p.id !== featured[0].id) : products;
    return pick.filter(p => !featured.some(f => f.id === p.id)).slice(0, 3);
  }, [products, featured]);
  const bestSelling = useMemo(
    () => [...products].sort((a, b) => (b.downloads - a.downloads) || (b.featured - a.featured)).slice(0, 8),
    [products]
  );

  const catSample = slug => products.find(p => p.categorySlug === slug);

  return (
    <main>
      {/* ============ Hero v2 — editorial copy + layered real-product visual ============ */}
      <section className="hero-wrap">
        <div className="container">
          <div className="hero-card">
            <div className="hero-copy">
              <span className="hero-brandmark"><i>A</i> AERA<b>MARKET</b></span>
              <p className="hero-kicker">{hero.category}</p>
              <h1 className="hero-title">Everything digital,<br /><em>in one market.</em></h1>
              <p className="hero-sub">
                Templates, source code, plugins and game assets from verified creators —
                checked out securely and delivered to your library instantly.
              </p>
              <div className="hero-cta-row">
                <Link to="/browse" className="hero-cta">Shop the catalog <ArrowRight size={16} /></Link>
                <Link to="/browse?deals=1" className="hero-cta ghost">Today&apos;s deals <Percent size={15} /></Link>
              </div>
              <div className="hero-trust">
                <span className="t"><ShieldCheck size={15} /> Instant delivery</span>
                <span className="t"><BadgeCheck size={15} /> Verified creators</span>
                <span className="t"><LiveDot /></span>
              </div>
            </div>
            <div className="hero-visual">
              <div className="hero-photo">
                <img key={'ph' + slide}
                  src={hero.img.startsWith('photo-') ? `https://images.unsplash.com/${hero.img}?auto=format&fit=crop&w=1200&q=80` : hero.img}
                  alt={hero.productTitle} />
              </div>
              {hero.price && (
                <div className="hero-chip price" key={'cp' + slide}>
                  {hero.off ? <span className="off-badge">−{hero.off}%</span> : null}
                  <b>{hero.price}</b>
                </div>
              )}
              <Link to={hero.to} className="hero-chip product" key={'cpd' + slide}>
                <span><small>Featured drop</small><b>{hero.productTitle}</b></span>
                <ArrowRight size={15} />
              </Link>
              <div className="hero-chip dl" key={'cd' + slide}><Zap size={14} /> Instant download</div>
              <Link to={hero.to} className="hero-visual-link" aria-label={hero.productTitle}></Link>
              <button className="hero-arrow left" onClick={() => setSlide((slide + slides.length - 1) % slides.length)} aria-label="Previous slide"><ArrowLeft size={19} /></button>
              <button className="hero-arrow right" onClick={() => setSlide((slide + 1) % slides.length)} aria-label="Next slide"><ArrowRight size={19} /></button>
            </div>
            <div className="hero-dots">{slides.map((_, i) => <i key={i} className={i === slide ? 'on' : ''} onClick={() => setSlide(i)} role="tab" aria-label={`Slide ${i + 1}`} />)}</div>
          </div>
        </div>
      </section>

      {/* ============ Circular category chips (reference row under the hero) ============ */}
      <section className="chip-strip">
        <div className="container chip-row">
          {categories.slice(0, 6).map(c => {
            const sample = catSample(c.slug);
            return (
              <Link key={c.slug} to={`/browse?category=${c.slug}`} className="chip">
                <span className="chip-img">
                  {sample ? <img src={sample.images[0]} alt={c.name} loading="lazy" /> : <CatIcon slug={c.slug} size={26} />}
                </span>
                <span className="chip-label">{c.name}</span>
              </Link>
            );
          })}
          {loading && <p className="muted" style={{ width: '100%', textAlign: 'center' }}>Loading catalog…</p>}
        </div>
      </section>

      {/* ============ Everyone's Favourite (reference product grid) ============ */}
      <section className="section" style={{ paddingTop: 26 }}>
        <div className="container">
          <Reveal className="fav-head">
            <h2>Everyone's Favourite</h2>
            <Link to="/browse" className="view-pill">View all <ArrowRight size={15} /></Link>
          </Reveal>
          <div className="fav-grid">
            {favourites.map(p => <FavCard key={p.id} p={p} tag={favTag(p, featured, catName)} />)}
            {loading && <p className="muted">Loading products…</p>}
            {!loading && favourites.length === 0 && (
              <div className="empty-state" style={{ gridColumn: '1/-1' }}>
                The live catalog is warming up — published products appear here in real time.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ============ Marketplace pulse (real counts from the live ledger) ============ */}
      <section className="section" style={{ paddingTop: 20 }}>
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
              <div className="num"><CountUp to={(stats && stats.stores) || 0} /></div>
              <small>Live creator stores</small>
            </Reveal>
            <Reveal className="stat-g" delay={240}>
              <div className="num"><CountUp to={(stats && stats.downloads) || 0} /></div>
              <small>Real downloads served</small>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ============ Trending Product ============ */}
      <section className="section">
        <div className="container">
          <Reveal className="section-head">
            <h2>Trending Product</h2>
            <Link to="/browse" className="view-pill">View all <ArrowRight size={15} /></Link>
          </Reveal>
          <div className="product-grid">
            {trending.map(p => <FavCard key={p.id} p={p} tag={favTag(p, featured, catName)} />)}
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

      {/* ============ Best finished deals (photo tiles + price pills) ============ */}
      <section className="section">
        <div className="container">
          <Reveal className="section-head">
            <h2>Best finished deals</h2>
            <Link to="/browse?deals=1" className="view-pill">View all <ArrowRight size={15} /></Link>
          </Reveal>
          <div className="deal-grid">
            {(deals.length ? deals : bestSelling).slice(0, 7).map((p, i) => (
              <DealTile key={p.id} p={p} wide={i === 4} index={i} />
            ))}
            {!loading && bestSelling.length === 0 && <div className="empty-state" style={{ gridColumn: '1/-1' }}>No published products yet — the catalog updates live as sellers publish.</div>}
          </div>
        </div>
      </section>

      {/* ============ Best selling product (real download counts) ============ */}
      <section className="section">
        <div className="container">
          <Reveal className="section-head">
            <h2>Best selling product</h2>
            <Link to="/browse" className="view-pill">View all <ArrowRight size={15} /></Link>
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

      {/* ============ Limited-Time Deal ============ */}
      {deals.length > 0 && (
        <section className="section">
          <div className="container">
            <Reveal className="section-head">
              <h2>Limited-Time Deal</h2>
              <Link to="/browse?deals=1" className="view-pill">View all <ArrowRight size={15} /></Link>
            </Reveal>
            <div className="product-grid">
              {deals.slice(0, 4).map(p => <FavCard key={p.id} p={p} tag={{ text: 'Limited Deal', deal: true }} />)}
            </div>
          </div>
        </section>
      )}

      {/* ============ Our Happy Customers (real verified reviews only) ============ */}
      <section className="section">
        <div className="container">
          <Reveal className="section-head center">
            <h2 style={{ color: 'var(--green-500)' }}>Our Happy Customers</h2>
            <p className="section-sub">Don't just take our word for it — see what verified buyers say about products they actually purchased on Aera Market.</p>
          </Reveal>
          <TestimonialBand reviews={reviews} loading={loading} />
          <div className="testi-cta">
            <Link to="/browse" className="btn btn-teal">START EXPLORING</Link>
          </div>
        </div>
      </section>

      {/* ============ Why Aera Market ============ */}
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

      {/* ============ How it works ============ */}
      <section className="section" style={{ paddingBottom: 56 }}>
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
    </main>
  );
}

/* Corner tag for a product tile — featured → Best Seller, discount → Limited
   Deal (red), otherwise the category name. Real signals only, no emoji. */
function favTag(p, featured, catName) {
  if (featured.some(f => f.id === p.id)) return { text: 'Best Seller', deal: false };
  if (p.compareAtPrice && p.compareAtPrice > p.price) return { text: 'Limited Deal', deal: true };
  const name = catName(p.categorySlug);
  return { text: name.length > 22 ? name.slice(0, 22) : name, deal: false };
}

/* Product card in the ZERO reference style: gray image tile with a corner
   tag, hover add-to-cart, and a bold name + "% OFF" row underneath. */
function FavCard({ p, tag }) {
  const { add, saved, toggleSaved } = useCart();
  const [added, setAdded] = useState(false);
  const off = pctOff(p.price, p.compareAtPrice);
  const isSaved = saved.includes(p.id);
  return (
    <Reveal variant="zoom" className="fav-reveal">
      <article className="fav-card">
        <Link to={`/product/${p.slug}`} className="fav-tile" aria-label={p.title}>
          <span className={tag.deal ? 'fav-tag deal' : 'fav-tag'}>{tag.text}</span>
          <img src={p.images[0]} alt={p.title} loading="lazy" />
          <button
            className={'fav-heart' + (isSaved ? ' saved' : '')}
            onClick={e => { e.preventDefault(); toggleSaved(p.id); }}
            title={isSaved ? 'Remove from saved' : 'Save for later'}
            aria-label={isSaved ? 'Remove from saved' : 'Save for later'}>
            <Heart size={15} fill={isSaved ? 'currentColor' : 'none'} />
          </button>
          <button
            className="fav-add"
            onClick={e => { e.preventDefault(); add(p.id); setAdded(true); setTimeout(() => setAdded(false), 1400); }}>
            {added ? <><Check size={14} /> Added</> : <><ShoppingCart size={14} /> Add to cart</>}
          </button>
        </Link>
        <div className="fav-meta">
          <Link to={`/product/${p.slug}`} className="fav-name">{p.title}</Link>
          <span className={off ? 'fav-off' : 'fav-off price'}>{off ? `${off}% OFF` : money(p.price)}</span>
        </div>
      </article>
    </Reveal>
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

/* Deal tiles (photo tiles with price pill + Visit store / Buy now) */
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
