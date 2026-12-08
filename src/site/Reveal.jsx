import React, { useEffect, useRef, useState } from 'react';

/* Scroll-reveal wrapper: fades/slides children in when they enter the
   viewport. Variants: 'up' (default) | 'left' | 'right' | 'zoom'.
   `delay` staggers siblings (ms). Respects prefers-reduced-motion via CSS. */
export default function Reveal({ children, variant = 'up', delay = 0, as: Tag = 'div', className = '', ...rest }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') { setShown(true); return; }
    const io = new IntersectionObserver(
      entries => entries.forEach(e => { if (e.isIntersecting) { setShown(true); io.disconnect(); } }),
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const vClass = variant === 'left' ? ' rv-l' : variant === 'right' ? ' rv-r' : variant === 'zoom' ? ' rv-zoom' : '';
  return (
    <Tag
      ref={ref}
      className={'rv' + vClass + (shown ? ' in-view' : '') + (className ? ' ' + className : '')}
      style={{ '--rv-delay': `${delay}ms` }}
      {...rest}
    >
      {children}
    </Tag>
  );
}
