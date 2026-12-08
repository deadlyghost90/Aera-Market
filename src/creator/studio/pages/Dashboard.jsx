import React, { useMemo, useState } from 'react';
import { Link } from '../../../lib/router.jsx';
import { useStudio } from '../StudioApp.jsx';
import { money } from '../../../lib/format.js';
import { Plus, TrendingUp, TrendingDown, Package, DollarSign, ShoppingCart, Download, Eye, CircleCheck, Circle, ArrowRight, AlertTriangle } from 'lucide-react';

/* Dashboard — stat cards + last-7-days revenue chart built ONLY from the real
   orders ledger (same policy as the storefront: no seeded, estimated or
   projected numbers). The area chart mirrors the "Customer Overview" reference. */

const DAY = 86400e3;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function AreaChart({ points }) {
  const [hover, setHover] = useState(null);
  if (!points.length) return <div className="sd-empty"><div className="big">No sales data yet</div>Your revenue chart appears here after your first confirmed order.</div>;
  const W = 640, H = 220, PAD_L = 34, PAD_R = 8, PAD_T = 12, PAD_B = 26;
  const max = Math.max(...points.map(p => p.value), 1);
  const nice = Math.ceil(max / 10) * 10 || 10;
  const x = i => PAD_L + (W - PAD_L - PAD_R) * (i / (points.length - 1));
  const y = v => PAD_T + (H - PAD_T - PAD_B) * (1 - v / nice);
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const area = `${line} L${x(points.length - 1).toFixed(1)},${H - PAD_B} L${PAD_L},${H - PAD_B} Z`;
  const gid = 'sdag';
  return (
    <div className="sd-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Revenue, last 7 days" onMouseLeave={() => setHover(null)}>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3f9d6e" stopOpacity=".34" />
            <stop offset="100%" stopColor="#3f9d6e" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, .25, .5, .75, 1].map(t => (
          <text key={t} className="axis" x={PAD_L - 8} y={y(nice * t) + 4} textAnchor="end">
            {nice * t < 100 ? `$${(nice * t / 100).toFixed(2)}` : `$${Math.round(nice * t / 100)}`}
          </text>
        ))}
        <path d={area} fill={`url(#${gid})`} />
        <path d={line} fill="none" stroke="#3f9d6e" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
        {points.map((p, i) => (
          <g key={i}>
            <text className="axis" x={x(i)} y={H - 6} textAnchor="middle">{p.label}</text>
            <rect x={x(i) - 18} y={0} width={36} height={H} fill="transparent" onMouseEnter={() => setHover(i)} />
            {hover === i && <circle cx={x(i)} cy={y(p.value)} r="4.5" fill="#fff" stroke="#3f9d6e" strokeWidth="2.4" />}
            {hover === i && <line x1={x(i)} y1={y(p.value)} x2={x(i)} y2={H - PAD_B} stroke="#3f9d6e" strokeWidth="1" strokeDasharray="3 3" opacity=".5" />}
          </g>
        ))}
      </svg>
      {hover !== null && (
        <div className="sd-chart-tip" style={{ left: `${(x(hover) / W) * 100}%`, top: `${(y(points[hover].value) / H) * 100}%` }}>
          {points[hover].label}
          <small>{money(points[hover].value)}</small>
        </div>
      )}
    </div>
  );
}

