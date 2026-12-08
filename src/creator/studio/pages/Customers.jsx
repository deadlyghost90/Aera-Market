import React, { useMemo, useState } from 'react';
import { useStudio } from '../StudioApp.jsx';
import { money, shortDate } from '../../../lib/format.js';
import { Mail, Users, Phone, MapPin, ShoppingBag } from 'lucide-react';

/* Customers — the creator's real buyers, derived from the marketplace ledger
   (orders that contain this creator's products). Mirrors the "Customers"
   reference: stat cards, details table, right-hand profile panel. */

export default function Customers() {
  const { ledger } = useStudio();
  const [selected, setSelected] = useState(null);

  const customers = useMemo(() => {
    const byEmail = new Map();
    for (const o of (ledger && ledger.orders) || []) {
      const key = (o.email || 'guest').toLowerCase();
      if (!byEmail.has(key)) byEmail.set(key, { email: key, orders: [], spend: 0, first: o.createdAt, last: o.createdAt });
      const c = byEmail.get(key);
      c.orders.push(o);
      if (o.status === 'paid') c.spend += o.total || 0;
      if (new Date(o.createdAt) < new Date(c.first)) c.first = o.createdAt;
      if (new Date(o.createdAt) > new Date(c.last)) c.last = o.createdAt;
    }
    return [...byEmail.values()].sort((a, b) => new Date(b.last) - new Date(a.last));
  }, [ledger]);

  const now = Date.now(), WEEK = 7 * 864e5;
  const newThisWeek = customers.filter(c => now - new Date(c.last).getTime() < WEEK).length;
  const activeCount = customers.filter(c => c.orders.some(o => o.status === 'paid')).length;

  const sel = selected && customers.find(c => c.email === selected);
  const selStats = sel && {
    total: sel.orders.length,
    completed: sel.orders.filter(o => o.status === 'paid').length,
    pending: sel.orders.filter(o => o.status === 'awaiting_payment').length
  };

  return (
    <div>
      <div className="sd-stats">
        <div className="sd-stat">
          <div className="top">Total Customers<button className="kebab" aria-hidden="true">···</button></div>
          <div className="num">{customers.length}</div>
          <div className="cap">Unique buyer emails</div>
        </div>
        <div className="sd-stat">
          <div className="top">Active Buyers<button className="kebab" aria-hidden="true">···</button></div>
          <div className="num">{activeCount}</div>
          <div className="cap">At least one paid order</div>
        </div>
        <div className="sd-stat">
          <div className="top">Recent<button className="kebab" aria-hidden="true">···</button></div>
          <div className="num">{newThisWeek}</div>
          <div className="cap">Ordered in the last 7 days</div>
        </div>
        <div className="sd-stat">
          <div className="top">Best Customer<button className="kebab" aria-hidden="true">···</button></div>
          <div className="num" style={{ fontSize: 18 }}>{customers.length ? money(Math.max(...customers.map(c => c.spend))) : money(0)}</div>
          <div className="cap">Highest lifetime spend</div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: sel ? '1.6fr 1fr' : '1fr', gap: 16, alignItems: 'start' }} className="sd-cust-grid">
        <div className="sd-card" style={{ padding: 18 }}>
          <div className="sd-card-head"><h2>Customer Details</h2></div>
          {!ledger ? (
            <div className="sd-empty"><div className="big">Loading the ledger…</div></div>
          ) : customers.length === 0 ? (
            <div className="sd-empty">
              <Users size={34} strokeWidth={1.6} style={{ marginBottom: 10, color: 'var(--sd-muted)' }} />
              <div className="big">No customers yet</div>
              <p style={{ marginTop: 6 }}>Buyers appear here after their first checkout.</p>
            </div>
          ) : (
            <div className="sd-table-wrap">
              <table className="sd-table">
                <thead><tr><th>Email</th><th>Orders</th><th>Total Spend</th><th>Last Order</th><th>Status</th></tr></thead>
                <tbody>
                  {customers.map(c => (
                    <tr key={c.email} onClick={() => setSelected(c.email)} style={{ cursor: 'pointer', background: selected === c.email ? 'var(--sd-green-soft)' : undefined }}>
                      <td><b style={{ color: 'var(--sd-ink)' }}>{c.email}</b></td>
                      <td>{c.orders.length}</td>
                      <td><b style={{ color: 'var(--sd-ink)' }}>{money(c.spend)}</b></td>
                      <td>{shortDate(c.last)}</td>
                      <td>
                        <span className={'st ' + (c.orders.some(o => o.status === 'paid') ? 'green' : 'amber')}>
                          <span className="dt" />{c.orders.some(o => o.status === 'paid') ? 'Active' : 'Pending'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {sel && (
          <div className="sd-card sd-card-pad">
            <div className="sd-card-head">
              <h2>Customer Info</h2>
              <button className="sd-btn sd-btn-outline sd-btn-sm" onClick={() => setSelected(null)}>Close</button>
            </div>
            <div style={{ textAlign: 'center', padding: '8px 0 16px' }}>
              <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'var(--sd-green-soft)', color: 'var(--sd-green)', display: 'grid', placeItems: 'center', margin: '0 auto 10px', font: '800 24px Lato' }}>
                {sel.email.charAt(0).toUpperCase()}
              </div>
              <b style={{ color: 'var(--sd-ink)', fontSize: 15 }}>{sel.email.split('@')[0]}</b>
              <div style={{ fontSize: 12.5, color: 'var(--sd-muted)', marginTop: 2 }}>{sel.email}</div>
            </div>
            <div style={{ display: 'grid', gap: 10, marginBottom: 16 }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', border: '1px solid var(--sd-border)', borderRadius: 10, padding: '10px 13px', fontSize: 13.5 }}>
                <Mail size={15} style={{ color: 'var(--sd-muted)' }} /> {sel.email}
              </div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', border: '1px solid var(--sd-border)', borderRadius: 10, padding: '10px 13px', fontSize: 13.5 }}>
                <ShoppingBag size={15} style={{ color: 'var(--sd-muted)' }} /> Customer since {shortDate(sel.first)}
              </div>
            </div>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--sd-ink)', marginBottom: 10 }}>Order overview</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
              {[['Total', selStats.total, 'var(--sd-blue)'], ['Completed', selStats.completed, 'var(--sd-green)'], ['Pending', selStats.pending, 'var(--sd-amber)']].map(([label, val, color]) => (
                <div key={label} style={{ border: '1px solid var(--sd-border)', borderRadius: 12, padding: '12px 8px', textAlign: 'center' }}>
                  <b style={{ font: '800 20px Lato', color }}>{val}</b>
                  <div style={{ fontSize: 11.5, color: 'var(--sd-muted)', marginTop: 2 }}>{label}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      <style>{`@media (max-width: 1080px){ .sd-cust-grid{ grid-template-columns: 1fr !important; } }`}</style>
    </div>
  );
}
