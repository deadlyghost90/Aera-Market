import React, { useMemo, useState } from 'react';
import { api } from '../../../lib/api.js';
import { useStudio } from '../StudioApp.jsx';
import { money, shortDate } from '../../../lib/format.js';
import { Plus, CreditCard, Loader2 } from 'lucide-react';

/* Transaction — real revenue from the ledger + payout requests against the
   settled balance. Mirrors the "Transaction" reference: stat cards, payment
   method card, ledger table. */

export default function Transactions() {
  const { ledger, sessionUser, reload: reloadLedger } = useStudio();
  const store = (ledger && ledger.store) || null;
  const stats = (ledger && ledger.stats) || {};
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [tab, setTab] = useState('all');

  // Combined ledger: every paid order is a credit; every payout a debit.
  const rows = useMemo(() => {
    const out = [];
    for (const o of (ledger && ledger.orders) || []) {
      if (o.status !== 'paid') continue;
      out.push({ id: 'o' + o.id, date: o.createdAt, label: `Order ${o.code || '#' + o.id}`, method: store && store.payoutMethod ? 'Sale' : 'Sale', amount: o.total, dir: 'in', status: 'completed' });
    }
    for (const p of (ledger && ledger.payouts) || []) {
      out.push({ id: 'p' + p.id, date: p.createdAt, label: `Payout → ${p.method || 'pending'}`, method: p.method || 'pending', amount: p.amount, dir: 'out', status: p.status });
    }
    return out.sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [ledger, store]);

  const completed = rows.filter(r => r.status === 'completed').length;
  const pending = rows.filter(r => r.status !== 'completed').length;

  const requestPayout = async () => {
    setBusy(true); setMsg(null);
    try {
      await api.post('/api/creator/payouts');
      await reloadLedger();
      setMsg({ ok: true, text: 'Payout requested — it will be reviewed and sent to your payout method.' });
    } catch (e) { setMsg({ ok: false, text: e.message }); }
    finally { setBusy(false); }
  };

  const filtered = rows.filter(r => tab === 'all' || (tab === 'sales' ? r.dir === 'in' : r.dir === 'out'));

  return (
    <div>
      <div className="sd-stats" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
        <div className="sd-stat">
          <div className="top">Total Revenue<button className="kebab" aria-hidden="true">···</button></div>
          <div className="num">{money(stats.revenue || 0)}</div>
          <div className="cap">Confirmed sales, all time</div>
        </div>
        <div className="sd-stat">
          <div className="top">Settled Balance<button className="kebab" aria-hidden="true">···</button></div>
          <div className="num">{money(stats.available || 0)}</div>
          <div className="cap">Available for payout</div>
        </div>
        <div className="sd-stat">
          <div className="top">Paid Out<button className="kebab" aria-hidden="true">···</button></div>
          <div className="num">{money(stats.payoutTotal || 0)}</div>
          <div className="cap">Completed payouts</div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.25fr 1fr', gap: 16, marginBottom: 20 }} className="sd-pay-grid">
        <div className="sd-paycard">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ font: '800 15px Lato', letterSpacing: '.4px' }}>AERA PAYOUT</span>
            <CreditCard size={22} style={{ opacity: .9 }} />
          </div>
          <div className="cc-num">•••• •••• •••• {String((store && store.id) || '0000').slice(-4)}</div>
          <div className="cc-row">
            <span>Method<br /><b style={{ fontSize: 13 }}>{(store && store.payoutMethod) || 'Not configured'}</b></span>
            <span style={{ textAlign: 'right' }}>Destination<br /><b style={{ fontSize: 13 }}>{(store && store.payoutEmail) || (sessionUser && sessionUser.email) || '—'}</b></span>
          </div>
        </div>
        <div className="sd-card sd-card-pad">
          <div className="sd-card-head"><h2>Payout</h2></div>
          <p style={{ fontSize: 13.5, color: 'var(--sd-muted)', margin: '0 0 12px', lineHeight: 1.6 }}>
            Request a transfer of your settled balance any time. Configure your payout method in <b style={{ color: 'var(--sd-ink)' }}>Settings → Payouts</b>.
          </p>
          <button className="sd-btn sd-btn-primary" style={{ width: '100%', justifyContent: 'center' }} disabled={busy || !(stats.available > 0)} onClick={requestPayout}>
            {busy ? <Loader2 size={15} className="spin" /> : <Plus size={15} />} Request payout of {money(stats.available || 0)}
          </button>
          {msg && <div className={'sd-banner ' + (msg.ok ? 'info' : 'err')} style={{ marginTop: 12 }}>{msg.text}</div>}
        </div>
      </div>

      <div className="sd-card" style={{ padding: 18 }}>
        <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginBottom: 16, flexWrap: 'wrap' }}>
          <span className="sd-tabs">
            {[['all', `All (${rows.length})`], ['sales', `Sales (${rows.length - pending})`], ['payouts', `Payouts (${pending})`]].map(([k, label]) => (
              <button key={k} className={'sd-tab' + (tab === k ? ' active' : '')} onClick={() => setTab(k)}>{label}</button>
            ))}
          </span>
        </div>
        {!ledger ? (
          <div className="sd-empty"><div className="big">Loading the ledger…</div></div>
        ) : filtered.length === 0 ? (
          <div className="sd-empty"><div className="big">No transactions yet</div>Sales and payouts build this ledger automatically.</div>
        ) : (
          <div className="sd-table-wrap">
            <table className="sd-table">
              <thead><tr><th>Date</th><th>Description</th><th>Method</th><th>Amount</th><th>Status</th></tr></thead>
              <tbody>
                {filtered.map(r => (
                  <tr key={r.id}>
                    <td>{shortDate(r.date)}</td>
                    <td><b style={{ color: 'var(--sd-ink)' }}>{r.label}</b></td>
                    <td>{r.dir === 'in' ? 'Sale' : (r.method || 'Payout')}</td>
                    <td><b style={{ color: r.dir === 'in' ? 'var(--sd-green)' : 'var(--sd-ink)' }}>{r.dir === 'in' ? '+' : '−'}{money(r.amount)}</b></td>
                    <td>
                      <span className={'st ' + (r.status === 'completed' || r.status === 'paid' ? 'green' : r.status === 'requested' ? 'amber' : 'muted')}>
                        <span className="dt" />{r.status === 'completed' ? 'Complete' : r.status === 'requested' ? 'Requested' : r.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <style>{`@media (max-width: 1080px){ .sd-pay-grid{ grid-template-columns: 1fr !important; } .sd-stats{ grid-template-columns: 1fr !important; } }`}</style>
    </div>
  );
}