export default function Dashboard() {
  const { fbu, sessionUser, bridgeErr, ledger, profile, config } = useStudio();
  const orders = (ledger && ledger.orders) || [];
  const stats = (ledger && ledger.stats) || {};

  // Real revenue per day over the last 7 days (order createdAt, paid orders only).
  const points = useMemo(() => {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const buckets = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today.getTime() - i * DAY);
      buckets.push({ label: DAYS[d.getDay()], start: d.getTime(), value: 0 });
    }
    for (const o of orders) {
      if (o.status !== 'paid') continue;
      const t = new Date(o.createdAt).getTime();
      const b = buckets.find(b => t >= b.start && t < b.start + DAY);
      if (b) b.value += o.total || 0;
    }
    return buckets;
  }, [orders]);

  const weekRevenue = points.reduce((s, p) => s + p.value, 0);
  const prevWeek = useMemo(() => {
    // Same computation for the preceding 7 days → honest "vs last week" delta.
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const lo = today.getTime() - 14 * DAY, hi = today.getTime() - 7 * DAY;
    return orders.filter(o => o.status === 'paid')
      .filter(o => { const t = new Date(o.createdAt).getTime(); return t >= lo && t < hi; })
      .reduce((s, o) => s + (o.total || 0), 0);
  }, [orders]);
  const delta = prevWeek > 0 ? Math.round((weekRevenue - prevWeek) / prevWeek * 100) : (weekRevenue > 0 ? 100 : 0);

  const storeLive = profile.profile && profile.profile.handle;
  const todos = [
    { done: true, label: 'Create your creator account', hint: 'Firebase account active' },
    { done: Boolean(storeLive), label: 'Set up your store identity', hint: 'Pick your public handle in Settings', to: '/studio/settings' },
    { done: Boolean(stats.products), label: 'Add your first product', hint: 'Upload files, set a price, publish', to: '/studio/products/new' },
    { done: (stats.salesOrders || 0) > 0, label: 'Make your first sale', hint: 'Share your store link when live' }
  ];
  const remaining = todos.filter(t => !t.done).length;

  const stat = (label, num, deltaVal, deltaGood, Icon) => (
    <div className="sd-stat">
      <div className="top">{label}<button className="kebab" aria-hidden="true">···</button></div>
      <div className="num">{num}
        {typeof deltaVal === 'number' && deltaVal !== 0 && (
          <span className={'delta ' + (deltaVal > 0 === deltaGood ? 'up' : 'down')}>
            {deltaVal > 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
            {Math.abs(deltaVal)}{label.includes('Rate') ? '%' : ''}
          </span>
        )}
      </div>
      <div className="cap">Last 7 days</div>
    </div>
  );

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
        <div>
          <h2 style={{ font: '700 22px Lato', color: 'var(--sd-ink)', margin: 0 }}>
            Welcome back, {(fbu.displayName || (fbu.email || '').split('@')[0]).split(' ')[0]}
          </h2>
          <p style={{ margin: '4px 0 0', color: 'var(--sd-muted)', fontSize: 14 }}>
            Here is what is happening in your store — real numbers only.
          </p>
        </div>
        <Link to="/studio/products/new" className="sd-btn sd-btn-primary" style={{ marginLeft: 'auto' }}><Plus size={16} /> Add Product</Link>
      </div>

      {(!config || !config.b2 || !config.b2.enabled) && (
        <div className="sd-banner warn">
          <AlertTriangle size={17} />
          <div>
            <b>File storage is not connected yet.</b> Product uploads need the Backblaze B2 application key secret in the server environment (<code>B2_APPLICATION_KEY</code>). Everything else works — see <code>docs/CREATORS.md</code>.
          </div>
        </div>
      )}
      {profile.denied && (
        <div className="sd-banner info">
          <AlertTriangle size={17} />
          <div>
            <b>Firestore rules are not deployed yet.</b> The studio profile and product catalog need the rules from <code>firebase/firestore.rules</code> — deploy with <code>firebase deploy --only firestore:rules,database</code>. Until then these panels show empty states instead of fake data.
          </div>
        </div>
      )}
      {bridgeErr && (
        <div className="sd-banner err"><AlertTriangle size={17} /><div><b>Marketplace session bridge failed:</b> {bridgeErr} — publishing and the orders ledger need it. Try signing in again.</div></div>
      )}

      <div className="sd-stats">
        {stat('Total Revenue', money(stats.revenue || 0), delta, true, DollarSign)}
        {stat('Products', String(stats.products || 0), null, true, Package)}
        {stat('Sales Orders', String(stats.salesOrders || 0), null, true, ShoppingCart)}
        {stat('Downloads', String(stats.downloads || 0), null, true, Download)}
      </div>

      <div className="sd-card sd-card-pad" style={{ marginBottom: 22 }}>
        <div className="sd-card-head">
          <h2>Revenue Overview</h2>
          <span className="sd-tabs"><button className="sd-tab active">This week</button><button className="sd-tab" disabled title="Chart range is fixed to the last 7 days of real orders">Last week</button></span>
        </div>
        <AreaChart points={points} />
        <p style={{ margin: '12px 0 0', fontSize: 12.5, color: 'var(--sd-muted)' }}>
          Computed from confirmed (paid) orders in the marketplace ledger. Awaiting-payment and unconfigured-provider orders are not counted.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
        <div className="sd-card sd-card-pad">
          <div className="sd-card-head"><h2>Get set up {remaining > 0 ? <span style={{ color: 'var(--sd-muted)', fontWeight: 400, fontSize: 13 }}>{todos.length - remaining}/{todos.length} done</span> : null}</h2></div>
          <div style={{ display: 'grid', gap: 10 }}>
            {todos.map((t, i) => (
              t.to && !t.done
                ? <Link key={i} to={t.to} className={'sd-todo' + (t.done ? ' done' : '')} style={{ textDecoration: 'none' }}>
                    <span className="n">{t.done ? <CircleCheck size={16} /> : i + 1}</span>
                    <span style={{ flex: 1 }}><b>{t.label}</b><small>{t.hint}</small></span>
                    <ArrowRight size={15} style={{ color: 'var(--sd-muted)' }} />
                  </Link>
                : <div key={i} className={'sd-todo' + (t.done ? ' done' : '')}>
                    <span className="n">{t.done ? <CircleCheck size={16} /> : <Circle size={16} />}</span>
                    <span style={{ flex: 1 }}><b>{t.label}</b><small>{t.hint}</small></span>
                  </div>
            ))}
          </div>
        </div>

        <div className="sd-card sd-card-pad">
          <div className="sd-card-head">
            <h2>Recent orders</h2>
            <Link to="/studio/orders" className="sd-btn sd-btn-outline sd-btn-sm">View all</Link>
          </div>
          {orders.length === 0 ? (
            <div className="sd-empty"><div className="big">No orders yet</div>Orders land here the moment a buyer checks out with your products.</div>
          ) : (
            <div className="sd-table-wrap">
              <table className="sd-table">
                <thead><tr><th>Order</th><th>Date</th><th>Total</th><th>Status</th></tr></thead>
                <tbody>
                  {orders.slice(0, 5).map(o => (
                    <tr key={o.id}>
                      <td><b style={{ color: 'var(--sd-ink)' }}>{o.code || '#' + o.id}</b></td>
                      <td>{new Date(o.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</td>
                      <td><b style={{ color: 'var(--sd-ink)' }}>{money(o.total)}</b></td>
                      <td>
                        <span className={'st ' + (o.status === 'paid' ? 'green' : o.status === 'awaiting_payment' ? 'amber' : 'muted')}>
                          <span className="dt" />{o.status === 'paid' ? 'Paid' : o.status === 'awaiting_payment' ? 'Awaiting payment' : o.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
