import React, { useEffect, useState } from 'react';
import { Link, useRouter } from '../lib/router.jsx';
import { api, useAuth } from '../lib/index.js';
import { money, shortDate } from '../lib/format.js';
import {
  LayoutDashboard, ShoppingCart, UsersRound, Boxes, CreditCard, Plus, UserRound, LogOut,
  Search, Bell, PanelLeftClose, Menu, TrendingUp, Package, Store, Eye
} from 'lucide-react';

/* Admin panel — the inherited views (customers, orders, categories,
   transactions, add product, admin role) keep their functionality and are
   re-skinned through admin.css with the Figma design tokens. The catalog
   behind "Categories" and the Add Product form are wired to the real API. */

const nav = [
  { label: 'Main menu', items: [['Dashboard', LayoutDashboard, '/admin'], ['Customers', UsersRound, '/admin/customers'], ['Categories', Boxes, '/admin/categories'], ['Transactions', CreditCard, '/admin/transactions']] },
  { label: 'Product', items: [['Add Products', Plus, '/admin/add-product'], ['Product List', Package, '/admin/categories']] },
  { label: 'Admin', items: [['Admin role', UserRound, '/admin/admin-role'], ['Back to site', Store, '/']] }
];

function AdminSidebar({ active, navigate, open, setOpen }) {
  return (
    <aside className={'sidebar' + (open ? ' open' : '')}>
      <div className="brand-row">
        <div className="brand" style={{ fontFamily: 'var(--font)', fontWeight: 900, letterSpacing: '.5px' }}>AERA<span style={{ color: 'var(--ink)' }}>MARKET</span></div>
        <button className="collapse" onClick={() => setOpen(false)}><PanelLeftClose size={19} /></button>
      </div>
      <div className="side-scroll">
        {nav.map(g => (
          <div className="nav-group" key={g.label}>
            <div className="nav-label">{g.label}</div>
            {g.items.map(([label, Icon, path]) => (
              <button key={label} className={'nav-item' + (active === label ? ' active' : '')} onClick={() => navigate(path, label)}>
                <Icon size={19} /><span>{label}</span>
              </button>
            ))}
          </div>
        ))}
        <button className="your-shop" onClick={() => navigate('/creators', 'Storefront')}><Store size={18} /><span>Storefront preview</span></button>
      </div>
    </aside>
  );
}

function Topbar({ title, onMenu, user }) {
  return (
    <header className="topbar">
      <button className="mobile-menu" onClick={onMenu}><Menu size={21} /></button>
      <h1>{title}</h1>
      <div className="topbar-actions">
        <div className="global-search"><Search size={19} /><input placeholder="Search data, users, or reports" /></div>
        <button className="icon-btn notification"><Bell size={19} /><i /></button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 13, color: 'var(--muted)' }}>{user ? user.email : ''}</span>
          <span className="theme-switch" style={{ width: 38, fontWeight: 700, fontSize: 12 }}>ADMIN</span>
        </div>
      </div>
    </header>
  );
}

/* ---------------- Real data views ---------------- */

