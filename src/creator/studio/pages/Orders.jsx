import React, { useMemo, useState } from 'react';
import { useStudio } from '../StudioApp.jsx';
import { money } from '../../../lib/format.js';
import { Search, Package } from 'lucide-react';

/* Order Management — the creator's real orders from the marketplace ledger.
   Mirrors the "Order List" reference: stat cards, tab pills, status badges. */

export default function Orders() {
  const { ledger } = useStudio();
  const orders = useMemo(() => [...(ledger && ledger.orders || [])].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)), [ledger]);
  const [tab, setTab] = useState('all');
  const [q, setQ] = useState('');

  const counts = {
    all: orders.length,
    paid: orders.filter(o => o.status === 'paid').length,
    awaiting: orders.filter(o => o.status === 'awaiting_payment').length,
    other: orders.filter(o => !['paid', 'awaiting_payment'].includes(o.status)).length
  };
  const revenue = orders.filter(o => o.status === 'paid').reduce((s, o) => s + (o.total || 0), 0);
  const awaitingTotal = orders.filter(o => o.status === 'awaiting_payment').reduce((s, o) => s + (o.total || 0), 0);

  const filtered = orders.filter(o => {
    if (tab === 'paid' && o.status !== 'paid') return false;
    if (tab === 'awaiting' && o.status !== 'awaiting_payment') return false;
    if (tab === 'other' && ['paid', 'awaiting_payment'].includes(o.status)) return false;
    if (q && !(JSON.stringify(o).toLowerCase().includes(q.toLowerCase()))) return false;
    return true;
  });

  const stat = (label, num, cap, cls) => (
    <div className="sd-stat">
      <div className="top">{label}<button className="kebab" aria-hidden="true">···</button></div>
      <div className="num">{num}</div>
      <div className="cap">{cap}</div>
      {cls && <span className={'st ' + cls} style={{ marginTop: 8 }}><span className="dt" />{label}</span>}
    </div>
  );

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 18, flexWrap: 'wrap' }}>
        <h2 style={{ font: '700 19px Lato', color: 'var(--sd-ink)', margin: 0 }}>Order List</h2>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 12, alignItems: 'center' }}>
          <div className="sd-search" style={{ width: 260, margin: 0 }}>
            <Search size={15} />
            <input placeholder="Search order report" value={q} onChange={e => setQ(e.target.value)} />
          </div>
        </div>
      </div>

      <div className="sd-stats">
        {stat('Total Orders', String(counts.all), 'All time')}
        {stat('Completed', String(counts.paid), money(revenue), 'green')}
        {stat('Awaiting Payment', String(counts.awaiting), money(awaitingTotal), 'amber')}
        {stat('Other', String(counts.other), 'Refunded / cancelled', 'muted')}
      </div>

      <div className="sd-card" style={{ padding: 18 }}>
        <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginBottom: 16, flexWrap: 'wrap' }}>
          <span className="sd-tabs">
            {[['all', `All orders (${counts.all})`], ['paid', `Completed (${counts.paid})`], ['awaiting', `Pending (${counts.awaiting})`], ['other', `Other (${counts.other})`]].map(([k, label]) => (
              <button key={k} className={'sd-tab' + (tab === k ? ' active' : '')} onClick={() => setTab(k)}>{label}</button>
            ))}
          </span>
        </div>

        {!ledger ? (
          <div className="sd-empty"><div className="big">Loading the ledger…</div></div>
        ) : orders.length === 0 ? (
          <div className="sd-empty">
            <Package size={34} strokeWidth={1.6} style={{ marginBottom: 10, color: 'var(--sd-muted)' }} />
            <div className="big">No orders yet</div>
            <p style={{ marginTop: 6 }}>Publish a product and share your store — orders will appear here instantly.</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="sd-empty"><div className="big">Nothing in this tab</div></div>
        ) : (
          <div className="sd-table-wrap">
            <table className="sd-table">
              <thead>
                <tr><th>No.</th><th>Order Id</th><th>Product</th><th>Date</th><th>Price</th><th>Payment</th><th>Status</th></tr>
              </thead>
              <tbody>
                {filtered.map((o, i) => {
                  const first = o.items && o.items[0];
                  const more = (o.items && o.items.length) > 1 ? ` +${o.items.length - 1} more` : '';
                  const prod = (ledger.products || []).find(p => p.id === (first && first.productId));
                  return (
                    <tr key={o.id}>
                      <td>{i + 1}</td>
                      <td><b style={{ color: 'var(--sd-ink)' }}>{o.code || '#' + o.id}</b></td>
                      <td>
                        <div className="prod">
                          {prod && prod.images && prod.images[0] ? <img src={prod.images[0]} alt="" /> : <span className="ph"><Package size={15} /></span>}
                          <b>{first ? first.title + more : '—'}</b>
                        </div>
                      </td>
                      <td>{new Date(o.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</td>
                      <td><b style={{ color: 'var(--sd-ink)' }}>{money(o.total)}</b></td>
                      <td>
                        <span className={'st ' + (o.status === 'paid' ? 'green' : o.status === 'awaiting_payment' ? 'red' : 'muted')}>
                          <span className="dt" />{o.status === 'paid' ? 'Paid' : o.status === 'awaiting_payment' ? 'Unpaid' : '—'}
                        </span>
                      </td>
                      <td>
                        <span className={'st ' + (o.status === 'paid' ? 'green' : o.status === 'awaiting_payment' ? 'amber' : 'muted')}>
                          <span className="dt" />{o.status === 'paid' ? 'Delivered' : o.status === 'awaiting_payment' ? 'Pending' : o.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
