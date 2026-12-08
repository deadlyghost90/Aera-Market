import { mountAdmin, api, money } from '../core/admin.js';

const { admin } = await mountAdmin('/admin-dashboard.html', {
  title: 'Overview',
  meta: 'Volume, review queue and account totals across the catalog.'
});

const topBody = document.getElementById('top-body');
const topTable = document.getElementById('top-table');
const topEmpty = document.getElementById('top-empty');
const status = document.getElementById('status');

if (!admin) {
  status.textContent = 'Administrator access is required.';
} else {
  await load();
}

async function load() {
  status.textContent = 'Loading…';
  try {
    const [payments, queue, users, approved, categories] = await Promise.all([
      api('/api/admin/payments').catch((error) => {
        status.textContent = error.message || 'Could not load settlement stats.';
        return null;
      }),
      api('/api/admin/products?status=PENDING_REVIEW').catch(() => []),
      api('/api/admin/users').catch(() => []),
      api('/api/admin/products?status=APPROVED').catch(() => []),
      api('/api/categories').catch(() => [])
    ]);

    if (payments?.stats) {
      const stats = payments.stats;
      document.getElementById('kpi-sales').textContent = money(stats.totalVolumeMinor, stats.currency);
      document.getElementById('kpi-orders').textContent = String(stats.successfulCount);
      document.getElementById('kpi-queue').textContent = String(queue.length);
    }

    document.getElementById('kpi-customers').textContent = String(users.length);

    renderTop(approved, categories);

    status.textContent = payments?.stats?.scanComplete
      ? 'Settlement totals cover the full ledger.'
      : 'Settlement totals cover the most recent ' + (payments?.stats?.scanLimit ?? 1000) + ' payments.';
  } catch (error) {
    status.textContent = error.message || 'Could not load the dashboard.';
  }
}

function renderTop(products, categories) {
  const categoryNames = new Map((categories ?? []).map((category) => [category.id, category.name]));

  const top = products
    .filter((product) => (product.salesCount ?? 0) > 0)
    .sort((a, b) => (b.salesCount ?? 0) - (a.salesCount ?? 0))
    .slice(0, 10);

  topBody.replaceChildren();
  topTable.hidden = top.length === 0;
  topEmpty.hidden = top.length > 0;

  const peak = top[0]?.salesCount ?? 0;

  top.forEach((product, index) => {
    const row = document.createElement('tr');

    const rank = document.createElement('td');
    rank.className = 'mono small';
    rank.textContent = String(index + 1).padStart(2, '0');

    const name = document.createElement('td');
    const title = document.createElement('a');
    title.href = `/product.html?id=${encodeURIComponent(product.id)}`;
    title.textContent = product.title;
    const seller = document.createElement('div');
    seller.className = 'muted small';
    seller.textContent = product.sellerName;
    name.append(title, seller);

    const category = document.createElement('td');
    category.className = 'muted small';
    category.textContent = categoryNames.get(product.categoryId) ?? product.categoryId;

    const price = document.createElement('td');
    price.textContent = money(product.priceMinor, product.currency);

    const rating = document.createElement('td');
    const stars = document.createElement('span');
    stars.textContent = (product.rating ?? 0).toFixed(1);
    const out = document.createElement('span');
    out.className = 'muted small';
    out.textContent = ' / 5';
    rating.append(stars, out);

    const sales = document.createElement('td');
    const cell = document.createElement('div');
    cell.style.minWidth = '140px';
    const figure = document.createElement('div');
    figure.className = 'spread';
    const salesCount = document.createElement('span');
    salesCount.textContent = String(product.salesCount ?? 0);
    const bar = document.createElement('div');
    bar.className = 'progress';
    const fill = document.createElement('div');
    fill.className = 'progress-fill';
    fill.style.width = peak ? `${Math.round(((product.salesCount ?? 0) / peak) * 100)}%` : '0%';
    bar.append(fill);
    figure.append(salesCount);
    cell.append(figure, bar);
    sales.append(cell);

    row.append(rank, name, category, price, rating, sales);
    topBody.append(row);
  });
}