function AdminDashboard({ user }) {
  const [data, setData] = useState(null);
  useEffect(() => { api.get('/api/admin/summary').then(setData).catch(() => setData(null)); }, []);
  if (!data) return <p style={{ color: 'var(--muted)', padding: 24 }}>Loading platform summary…</p>;
  const c = data.counts;
  const Metric = ({ t, v, sub }) => (
    <div className="metric card">
      <div className="metric-title">{t}</div>
      <div className="metric-value">{v}</div>
      <div className="muted">{sub}</div>
    </div>
  );
  return (
    <main className="page">
      <div className="page-heading"><h2>Platform overview — real ledger</h2></div>
      <div className="metrics-4" style={{ gridTemplateColumns: 'repeat(4,1fr)' }}>
        <Metric t="Paid orders" v={c.paidOrders} sub={`${money(c.gmv)} GMV`} />
        <Metric t="Awaiting payment" v={c.awaiting} sub="Created, not yet confirmed by provider" />
        <Metric t="Published products" v={c.publishedProducts} sub={`${c.products} total incl. drafts`} />
        <Metric t="Accounts" v={c.users} sub={`${c.stores} live-capable stores`} />
      </div>
      <div className="card" style={{ marginTop: 18 }}>
        <div className="section-head"><h2>Latest orders</h2></div>
        <div className="table-scroll">
          <table>
            <thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th><th>Created</th></tr></thead>
            <tbody>
              {data.orders.length === 0 && <tr><td colSpan={6} style={{ color: 'var(--muted)' }}>No orders yet — they will appear here the moment a checkout happens.</td></tr>}
              {data.orders.slice(0, 10).map(o => (
                <tr key={o.id}>
                  <td style={{ fontWeight: 700 }}>{o.code}</td>
                  <td>{o.email}</td>
                  <td>{o.items.reduce((s, i) => s + i.qty, 0)}</td>
                  <td>{money(o.total)}</td>
                  <td><span className={'status ' + (o.status === 'paid' ? 'success' : 'warning')}><i />{o.status}</span></td>
                  <td>{shortDate(o.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="card" style={{ marginTop: 18 }}>
        <div className="section-head"><h2>Recent accounts</h2></div>
        <div className="table-scroll">
          <table>
            <thead><tr><th>Email</th><th>Name</th><th>Role</th><th>Joined</th></tr></thead>
            <tbody>
              {data.users.map(u => (
                <tr key={u.id}><td>{u.email}</td><td>{u.name}</td><td style={{ textTransform: 'capitalize' }}>{u.role}</td><td>{shortDate(u.createdAt)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}

function AdminCategories() {
  const [data, setData] = useState({ categories: [], products: [] });
  const [q, setQ] = useState('');
  const load = () => { api.get('/api/catalog').then(d => setData({ categories: d.categories, products: d.products })); };
  useEffect(load, []);
  const filtered = data.products.filter(p => (p.title + p.sellerName).toLowerCase().includes(q.toLowerCase()));
  return (
    <main className="page">
      <div className="page-heading"><h2>Live catalog</h2></div>
      <div className="category-grid">
        {data.categories.map(c => (
          <div className="category-card" key={c.slug}><div className="category-icon">{c.icon}</div><b>{c.name}</b></div>
        ))}
      </div>
      <div className="card table-card">
        <div className="toolbar">
          <div className="small-search"><Search size={17} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search your product" /></div>
        </div>
        <div className="table-scroll">
          <table>
            <thead><tr><th>No.</th><th>Product</th><th>Seller</th><th>Price</th><th>Downloads</th><th>Status</th><th>Featured</th></tr></thead>
            <tbody>
              {filtered.map((p, i) => (
                <tr key={p.id}>
                  <td><input type="checkbox" /> {i + 1}</td>
                  <td><div className="product-cell"><img src={p.images[0]} />{p.title}</div></td>
                  <td>{p.sellerName}</td>
                  <td>{money(p.price)}</td>
                  <td>{p.downloads}</td>
                  <td><span className="status success"><i />published</span></td>
                  <td>{p.featured ? '★' : '—'}</td>
                </tr>
              ))}
              {filtered.length === 0 && <tr><td colSpan={7} style={{ color: 'var(--muted)' }}>No published products match.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}

function AdminAddProduct() {
  const [cats, setCats] = useState([]);
  const [msg, setMsg] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ title: '', description: '', price: '', compareAtPrice: '', categorySlug: '', coverImage: '', featured: false, status: 'published' });
  const [file, setFile] = useState(null);
  useEffect(() => { api.get('/api/catalog').then(d => setCats(d.categories)).catch(() => {}); }, []);
  const submit = async e => {
    e.preventDefault(); setError(null); setMsg(null); setBusy(true);
    try {
      const b64 = file ? await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1]); fr.onerror = rej; fr.readAsDataURL(file); }) : null;
      await api.post('/api/admin/products', { ...f, price: f.price, compareAtPrice: f.compareAtPrice || null, fileName: file ? file.name : null, fileB64: b64 });
      setMsg(`“${f.title}” is ${f.status} in the live catalog.`);
      setF({ title: '', description: '', price: '', compareAtPrice: '', categorySlug: '', coverImage: '', featured: false, status: 'published' });
      setFile(null);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <main className="page">
      <div className="page-heading"><h2>Add product to live catalog</h2></div>
      {msg && <div className="form-note" style={{ marginBottom: 14 }}>{msg}</div>}
      {error && <div className="form-error" style={{ marginBottom: 14 }}>{error}</div>}
      <div className="product-form-grid">
        <div className="card">
          <h2>Basic details</h2>
          <form onSubmit={submit}>
            <label>Product name<input required value={f.title} onChange={e => setF({ ...f, title: e.target.value })} placeholder="e.g. Aera Icon Set Vol.2" /></label>
            <label>Product description<textarea value={f.description} onChange={e => setF({ ...f, description: e.target.value })} /></label>
            <div className="two-col">
              <label>Product price (USD)<input required type="number" min="1" step="0.01" value={f.price} onChange={e => setF({ ...f, price: e.target.value })} /></label>
              <label>Compare-at price<input type="number" min="0" step="0.01" value={f.compareAtPrice} onChange={e => setF({ ...f, compareAtPrice: e.target.value })} /></label>
            </div>
            <div className="two-col">
              <label>Category<select required value={f.categorySlug} onChange={e => setF({ ...f, categorySlug: e.target.value })}>
                <option value="">Select…</option>
                {cats.map(c => <option key={c.slug} value={c.slug}>{c.icon} {c.name}</option>)}
              </select></label>
              <label>Status<select value={f.status} onChange={e => setF({ ...f, status: e.target.value })}><option value="published">Published</option><option value="draft">Draft</option></select></label>
            </div>
            <label>Cover image URL<input value={f.coverImage} onChange={e => setF({ ...f, coverImage: e.target.value })} placeholder="https://…" /></label>
            <label>Deliverable file<input type="file" onChange={e => setFile(e.target.files[0])} /></label>
            <label className="check-row"><input type="checkbox" checked={f.featured} onChange={e => setF({ ...f, featured: e.target.checked })} /> Highlight this product in a featured section.</label>
            <div className="form-actions">
              <button type="submit" className="btn" onClick={() => setF(x => ({ ...x, status: 'draft' }))}>Save to draft</button>
              <button type="submit" className="btn primary">Publish product</button>
            </div>
          </form>
        </div>
        <div className="card">
          <h2>Publishing checklist</h2>
          <p className="muted" style={{ lineHeight: 1.7 }}>
            Products publish straight into the public catalog — the storefront bento, trending grid and deals
            section pick them up immediately. Attach the real deliverable file so buyers receive an actual
            download once payment is confirmed. Featured products are hand-picked by the admin team; nothing is
            auto-marked.
          </p>
          <h2 style={{ marginTop: 22 }}>Preview</h2>
          {f.coverImage && <img src={f.coverImage} alt="" style={{ borderRadius: 10, height: 180, width: '100%', objectFit: 'cover', margin: '10px 0' }} />}
          {f.title && <b style={{ fontSize: 16 }}>{f.title}</b>}
          {f.price && <div style={{ color: 'var(--green)', fontWeight: 700, marginTop: 6 }}>${Number(f.price).toFixed(2)}</div>}
        </div>
      </div>
    </main>
  );
}

/* ---------------- Inherited demo views (functionality preserved) ---------------- */

const demoImages = {
  headphones: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=160&q=80',
  shirt: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=160&q=80',
  wallet: 'https://images.unsplash.com/photo-1627123424574-724758594e93?auto=format&fit=crop&w=160&q=80',
  coffee: 'https://images.unsplash.com/photo-1517668808822-9ebb02f2a0e6?auto=format&fit=crop&w=160&q=80',
  cap: 'https://images.unsplash.com/photo-1521369909029-2afed882baee?auto=format&fit=crop&w=160&q=80',
  webcam: 'https://images.unsplash.com/photo-1587826080692-f439cd0b70da?auto=format&fit=crop&w=160&q=80',
  bulb: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=160&q=80'
};

const demoOrders = [
  ['Wireless Bluetooth Headphones', 'headphones', '01-01-2025', '49.99', 'Paid', 'Delivered'],
  ["Men's T-Shirt", 'shirt', '01-01-2025', '14.99', 'Unpaid', 'Pending'],
  ["Men's Leather Wallet", 'wallet', '01-01-2025', '49.99', 'Paid', 'Delivered'],
  ['Coffee Maker', 'coffee', '01-01-2025', '79.99', 'Unpaid', 'Cancelled'],
  ['Casual Baseball Cap', 'cap', '01-01-2025', '49.99', 'Paid', 'Delivered'],
  ['Full HD Webcam', 'webcam', '01-01-2025', '39.99', 'Paid', 'Delivered'],
  ['Smart LED Color Bulb', 'bulb', '01-01-2025', '79.99', 'Unpaid', 'Delivered']
];
const demoCustomers = [
  ['John Doe', 'john.doe@example.com', '25', '3,450.00', 'Active'],
  ['Jane Smith', 'jane.smith@example.com', '5', '250.00', 'Inactive'],
  ['Emily Davis', 'emily.davis@example.com', '30', '4,600.00', 'VIP']
];
const demoCats = [['Electronics', '📺'], ['Fashion', '🧥'], ['Accessories', '👜'], ['Home & Kitchen', '🍳'], ['Sports & Outdoors', '⚽'], ['Toys & Games', '🧸'], ['Health & Fitness', '🧴'], ['Books', '📚']];

function Status({ children }) {
  const cls = children === 'Active' || children === 'Paid' || children === 'Complete' || children === 'Delivered' ? 'success'
    : children === 'Pending' || children === 'VIP' ? 'warning' : 'danger';
  return <span className={'status ' + cls}><i /> {children}</span>;
}

function Metric({ title, value, trend = '↑ 14.4%', negative = false }) {
  return (
    <div className="metric card">
      <div className="metric-title">{title}</div>
      <div className="metric-value">{value} <span className={negative ? 'negative' : ''}>{trend}</span></div>
      <div className="muted">Last 7 days</div>
    </div>
  );
}

function Pager() {
  return (
    <div className="pager">
      <button>Previous</button>
      <div>{['1', '2', '3', '4', '5', '•••', '24'].map((x, i) => <button className={i === 0 ? 'current' : ''} key={x}>{x}</button>)}</div>
      <button>Next</button>
    </div>
  );
}

function CustomersView() {
  return (
    <main className="page">
      <div className="page-heading"><h2>Customer details</h2></div>
      <div className="card table-card">
        <div className="table-scroll">
          <table>
            <thead><tr><th>Customer Id</th><th>Name</th><th>Email</th><th>Order Count</th><th>Total Spend</th><th>Status</th></tr></thead>
            <tbody>
              {demoCustomers.map((c, i) => (
                <tr key={i}><td>#CUST00{i + 1}</td><td>{c[0]}</td><td>{c[1]}</td><td>{c[2]}</td><td>{c[3]}</td><td><Status>{c[4]}</Status></td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pager />
      </div>
    </main>
  );
}

function OrdersView() {
  return (
    <main className="page">
      <div className="page-heading"><h2>Order list</h2><div><button className="btn primary"><Plus size={18} /> Add Order</button></div></div>
      <div className="metrics-4">
        <Metric title="Total Orders" value="1,240" /><Metric title="New Orders" value="240" trend="↑ 20%" />
        <Metric title="Completed Orders" value="960" trend="85%" /><Metric title="Canceled Orders" value="87" trend="↓ 5%" negative />
      </div>
      <div className="card table-card">
        <div className="table-scroll">
          <table className="orders-table">
            <thead><tr><th>No.</th><th>Product</th><th>Date</th><th>Price</th><th>Payment</th><th>Status</th></tr></thead>
            <tbody>
              {demoOrders.map((o, i) => (
                <tr key={i}>
                  <td><input type="checkbox" /> {i + 1}</td>
                  <td><div className="product-cell"><img src={demoImages[o[1]]} />{o[0]}</div></td>
                  <td>{o[2]}</td><td>{o[3]}</td><td><Status>{o[4]}</Status></td>
                  <td><span className={'delivery ' + o[5].toLowerCase()}>{o[5]}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pager />
      </div>
    </main>
  );
}

function TransactionsView() {
  return (
    <main className="page">
      <div className="page-heading"><h2>Transaction history</h2></div>
      <div className="metrics-4">
        <Metric title="Total Revenue" value="$15,045" /><Metric title="Completed" value="3,150" trend="↑ 20%" />
        <Metric title="Pending" value="150" trend="85%" /><Metric title="Failed" value="75" trend="15%" negative />
      </div>
      <div className="card table-card">
        <div className="table-scroll">
          <table>
            <thead><tr><th>Customer</th><th>Date</th><th>Total</th><th>Method</th><th>Status</th></tr></thead>
            <tbody>
              {demoCustomers.map((c, i) => (
                <tr key={i}><td>{c[0]}</td><td>01-01-2025</td><td>$2,904</td><td>{['CC', 'PayPal', 'Bank'][i % 3]}</td><td><Status>{i === 2 ? 'Pending' : 'Complete'}</Status></td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pager />
      </div>
    </main>
  );
}

function AdminRoleView() {
  return (
    <main className="page">
      <h2 className="section-title">Admin profile</h2>
      <div className="card" style={{ maxWidth: 640 }}>
        <div className="section-head"><h2>Profile</h2></div>
        <p className="muted" style={{ lineHeight: 1.7 }}>
          The signed-in admin controls the live catalog, sees the real order ledger and manages payout requests.
          Role-based access is enforced server-side (requireAdmin) — the UI hides what the API would refuse anyway.
        </p>
        <div className="two-col" style={{ marginTop: 18 }}>
          <label>Name<input defaultValue="Aera Admin" /></label>
          <label>Email<input defaultValue="admin@aeramarket.app" /></label>
        </div>
        <button className="btn primary" style={{ marginTop: 14 }}>Save change</button>
      </div>
    </main>
  );
}

/* ---------------- Shell + gate ---------------- */

export default function AdminApp() {
  const { path, navigate } = useRouter();
  const { user, ready, signIn, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [active, setActive] = useState('Dashboard');

  const sub = path.replace(/^\/admin\/?/, '');
  const title = { '': 'Platform overview', 'customers': 'Customers', 'categories': 'Catalog & categories', 'transactions': 'Transactions', 'add-product': 'Add Products', 'admin-role': 'Admin role' }[sub] || 'Admin';

  if (!ready) return <div style={{ padding: 60, color: 'var(--muted)' }}>Loading…</div>;
  if (!user || user.role !== 'admin') {
    return (
      <main className="auth-wrap" style={{ minHeight: '100vh' }}>
        <div className="auth-card">
          <h1>Admin sign in</h1>
          <p className="sub">This area is restricted to platform administrators.</p>
          {error && <div className="form-error">{error}</div>}
          <form onSubmit={async e => { e.preventDefault(); setError(null); try { await signIn(email, password); } catch (err) { setError(err.message); } }}>
            <label className="field">Email<input type="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
            <label className="field">Password<input type="password" required value={password} onChange={e => setPassword(e.target.value)} /></label>
            <button className="btn btn-green" style={{ width: '100%' }}>Sign in</button>
          </form>
          <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 12, lineHeight: 1.5 }}>
            Admin access is bootstrapped from the environment — set <b>ADMIN_EMAIL</b> and <b>ADMIN_PASSWORD</b> in <b>.env</b>, then sign in with those real credentials. No demo logins exist.
          </p>
          <p style={{ marginTop: 14 }}><Link to="/" style={{ color: 'var(--green-600)', fontWeight: 700 }}>← Back to marketplace</Link></p>
        </div>
      </main>
    );
  }

  const go = (p, label) => { navigate(p); if (label && label !== 'Back to site') setActive(label); setOpen(false); };
  const view = sub === 'customers' ? <CustomersView />
    : sub === 'categories' ? <AdminCategories />
    : sub === 'transactions' ? <TransactionsView />
    : sub === 'add-product' ? <AdminAddProduct />
    : sub === 'admin-role' ? <AdminRoleView />
    : <AdminDashboard user={user} />;

  return (
    <div className="app-shell">
      <AdminSidebar active={title} navigate={go} open={open} setOpen={setOpen} />
      <div className="main-area">
        <Topbar title={title} onMenu={() => setOpen(true)} user={user} />
        {view}
      </div>
    </div>
  );
}
