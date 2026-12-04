import { mountAdmin, api, timeAgo, label, toast } from '../core/admin.js';

const { admin, session } = await mountAdmin('/admin-customers.html', {
  title: 'Customers',
  meta: 'Manage account roles and suspend or delete customer records.'
});

const table = document.getElementById('users-table');
const body = document.getElementById('users-body');
const empty = document.getElementById('users-empty');
const statusEl = document.getElementById('status');

const ROLES = ['BUYER', 'SELLER', 'ADMIN'];
const USER_STATUSES = ['ACTIVE', 'SUSPENDED', 'DELETED'];

if (!admin) {
  statusEl.textContent = 'Administrator access is required.';
} else {
  await load();
}

async function load() {
  statusEl.textContent = 'Loading…';
  const users = await api('/api/admin/users').catch((error) => {
    statusEl.textContent = error.message || 'Could not load users.';
    return [];
  });

  body.replaceChildren();
  table.hidden = users.length === 0;
  empty.hidden = users.length > 0;

  for (const user of users) {
    body.append(row(user));
  }

  statusEl.textContent = `${users.length} account(s) on the platform.`;
}

function row(user) {
  const tr = document.createElement('tr');

  const account = document.createElement('td');
  const cell = document.createElement('div');
  cell.className = 'row';
  cell.style.gap = '10px';

  const avatar = document.createElement('span');
  avatar.className = 'admin-avatar';
  avatar.textContent = (user.displayName?.[0] ?? '?').toUpperCase();

  const text = document.createElement('div');
  const name = document.createElement('strong');
  name.textContent = user.displayName || user.uid;
  if (user.uid === session?.uid) {
    const self = document.createElement('span');
    self.className = 'badge badge-ok';
    self.textContent = 'You';
    self.style.marginLeft = '8px';
    name.append(self);
  }
  const uid = document.createElement('div');
  uid.className = 'mono muted small';
  uid.textContent = user.uid;
  text.append(name, uid);

  cell.append(avatar, text);
  account.append(cell);

  const email = document.createElement('td');
  email.className = 'mono small';
  email.textContent = user.email || '—';

  const role = document.createElement('td');
  role.append(select('role-select', user.role, ROLES, (next) => change(user, { role: next })));

  const state = document.createElement('td');
  state.append(select('status-select', user.status, USER_STATUSES, (next) => change(user, { status: next })));

  const joined = document.createElement('td');
  joined.className = 'muted small';
  joined.textContent = user.createdAt ? timeAgo(user.createdAt) : '—';

  tr.append(account, email, role, state, joined);
  return tr;
}

function select(_name, value, options, onPick) {
  const element = document.createElement('select');
  element.className = 'btn btn-sm';
  element.style.height = '36px';

  for (const option of options) {
    const node = document.createElement('option');
    node.value = option;
    node.textContent = option === 'ADMIN' ? 'Administrator' : option.toLowerCase();
    element.append(node);
  }
  element.value = options.includes(value) ? value : options[0];

  element.addEventListener('change', async () => {
    element.disabled = true;
    await onPick(element.value);
    element.disabled = false;
  });

  return element;
}

async function change(user, patch) {
  try {
    await api('/api/admin/users', {
      method: 'PATCH',
      body: { uid: user.uid, ...patch }
    });
    toast(`Updated ${patch.role ? `role to ${patch.role}` : `status to ${label(patch.status)}`}`);
    await load();
  } catch (error) {
    toast(error.message || 'The update was rejected.', 'err');
    await load();
  }
}
