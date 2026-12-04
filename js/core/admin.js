import { api, currentSession, redirectToLogin, signOut } from './api.js';
import { money, timeAgo, statusBadge, label, toast } from './shell.js';

/**
 * Dark left-sidebar admin shell.
 *
 * Every admin page contains a single <div id="admin-shell"></div> before its
 * own <main>. `mountAdmin` builds the sidebar + topbar inside the shell,
 * moves the page's existing <main> content into the shell's content column
 * (so page scripts keep working against their own ids), resolves the
 * session and enforces the role gate:
 *
 * - no session    -> redirect to /login.html?next=<this page>
 * - role !== ADMIN -> reveal #forbidden (when the page has one)
 *
 * Returns { session, admin } so page scripts keep their own data logic.
 */

const NAV = [
  {
    group: 'Dashboard',
    items: [
      { href: '/admin-dashboard.html', text: 'Overview', icon: 'gauge' },
      { href: '/admin-review.html', text: 'Review queue', icon: 'inbox' },
      { href: '/admin-products.html', text: 'Products', icon: 'box' },
      { href: '/admin-categories.html', text: 'Categories', icon: 'grid' },
      { href: '/admin-payments.html', text: 'Transactions', icon: 'card' },
      { href: '/admin-customers.html', text: 'Customers', icon: 'users' }
    ]
  },
  {
    group: 'Authors',
    items: [{ href: '/admin-authors.html', text: 'Author accounts', icon: 'badge' }]
  },
  {
    group: 'Storefront',
    items: [{ href: '/admin-storefront.html', text: 'Appearance', icon: 'paint' }]
  },
  {
    group: 'Settings',
    items: [
      { href: '/admin-payments.html', text: 'Payouts', icon: 'coin' },
      { href: '/admin-customers.html', text: 'User roles', icon: 'shield' }
    ]
  }
];

const ICONS = {
  gauge: '<path d="M12 4a9 9 0 1 0 9 9"/><path d="M12 13l5-5"/>',
  inbox: '<path d="M4 13h5v6H4zM15 13h5v6h-5zM4 13l2-7h12l2 7"/>',
  box: '<path d="M3 8l9-4 9 4v8l-9 4-9-4V8z"/><path d="M12 12v8M7.5 10l9-4"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
  card: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18"/>',
  users: '<circle cx="9" cy="9" r="3"/><path d="M3 19c1-3 4-4 6-4s5 1 6 4"/><circle cx="17" cy="8" r="2.5"/><path d="M15 14c2 0 4.5 1 5.5 4"/>',
  badge: '<circle cx="12" cy="9" r="4"/><path d="M4 20c1.5-4 5-5 8-5s6.5 1 8 5"/>',
  paint: '<path d="M14 4l6 6-9 9H5v-6l9-9z"/><path d="M5 19v2h2"/>',
  coin: '<circle cx="12" cy="12" r="8"/><path d="M12 8v8M9.5 10h5"/>',
  shield: '<path d="M12 3l7 3v6c0 4-3 6.5-7 8-4-1.5-7-4-7-8V6l7-3z"/>'
};

function navIcon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '18');
  svg.setAttribute('height', '18');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.7');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.innerHTML = ICONS[name] ?? ICONS.box;
  svg.classList.add('admin-nav-icon');
  return svg;
}

