import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useRouter } from '../lib/router.jsx';
import { money, pctOff } from '../lib/format.js';
import { useCart } from '../lib/index.js';
import { useMarketLive, LiveDot } from '../lib/live.jsx';
import { Reveal } from '../site/index.js';
import { CatIcon } from '../lib/catIcons.jsx';
import { ArrowLeft, ArrowRight, ChevronRight, Zap, ShieldCheck, BadgeCheck, Percent, Check, ShoppingCart, Heart, PackageOpen } from 'lucide-react';

/* Landing page — layout follows the marketplace reference shot:
   full-bleed dark-teal hero carousel with left-aligned copy and a real
   product photo on the right, a promo card row (category spotlight,
   mini-grid card, seller banner), a detailed "Trending Products" card grid,
   a "Start exploring now" category tile row, photo-tile "Best selling
   product" banners, a "Limited Time Deal" row and real verified reviews.
   EVERY piece of content streams from the shared realtime snapshot
   (src/lib/live.jsx) — no demo products, no stock photos, no invented
   offers or numbers: when the catalog is empty the page says so and shows
   branded visuals instead. Creator sections stay OUT of the main store —
   the only seller entry point is "Become A Seller" in the header. */

export default function Landing() {
  const { products, categories, reviews, stats, ts } = useMarketLive();
  const [slide, setSlide] = useState(0);
  const loading = ts === 0;

  const featured = useMemo(() => products.filter(p => p.featured), [products]);
  const ordered = useMemo(() => [...featured, ...products.filter(p => !p.featured)], [products, featured]);
  const deals = useMemo(() => products.filter(p => p.compareAtPrice && p.compareAtPrice > p.price), [products]);
  const bestSelling = useMemo(
    () => [...products].sort((a, b) => (b.downloads - a.downloads) || (b.featured - a.featured)).slice(0, 8),
    [products]
  );
  const maxOff = useMemo(() => deals.reduce((m, p) => Math.max(m, pctOff(p.price, p.compareAtPrice) || 0), 0), [deals]);

  const catName = slug => (categories.find(c => c.slug === slug) || {}).name || slug.replace(/-/g, ' ');

  /* Hero slides are REAL products from the live ledger — featured first.
     With an empty catalog the hero falls back to the brand slide: no photo,
     no invented discount, no stock imagery. */
  const slides = useMemo(() => ordered.slice(0, 4).map(p => ({
    title: p.title,
    category: catName(p.categorySlug),
    price: money(p.price),
    off: pctOff(p.price, p.compareAtPrice),
    img: p.images[0] || null,
    to: `/product/${p.slug}`
  })), [ordered, categories]);

  const hasSlides = slides.length > 0;
  const hero = hasSlides ? slides[Math.min(slide, slides.length - 1)] : null;
  const heroTitle = hasSlides && maxOff > 0 ? `Up to ${maxOff}% Off` : 'Everything digital,\nin one market.';

  // Auto-advance the hero every 6.5s (only when there is something to show,
  // and paused while the tab is hidden).
  useEffect(() => {
    if (!hasSlides || typeof document === 'undefined' || document.hidden) return;
    const t = setInterval(() => setSlide(s => (s + 1) % slides.length), 6500);
    return () => clearInterval(t);
  }, [hasSlides, slides.length]);

  const trending = ordered.slice(0, 4);
  const exploreCats = categories.slice(0, 8);

  return (
    <main>
      {/* ============ Hero — full-bleed teal banner carousel (reference shot) ============ */}
      <section className="hero-wrap">
        <div className="hero-inner">
          <div className="hero-copy">
            <p className="hero-kicker">
              {hero ? <>Discover the latest drops <ChevronRight size={15} /></> : <>The digital products marketplace</>}
            </p>
            <h1 className="hero-title">
              {heroTitle.includes('\n')
                ? [heroTitle.split('\n')[0] + ' ', <em key="e">{heroTitle.split('\n')[1]}</em>]
                : heroTitle}
            </h1>
            <p className="hero-sub">
              Templates, source code, plugins and game assets from verified creators —
              checked out securely and delivered to your library instantly.
            </p>
            <div className="hero-cta-row">
              <Link to="/browse" className="hero-cta">Shop Now <ArrowRight size={16} /></Link>
              {maxOff > 0 && <Link to="/browse?deals=1" className="hero-cta ghost">View deals <Percent size={15} /></Link>}
            </div>
            <div className="hero-trust">
              <span className="t"><Zap size={15} /> Instant delivery</span>
              <span className="t"><ShieldCheck size={15} /> Secure checkout</span>
              <span className="t"><BadgeCheck size={15} /> Verified creators</span>
              <span className="t"><LiveDot /></span>
            </div>
          </div>
          <div className="hero-visual">
            {hero && hero.img && (
              <div className="hero-photo">
                <img key={'ph' + slide} src={hero.img} alt={hero.title} />
              </div>
            )}
            {hero && (
              <>
                {hero.price && (
                  <div className="hero-chip price" key={'cp' + slide}>
                    {hero.off ? <span className="off-badge">−{hero.off}%</span> : null}
                    <b>{hero.price}</b>
                  </div>
                )}
                <Link to={hero.to} className="hero-chip product" key={'cpd' + slide}>
                  <span><small>Featured drop</small><b>{hero.title}</b></span>
                  <ArrowRight size={15} />
                </Link>
                <div className="hero-chip dl" key={'cd' + slide}><Zap size={14} /> Instant download</div>
                <Link to={hero.to} className="hero-visual-link" aria-label={hero.title}></Link>
              </>
            )}
            {!hero && (
              <div className="hero-brandmark-visual" aria-hidden="true">
                <span className="bm-glyph"><PackageOpen size={44} strokeWidth={1.5} /></span>
                <span className="bm-word">AERA<b>{' '}MARKET</b></span>
                <span className="bm-note">Real products from real creators appear here the moment they are published.</span>
              </div>
            )}
            {hasSlides && (
              <>
                <button className="hero-arrow left" onClick={() => setSlide((slide + slides.length - 1) % slides.length)} aria-label="Previous slide"><ArrowLeft size={19} /></button>
                <button className="hero-arrow right" onClick={() => setSlide((slide + 1) % slides.length)} aria-label="Next slide"><ArrowRight size={19} /></button>
                <div className="hero-dots">{slides.map((_, i) => <i key={i} className={i === slide ? 'on' : ''} onClick={() => setSlide(i)} role="tab" aria-label={`Slide ${i + 1}`} />)}</div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* ============ Promo row — real categories + seller banner (reference cards) ============ */}
      <section className="promo-wrap">
        <div className="container promo-row">
          <Reveal className="promo-card spotlight" variant="zoom">
            <p className="promo-kicker">Curated catalog</p>
            <h3>Browse by category</h3>
            <p className="promo-sub">{categories.length} curated categories with enforced file rules and fair pricing — every listing checked before it goes live.</p>
            <div className="promo-icons">
              {categories.slice(0, 8).map(c => <span key={c.slug} className="promo-ic" title={c.name}><CatIcon slug={c.slug} size={22} /></span>)}
            </div>
            <Link to="/browse" className="btn btn-mint btn-sm">Shop Now <ArrowRight size={14} /></Link>
          </Reveal>
          <Reveal className="promo-card minigrid" variant="zoom" delay={80}>
            <div className="promo-head">
              <h3>Start exploring now</h3>
              <Link to="/browse" className="view-pill">View all <ArrowRight size={14} /></Link>
            </div>
            <div className="promo-mini">
              {categories.slice(0, 6).map(c => (
                <Link key={c.slug} to={`/browse?category=${c.slug}`} className="promo-mini-item">
                  <span className="mini-ic"><CatIcon slug={c.slug} size={24} /></span>
                  <small>{c.name}</small>
                </Link>
              ))}
              {loading && <p className="muted" style={{ gridColumn: '1/-1' }}>Loading categories…</p>}
            </div>
          </Reveal>
          <div className="promo-col">
            <Reveal className="promo-card seller" variant="zoom" delay={140}>
              <p className="promo-kicker">For creators</p>
              <h3>Sell your digital work</h3>
              <p className="promo-sub">Open a studio, publish in minutes, keep the majority of every sale.</p>
              <Link to="/creator/signup" className="btn btn-teal btn-sm">Become A Seller <ArrowRight size={14} /></Link>
            </Reveal>
            <Reveal className="promo-card support" variant="zoom" delay={200}>
              <p className="promo-kicker">Buyer protection</p>
              <h3>Every order is verified</h3>
              <p className="promo-sub">Signature-checked payments and instant, account-tied downloads.</p>
              <Link to="/contact" className="view-pill">Help center <ArrowRight size={14} /></Link>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ============ Trending Products (detailed reference cards) ============ */}
      <section className="section">
        <div className="container">
          <Reveal className="section-head">
            <h2>Trending Products</h2>
            <Link to="/browse" className="view-pill">View all <ArrowRight size={15} /></Link>
          </Reveal>
          <div className="product-grid">
            {trending.map(p => <TrendCard key={p.id} p={p} catName={catName(p.categorySlug)} />)}
            {loading && <p className="muted">Loading products…</p>}
            {!loading && trending.length === 0 && (
              <div className="empty-state" style={{ gridColumn: '1/-1' }}>
                No products in the live catalog yet. Anything published from a creator Studio appears here in
                real time — nothing is faked or pre-filled.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ============ Start exploring now (category tiles) ============ */}
      {exploreCats.length > 0 && (
        <section className="section">
          <div className="container">
            <Reveal className="section-head">
              <h2>Start exploring now</h2>
              <Link to="/browse" className="view-pill">View all <ArrowRight size={15} /></Link>
            </Reveal>
            <div className="cat-tile-row">
              {exploreCats.map((c, i) => (
                <Reveal key={c.slug} delay={i * 40}>
                  <Link to={`/browse?category=${c.slug}`} className="cat-tile">
                    <span className="cat-tile-img"><CatIcon slug={c.slug} size={30} /></span>
                    <span className="cat-tile-label">{c.name}</span>
                    <small>{products.filter(p => p.categorySlug === c.slug).length} listed</small>
                  </Link>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ============ Best selling product (real download counts) ============ */}
      <section className="section">
        <div className="container">
          <Reveal className="section-head">
            <h2>Best selling product</h2>
            <Link to="/browse" className="view-pill">View all <ArrowRight size={15} /></Link>
          </Reveal>
          <div className="deal-grid">
            {bestSelling.slice(0, 7).map((p, i) => (
              <DealTile key={p.id} p={p} wide={i === 4} index={i} />
            ))}
            {!loading && bestSelling.length === 0 && (
              <div className="empty-state" style={{ gridColumn: '1/-1' }}>
                No sales yet — this board fills with real best-sellers as downloads happen.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ============ Limited Time Deal (real discounts only) ============ */}
      {deals.length > 0 && (
        <section className="section">
          <div className="container">
            <Reveal className="section-head">
              <h2>Limited Time Deal</h2>
              <Link to="/browse?deals=1" className="view-pill">View all <ArrowRight size={15} /></Link>
            </Reveal>
            <div className="product-grid">
              {deals.slice(0, 4).map(p => <TrendCard key={p.id} p={p} catName={catName(p.categorySlug)} deal />)}
            </div>
          </div>
        </section>
      )}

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

/* Trending card in the reference style: light image tile with a corner tag
   and wishlist heart, then title, category, price row and an Add-to-cart
   action. Only real product data is rendered — stars appear only when a
   real verified review exists for the product. */
function TrendCard({ p, catName, deal = false }) {
  const { add, saved, toggleSaved } = useCart();
  const [added, setAdded] = useState(false);
  const off = pctOff(p.price, p.compareAtPrice);
  const isSaved = saved.includes(p.id);
  return (
    <Reveal variant="zoom" className="fav-reveal">
      <article className="trend-card">
        <Link to={`/product/${p.slug}`} className="fav-tile" aria-label={p.title}>
          <span className={(deal || off) ? 'fav-tag deal' : 'fav-tag'}>{off ? `${off}% OFF` : catName}</span>
          <img src={p.images[0]} alt={p.title} loading="lazy" />
          <button
            className={'fav-heart' + (isSaved ? ' saved' : '')}
            onClick={e => { e.preventDefault(); toggleSaved(p.id); }}
            title={isSaved ? 'Remove from saved' : 'Save for later'}
            aria-label={isSaved ? 'Remove from saved' : 'Save for later'}>
            <Heart size={15} fill={isSaved ? 'currentColor' : 'none'} />
          </button>
        </Link>
        <div className="trend-meta">
          <Link to={`/product/${p.slug}`} className="trend-name">{p.title}</Link>
          <p className="trend-desc">{p.description}</p>
          <div className="trend-pricerow">
            <span className="trend-price">{money(p.price)}</span>
            {p.compareAtPrice && p.compareAtPrice > p.price && <s>{money(p.compareAtPrice)}</s>}
          </div>
          <div className="trend-actions">
            <Link to={`/product/${p.slug}`} className="trend-details">View details</Link>
            <button
              className={'btn btn-sm ' + (added ? 'btn-teal' : 'btn-mint')}
              onClick={() => { add(p.id); setAdded(true); setTimeout(() => setAdded(false), 1400); }}>
              {added ? <><Check size={14} /> Added</> : <><ShoppingCart size={14} /> Add to Cart</>}
            </button>
          </div>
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
