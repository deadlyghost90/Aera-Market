import React, { useEffect, useState, createContext, useContext } from 'react';

// Minimal history-based router (same architecture as the inherited app).
// `path` is the pathname only; `search` carries the query string.
const Ctx = createContext({ path: '/', search: '', navigate: () => {} });

const parse = () => ({
  path: window.location.pathname || '/',
  search: window.location.search || ''
});

export function RouterProvider({ children }) {
  const [loc, setLoc] = useState(parse);
  useEffect(() => {
    const onPop = () => setLoc(parse());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const navigate = (to) => {
    const url = new URL(to, window.location.origin);
    const next = { path: url.pathname, search: url.search };
    if (next.path === loc.path && next.search === loc.search) return;
    history.pushState({}, '', to);
    setLoc(next);
    window.scrollTo({ top: 0 });
  };
  return <Ctx.Provider value={{ ...loc, navigate }}>{children}</Ctx.Provider>;
}

export const useRouter = () => useContext(Ctx);

export function Link({ to, children, className, onClick, ...rest }) {
  const { navigate } = useRouter();
  return (
    <a href={to} className={className} {...rest}
      onClick={e => { e.preventDefault(); if (onClick) onClick(e); navigate(to); }}>
      {children}
    </a>
  );
}

// Matches "/product/:slug" style patterns against a pathname.
export function matchPath(pattern, path) {
  const pp = pattern.split('/').filter(Boolean);
  const cp = path.split('?')[0].split('/').filter(Boolean);
  if (pp.length !== cp.length) return null;
  const params = {};
  for (let i = 0; i < pp.length; i++) {
    if (pp[i].startsWith(':')) params[pp[i].slice(1)] = decodeURIComponent(cp[i]);
    else if (pp[i] !== cp[i]) return null;
  }
  return params;
}
