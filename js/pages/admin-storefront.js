import { mountAdmin, toast } from '../core/admin.js';

const { admin } = await mountAdmin('/admin-storefront.html', {
  title: 'Storefront',
  meta: 'Preview the storefront theme, accent and layout.',
  actions: [{ href: '/index.html', label: 'Open store' }]
});

const preview = document.getElementById('preview');
const themeChips = document.getElementById('theme-chips');
const accentChips = document.getElementById('accent-chips');
const layoutChips = document.getElementById('layout-chips');
const resetButton = document.getElementById('reset-appearance');
const status = document.getElementById('status');

const STORE_KEY = 'aera-storefront-appearance';
const DEFAULTS = { theme: 'dark', accent: 'default', layout: 'wide' };
const ACCENTS = ['default', 'classic', 'violet', 'ocean'];
const THEMES = ['dark', 'light'];
const LAYOUTS = ['wide', 'narrow'];
let state = { ...DEFAULTS };

if (!admin) {
  status.textContent = 'Administrator access is required.';
} else {
  bind(themeChips, 'theme', (value) => {
    preview.dataset.theme = value;
    apply();
  });
  bind(accentChips, 'accent', (value) => {
    if (value === 'default') delete document.body.dataset.accent;
    else document.body.dataset.accent = value;
    apply();
  });
  bind(layoutChips, 'layout', (value) => {
    document.body.dataset.layout = value;
    apply();
  });

  resetButton.addEventListener('click', () => {
    clearSaved();
    apply(DEFAULTS);
    toast('Appearance reset to the store defaults.');
  });

  restore();
}

function bind(group, key, applyFn) {
  group.addEventListener('click', (event) => {
    const chip = event.target.closest(`[data-${key}]`);
    if (!chip) return;
    state[key] = chip.dataset[key];
    syncPressed(group, key, chip.dataset[key]);
    applyFn(chip.dataset[key]);
    save();
  });
}

function syncPressed(group, key, value) {
  for (const chip of group.querySelectorAll(`[data-${key}]`)) {
    chip.setAttribute('aria-pressed', String(chip.dataset[key] === value));
  }
}

function apply(value = state) {
  preview.dataset.theme = value.theme;
  if (value.accent === 'default' || !ACCENTS.includes(value.accent)) {
    delete document.body.dataset.accent;
  } else {
    document.body.dataset.accent = value.accent;
  }
  document.body.dataset.layout = value.layout;
  syncPressed(themeChips, 'theme', value.theme);
  syncPressed(accentChips, 'accent', value.accent);
  syncPressed(layoutChips, 'layout', value.layout);

  status.textContent =
    `${labelFor('theme', value.theme)} surface · ${labelFor('accent', value.accent)} accent · ` +
    `${labelFor('layout', value.layout)} layout. Saved to this browser only.`;
}

function labelFor(key, value) {
  const map = {
    theme: { dark: 'Dark', light: 'Light' },
    accent: { default: 'Lime', classic: 'Classic', violet: 'Violet', ocean: 'Ocean' },
    layout: { wide: 'Wide', narrow: 'Narrow' }
  };
  return map[key][value] ?? value;
}

function restore() {
  const saved = readSaved();
  if (!saved) {
    apply(DEFAULTS);
    return;
  }
  state = {
    theme: THEMES.includes(saved.theme) ? saved.theme : DEFAULTS.theme,
    accent: ACCENTS.includes(saved.accent) ? saved.accent : DEFAULTS.accent,
    layout: LAYOUTS.includes(saved.layout) ? saved.layout : DEFAULTS.layout
  };
  apply(state);
}

function save() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch {
    toast('Appearance could not be saved to this browser.', 'err');
  }
}

function readSaved() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function clearSaved() {
  try {
    localStorage.removeItem(STORE_KEY);
  } catch {
    // storage unavailable; the in-memory defaults still apply
  }
}
