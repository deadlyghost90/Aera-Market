import { mountAdmin, api, money, label, toast } from '../core/admin.js';
import { formatDate } from '../core/format.js';

const { admin } = await mountAdmin('/admin-payments.html', {
  title: 'Transactions',
  meta: 'Settlement volume, commission and open refund requests.'
});

const statusText = document.getElementById('status');
const filters = document.getElementById('filters');
const table = document.getElementById('payments-table');
const body = document.getElementById('payments-body');
const paymentsEmpty = document.getElementById('payments-empty');
const refundsTable = document.getElementById('refunds-table');
const refundsBody = document.getElementById('refunds-body');
const refundsEmpty = document.getElementById('refunds-empty');

if (!admin) {
  statusText.textContent = 'Administrator access is required.';
} else {
  filters.hidden = false;
  await load();
}

function currentQuery() {
  const params = new URLSearchParams();
  const status = document.getElementById('filter-status').value;
  const search = document.getElementById('filter-search').value.trim();
  if (status && status !== 'ALL') params.set('status', status);
  if (search) params.set('q', search);
  return params.toString();
}

async function load() {
  statusText.textContent = 'Loading…';
  try {
    const query = currentQuery();
    const result = await api(`/api/admin/payments${query ? `?${query}` : ''}`);

    renderKpis(result.stats, result.payments);
    renderPayments(result.payments);
    renderRefunds(result.refunds);

    statusText.textContent = result.stats.scanComplete
      ? `Showing ${result.payments.length} payment(s).`
      : `Showing ${result.payments.length} payment(s) from the most recent ${result.stats.scanLimit}.`;
  } catch (error) {
    statusText.textContent = error.message || 'Could not load payments.';
  }
}

function renderKpis(stats, payments) {
  const set = (id, value) => {
    document.getElementById(id).textContent = value;
  };

  set('kpi-revenue', money(stats.totalVolumeMinor, stats.currency));
  set('kpi-completed', String(stats.successfulCount));
  set('kpi-pending', String(stats.pendingCount));
  set('kpi-failed', String(stats.failedCount));

  const gateway = payments.find((payment) => payment.gateway)?.gateway ?? 'safepay';
  set('kpi-gateway', gateway);
  set('kpi-gateway-sub', `${stats.scannedPayments} payment(s) scanned`);
  set('kpi-commission', money(stats.platformCommissionMinor, stats.currency));
  set('kpi-commission-sub', `40% platform share of successful volume`);
  set('kpi-seller', money(stats.sellerPayableMinor, stats.currency));
  set('kpi-seller-sub', `Refunded ${money(stats.refundedAmountMinor, stats.currency)}`);
  set('kpi-refunds', String(stats.openRefundRequests));
  set('kpi-refunds-sub', 'Open refund requests across the catalog');
}

function renderPayments(payments) {
  body.replaceChildren();
  table.hidden = payments.length === 0;
  paymentsEmpty.hidden = payments.length > 0;

  for (const payment of payments) {
    const row = document.createElement('tr');

    const date = document.createElement('td');
    date.textContent = formatDate(payment.createdAt);

    const tracker = document.createElement('td');
    tracker.className = 'mono small';
    tracker.textContent = payment.gatewayTrackerId || payment.id;

    const customer = document.createElement('td');
    customer.className = 'mono small';
    customer.textContent = payment.userId;

    const product = document.createElement('td');
    product.textContent = payment.productName;

    const amount = document.createElement('td');
    amount.textContent = money(payment.amountMinor, payment.currency);

    const commission = document.createElement('td');
    commission.textContent = money(payment.commissionMinor, payment.currency);

    const state = document.createElement('td');
    const badge = document.createElement('span');
    badge.className = statusClass(payment.status);
    badge.textContent = label(payment.status);
    state.append(badge);

    row.append(date, tracker, customer, product, amount, commission, state);
    body.append(row);
  }
}

function statusClass(status) {
  if (status === 'PAID') return 'badge badge-ok';
  if (['REFUND_PENDING', 'PARTIALLY_REFUNDED', 'REFUNDED'].includes(status)) return 'badge badge-warn';
  if (status === 'FAILED') return 'badge badge-bad';
  return 'badge badge-warn';
}

function renderRefunds(refunds) {
  const open = refunds.filter((refund) => ['REQUESTED', 'APPROVED'].includes(refund.status));

  refundsBody.replaceChildren();
  refundsTable.hidden = open.length === 0;
  refundsEmpty.hidden = open.length > 0;

  for (const refund of open) {
    const row = document.createElement('tr');

    const date = document.createElement('td');
    date.textContent = formatDate(refund.createdAt);

    const payment = document.createElement('td');
    payment.className = 'mono small';
    payment.textContent = refund.paymentId;

    const amount = document.createElement('td');
    amount.textContent = money(refund.amountMinor, refund.currency);

    const reason = document.createElement('td');
    reason.textContent = refund.reason;

    const state = document.createElement('td');
    const badge = document.createElement('span');
    badge.className = statusClass(refund.status);
    badge.textContent = label(refund.status);
    state.append(badge);

    const actions = document.createElement('td');
    actions.className = 'admin-row-actions';
    actions.append(...buildActions(refund));

    row.append(date, payment, amount, reason, state, actions);
    refundsBody.append(row);
  }
}

function buildActions(refund) {
  const buttons = [];

  if (refund.status === 'REQUESTED') {
    const approve = document.createElement('button');
    approve.type = 'button';
    approve.className = 'btn btn-sm';
    approve.textContent = 'Approve';
    approve.addEventListener('click', () => act(refund.id, 'approve'));
    buttons.push(approve);

    const reject = document.createElement('button');
    reject.type = 'button';
    reject.className = 'btn btn-danger btn-sm';
    reject.textContent = 'Reject';
    reject.addEventListener('click', () => act(refund.id, 'reject'));
    buttons.push(reject);
  }

  if (refund.status === 'APPROVED') {
    const complete = document.createElement('button');
    complete.type = 'button';
    complete.className = 'btn btn-sm';
    complete.textContent = 'Mark completed';
    complete.addEventListener('click', () => act(refund.id, 'complete'));
    buttons.push(complete);
  }

  return buttons;
}

async function act(refundId, action) {
  const note = window.prompt('Note for the audit log (optional)') || undefined;

  let gatewayRefundId;
  if (action === 'complete') {
    gatewayRefundId =
      window.prompt('Gateway refund reference from the Safepay dashboard (required)') || '';
    if (!gatewayRefundId) {
      toast('A gateway refund reference is required to mark a refund completed.', 'err');
      return;
    }
  }

  try {
    await api(`/api/admin/refunds/${encodeURIComponent(refundId)}`, {
      method: 'PATCH',
      body: { action, note, gatewayRefundId }
    });
    toast(`Refund ${action === 'approve' ? 'approved' : action === 'reject' ? 'rejected' : 'marked completed'}`);
    await load();
  } catch (error) {
    toast(error.message || 'The action failed.', 'err');
  }
}

filters.addEventListener('submit', (event) => {
  event.preventDefault();
  void load();
});
