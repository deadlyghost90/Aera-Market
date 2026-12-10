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