function buildSidebar(active, session) {
  const aside = document.createElement('aside');
  aside.className = 'admin-sidebar';

  const brand = document.createElement('a');
  brand.href = '/admin-dashboard.html';
  brand.className = 'admin-brand';
  const mark = document.createElement('span');
  mark.className = 'brand-mark';
  brand.append(mark, document.createTextNode('Aera Market'));
  aside.append(brand);

  const nav = document.createElement('nav');
  nav.className = 'admin-nav';
  for (const group of NAV) {
    const groupNode = document.createElement('div');
    groupNode.className = 'admin-nav-group';
    groupNode.append(Object.assign(document.createElement('span'), { textContent: group.group }));
    for (const item of group.items) {
      const link = document.createElement('a');
      link.href = item.href;
      link.className = 'admin-nav-link';
      if (item.href === active) link.setAttribute('aria-current', 'page');
      link.append(navIcon(item.icon), document.createTextNode(item.text));
      groupNode.append(link);
    }
    nav.append(groupNode);
  }
  aside.append(nav);

  const foot = document.createElement('div');
  foot.className = 'admin-foot';

  const user = document.createElement('div');
  user.className = 'admin-user';
  const avatar = document.createElement('span');
  avatar.className = 'admin-user-avatar';
  avatar.textContent = (session?.displayName || session?.email || '?').slice(0, 1).toUpperCase();
  const userText = document.createElement('span');
  const nameLine = document.createElement('span');
  nameLine.className = 'admin-user-name';
  nameLine.textContent = session?.displayName || session?.email || 'Administrator';
  const roleLine = document.createElement('span');
  roleLine.className = 'admin-user-role';
  roleLine.textContent = 'Administrator';
  userText.append(nameLine, roleLine);
  user.append(avatar, userText);

  const back = document.createElement('a');
  back.href = '/index.html';
  back.className = 'admin-back';
  back.textContent = '← Back to store';

  const signOutButton = document.createElement('button');
  signOutButton.type = 'button';
  signOutButton.className = 'btn btn-ghost admin-signout';
  signOutButton.textContent = 'Sign out';
  signOutButton.addEventListener('click', async () => {
    signOutButton.disabled = true;
    await signOut().catch(() => undefined);
    window.location.assign('/index.html');
  });

  foot.append(user, back, signOutButton);
  aside.append(foot);
  return aside;
}

function buildTopbar(page) {
  const bar = document.createElement('div');
  bar.className = 'admin-topbar';

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'btn btn-ghost btn-sm admin-menu-toggle';
  toggle.textContent = '☰';
  toggle.setAttribute('aria-label', 'Toggle navigation');
  toggle.addEventListener('click', () => {
    const root = document.querySelector('.admin-root');
    if (root) root.toggleAttribute('data-sidebar-open');
  });
  bar.append(toggle);

  const heading = document.createElement('div');
  const title = document.createElement('h2');
  title.className = 'admin-title';
  title.textContent = page.title || 'Admin';
  heading.append(title);
  if (page.meta) {
    const meta = document.createElement('p');
    meta.className = 'admin-title-meta';
    meta.textContent = page.meta;
    heading.append(meta);
  }
  bar.append(heading);

  if (Array.isArray(page.actions) && page.actions.length > 0) {
    const actions = document.createElement('div');
    actions.className = 'admin-topbar-actions';
    for (const action of page.actions) {
      const link = document.createElement('a');
      link.href = action.href;
      link.className = 'btn btn-ghost btn-sm';
      link.textContent = action.label;
      actions.append(link);
    }
    bar.append(actions);
  }
  return bar;
}

/**
 * Mounts the admin shell and runs the session/role gate.
 * @param {string} active  current page href, e.g. '/admin-review.html'
 * @param {{title?: string, meta?: string, actions?: Array<{href: string, label: string}>}} [page]
 * @returns {Promise<{session: object | null, admin: boolean}>}
 */
export async function mountAdmin(active, page = {}) {
  if (!document.querySelector('link[data-aera-ui]')) {
    const style = document.createElement('link');
    style.rel = 'stylesheet';
    style.href = '/css/aera-ui.css';
    style.dataset.aeraUi = 'true';
    document.head.append(style);
  }
  const shell = document.getElementById('admin-shell');
  const root = document.createElement('div');
  root.className = 'admin-root';

  const main = document.createElement('div');
  main.className = 'admin-main';

  const content = document.createElement('div');
  content.className = 'admin-content';
  main.append(buildTopbar(page), content);

  const session = await currentSession();
  root.append(buildSidebar(active, session), main);
  shell?.append(root);

  // Move the page's own <main> content into the shell's column so the page
  // markup (and every id its script uses) stays intact.
  const pageMain = document.querySelector('main');
  if (pageMain && pageMain !== main && !main.contains(pageMain)) {
    content.append(...pageMain.childNodes);
    pageMain.remove();
  }

  const admin = Boolean(session) && session.role === 'ADMIN';
  if (!session) {
    redirectToLogin();
  } else if (!admin) {
    const forbidden = document.getElementById('forbidden');
    if (forbidden) forbidden.hidden = false;
    else toast('Administrator access is required for this page.', 'err');
  }

  return { session, admin };
}

export { api, money, timeAgo, statusBadge, label, toast };
