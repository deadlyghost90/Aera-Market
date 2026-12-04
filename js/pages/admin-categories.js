import { mountAdmin, api, money, toast } from '../core/admin.js';

const { session, admin } = await mountAdmin('/admin-categories.html', {
  title: 'Categories',
  meta: 'Each category decides which product types, file types and prices are accepted.',
  actions: [{ href: '/admin-review.html', label: 'Review queue' }]
});

const grid = document.getElementById('grid');
const empty = document.getElementById('empty');
const statusText = document.getElementById('status');
const createCard = document.getElementById('create-card');
const kindsSelect = document.getElementById('kinds');

const KINDS = [
  'SOURCE_CODE', 'WEBSITE_TEMPLATE', 'SCRIPT_AUTOMATION', 'PLUGIN_EXTENSION',
  'API_TOOL', 'SOFTWARE_APP', 'MINECRAFT_RESOURCE', 'GAME_ASSET', 'UI_KIT', 'GRAPHICS', 'OTHER'
];

if (admin) {
  for (const kind of KINDS) {
    const option = document.createElement('option');
    option.value = kind;
    option.textContent = kind.replace(/_/g, ' ').toLowerCase();
    kindsSelect.append(option);
  }
  createCard.hidden = false;
  bindCreate();
  await load();
}

async function load() {
  statusText.textContent = 'Loading…';
  const categories = await api('/api/admin/categories').catch(() => null);

  if (!categories) {
    statusText.textContent = 'Could not load categories.';
    empty.hidden = false;
    return;
  }

  statusText.textContent = `${categories.length} categor${categories.length === 1 ? 'y' : 'ies'}`;
  empty.hidden = categories.length > 0;
  grid.replaceChildren();

  for (const category of categories) {
    grid.append(card(category));
  }
}

function card(category) {
  const node = document.createElement('article');
  node.className = 'card card-elevated';

  const head = document.createElement('div');
  head.className = 'spread';

  const left = document.createElement('div');
  const name = document.createElement('h3');
  name.textContent = category.name;
  const slug = document.createElement('div');
  slug.className = 'mono muted small';
  slug.textContent = category.slug;
  left.append(name, slug);

  const badge = document.createElement('span');
  badge.className = category.active ? 'badge badge-ok' : 'badge badge-bad';
  badge.textContent = category.active ? 'Active' : 'Hidden';
  head.append(left, badge);

  const desc = document.createElement('p');
  desc.className = 'muted small mt-2';
  desc.textContent = category.description;

  const facts = document.createElement('dl');
  facts.className = 'summary-list mt-2';
  for (const [term, value] of [
    ['Types', category.allowedKinds.map((kind) => kind.replace(/_/g, ' ').toLowerCase()).join(', ')],
    ['Files', category.allowedExtensions.join(', ')],
    ['Max size', `${category.maxFileMb} MB`],
    ['Min price', money(category.minPriceMinor)],
    ['Order', String(category.sort)]
  ]) {
    facts.append(
      document.createElement('dt'),
      Object.assign(document.createElement('dd'), { textContent: value })
    );
    facts.firstChild.textContent = term;
  }

  const actions = document.createElement('div');
  actions.className = 'admin-row-actions mt-2';

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'btn btn-sm';
  toggle.textContent = category.active ? 'Hide' : 'Publish';
  toggle.addEventListener('click', async () => {
    toggle.disabled = true;
    try {
      await api('/api/admin/categories', {
        method: 'PATCH',
        body: { id: category.id, active: !category.active }
      });
      toast(category.active ? 'Category hidden' : 'Category published');
      await load();
    } catch (error) {
      toggle.disabled = false;
      toast(error.message || 'Could not update the category', 'err');
    }
  });

  const addProduct = document.createElement('a');
  addProduct.href = '/seller-dashboard.html?category=' + encodeURIComponent(category.id);
  addProduct.className = 'btn btn-ghost btn-sm';
  addProduct.textContent = 'Add product';

  actions.append(toggle, addProduct);
  node.append(head, desc, facts, actions);
  return node;
}

function bindCreate() {
  const form = document.getElementById('create-form');

  form.elements.namedItem('name').addEventListener('input', (event) => {
    const slugField = form.elements.namedItem('slug');
    if (slugField.dataset.touched === '1') return;
    slugField.value = event.target.value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60);
  });

  form.elements.namedItem('slug').addEventListener('input', (event) => {
    event.target.dataset.touched = '1';
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const kinds = Array.from(kindsSelect.selectedOptions).map((option) => option.value);

    if (kinds.length === 0) {
      toast('Select at least one product type', 'err');
      return;
    }

    try {
      await api('/api/admin/categories', {
        method: 'POST',
        body: {
          name: data.get('name'),
          slug: data.get('slug'),
          description: data.get('description'),
          allowedKinds: kinds,
          allowedExtensions: String(data.get('extensions'))
            .split(',')
            .map((value) => value.trim().toLowerCase())
            .filter(Boolean),
          maxFileMb: Number(data.get('maxFileMb')),
          minPriceMinor: Math.round(Number(data.get('minPrice')) * 100),
          sort: Number(data.get('sort')),
          active: true
        }
      });
      toast('Category created');
      form.reset();
      kindsSelect.selectedIndex = -1;
      form.elements.namedItem('slug').dataset.touched = '0';
      await load();
    } catch (error) {
      toast(error.message || 'Could not create the category', 'err');
    }
  });
}
