import { mountAdmin, api, money, label, statusBadge, toast } from '../core/admin.js';

const { admin } = await mountAdmin('/admin-products.html', {
  title: 'Products',
  meta: 'Search the catalog by status, then approve, suspend or send listings back for changes.'
});

const tabs = document.getElementById('status-tabs');
const search = document.getElementById('filter-search');
const table = document.getElementById('products-table');
const body = document.getElementById('products-body');
const empty = document.getElementById('products-empty');
const statusEl = document.getElementById('status');
const pagination = document.getElementById('pagination');
const pagePrev = document.getElementById('page-prev');
const pageNext = document.getElementById('page-next');
const pageLabel = document.getElementById('page-label');

let activeStatus = 'PENDING_REVIEW';
let fetched = [];
let categoryNames = new Map();
let page = 1;
const perPage = 10;

if (!admin) {
  statusEl.textContent = 'Administrator access is required.';
} else {
  tabs.addEventListener('click', (event) => {
    const chip = event.target.closest('[data-status]');
    if (!chip) return;
    activeStatus = chip.dataset.status;
    page = 1;
    for (const button of tabs.querySelectorAll('[data-status]')) {
      button.setAttribute('aria-pressed', String(button === chip));
    }
    void load();
  });

  let timer;
  search.addEventListener('input', () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      page = 1;
      renderFetched();
    }, 180);
  });

  pagePrev.addEventListener('click', () => {
    if (page > 1) {
      page -= 1;
      renderFetched();
    }
  });
  pageNext.addEventListener('click', () => {
    if (page * perPage < filtered().length) {
      page += 1;
      renderFetched();
    }
  });

  await load();
}

async function load() {
  statusEl.textContent = 'Loading…';
  const [products, categories] = await Promise.all([
    api(`/api/admin/products?status=${encodeURIComponent(activeStatus)}`).catch((error) => {
      statusEl.textContent = error.message || 'Could not load products.';
      return [];
    }),
    api('/api/categories').catch(() => [])
  ]);
  fetched = products;
  categoryNames = new Map(categories.map((category) => [category.id, category.name]));
  page = 1;
  renderFetched();
}

function filtered() {
  const term = search.value.trim().toLowerCase();
  if (!term) return fetched;
  return fetched.filter((product) =>
    [product.title, product.sellerName, product.id].some((value) =>
      String(value ?? '').toLowerCase().includes(term)
    )
  );
}

function renderFetched() {
  const rows = filtered();
  body.replaceChildren();
  table.hidden = rows.length === 0;
  empty.hidden = rows.length > 0;

  const pages = Math.max(1, Math.ceil(rows.length / perPage));
  if (page > pages) page = pages;
  const start = (page - 1) * perPage;

  for (const product of rows.slice(start, start + perPage)) {
    body.append(row(product));
  }

  pagination.hidden = pages <= 1;
  pageLabel.textContent = `${page} / ${pages}`;
  pagePrev.disabled = page <= 1;
  pageNext.disabled = page >= pages;

  statusEl.textContent = `${rows.length} ${label(activeStatus).toLowerCase()} product(s)`;
}

function row(product) {
  const tr = document.createElement('tr');

  const productCell = document.createElement('td');
  const cell = document.createElement('div');
  cell.className = 'row';
  cell.style.gap = '12px';

  const thumb = document.createElement('span');
  thumb.className = 'admin-thumb';
  const img = document.createElement('img');
  img.src = `/api/previews/${encodeURIComponent(product.id)}`;
  img.alt = product.title;
  img.addEventListener('error', () => thumb.replaceWith(document.createTextNode('·')));
  thumb.append(img);

  const text = document.createElement('div');
  const link = document.createElement('a');
  link.href = `/product.html?id=${encodeURIComponent(product.id)}`;
  link.textContent = product.title;
  const meta = document.createElement('div');
  meta.className = 'muted small';
  meta.textContent = `${product.sellerName} · ${product.id}`;
  text.append(link, meta);

  cell.append(thumb, text);
  productCell.append(cell);

  const category = document.createElement('td');
  category.className = 'muted small';
  category.textContent = categoryNames.get(product.categoryId) ?? product.categoryId;

  const price = document.createElement('td');
  price.textContent = money(product.priceMinor, product.currency);

  const state = document.createElement('td');
  const badge = document.createElement('span');
  badge.className = statusBadge(product.status);
  badge.textContent = label(product.status);
  state.append(badge);

  const actions = document.createElement('td');
  actions.className = 'admin-row-actions';
  actions.append(...actionsFor(product));

  tr.append(productCell, category, price, state, actions);
  return tr;
}

function actionsFor(product) {
  const buttons = [];

  const add = (text, decision, className) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.textContent = text;
    button.addEventListener('click', () => decide(product, decision, button));
    buttons.push(button);
  };

  switch (product.status) {
    case 'PENDING_REVIEW':
      add('Approve', 'APPROVE', 'btn btn-primary btn-sm');
      add('Request changes', 'REQUEST_CHANGES', 'btn btn-sm');
      add('Reject', 'REJECT', 'btn btn-danger btn-sm');
      break;
    case 'SUSPENDED':
      add('Restore', 'APPROVE', 'btn btn-primary btn-sm');
      break;
    case 'APPROVED':
      add('Suspend', 'SUSPEND', 'btn btn-danger btn-sm');
      break;
    default:
      break;
  }

  if (buttons.length === 0) {
    const muted = document.createElement('span');
    muted.className = 'muted small';
    muted.textContent = 'No action available';
    buttons.push(muted);
  }

  return buttons;
}

async function decide(product, decision, button) {
  const requiresNote = decision !== 'APPROVE';
  const note = requiresNote
    ? window.prompt(`Explain ${label(decision).toLowerCase()} (at least 20 characters)`)
    : window.prompt('Reviewer note (optional)', '') || '';

  if (note === null) return;
  if (requiresNote && note.trim().length < 20) {
    toast('The explanation needs at least 20 characters.', 'err');
    return;
  }

  button.disabled = true;
  try {
    await api('/api/admin/products', {
      method: 'POST',
      body: {
        productId: product.id,
        decision,
        note: note.trim() ? note.trim() : undefined
      }
    });
    toast(decision === 'APPROVE' ? 'Product approved' : 'Decision saved');
    await load();
  } catch (error) {
    button.disabled = false;
    toast(error.message || 'Could not save the decision.', 'err');
  }
}
