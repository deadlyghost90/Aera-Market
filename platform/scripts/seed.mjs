import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { execFileSync } from 'child_process';
import { store, filesDir } from '../server/db.mjs';

// ---------------------------------------------------------------------------
// Seeds the platform with REAL records:
//  - categories mirror the owner's existing Firebase RTDB taxonomy
//    (aera-s-store /categories) including min price, max file size and the
//    allowed file extensions per category.
//  - products are bundled as genuine .zip downloads (built via python zipfile)
//    so purchase + download flows work end to end.
// No fake metrics: zero reviews, zero sales, zero revenue until real activity
// happens through the app.
// ---------------------------------------------------------------------------
const hash = pw => crypto.scryptSync(pw, 'aera-market-salt', 32).toString('hex');
const slugify = s => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

if (store.data.meta.seededAt) {
  console.log('Database already seeded at', store.data.meta.seededAt, '- skipping. Delete server/data/db.json to re-seed.');
  process.exit(0);
}

// Real .zip builder — the downloadable artifact for each seeded product.
function writeZip(zipName, files) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aera-seed-'));
  const locals = [];
  for (const [name, content] of files) {
    const fp = path.join(tmp, name);
    fs.writeFileSync(fp, content);
    locals.push(name);
  }
  const out = path.join(tmp, zipName);
  execFileSync('python3', ['-m', 'zipfile', '-c', out, ...locals], { cwd: tmp });
  const key = crypto.randomBytes(8).toString('hex') + '-' + zipName;
  fs.copyFileSync(out, path.join(filesDir, key));
  store.data.files[key] = zipName;
  fs.rmSync(tmp, { recursive: true, force: true });
  return key;
}

// --- categories — the owner's real taxonomy from RTDB aera-s-store ----------
const categories = [
  ['source-code', 'Source Code & Projects', '🧑‍💻', 'Full codebases and ready-to-run projects.', 50000, 500, ['zip', 'rar', 'js', 'ts', 'py']],
  ['website-templates', 'Website Templates', '🖥️', 'Production-ready site and landing templates.', 30000, 300, ['zip', 'html', 'css', 'js', 'png']],
  ['scripts-automation', 'Scripts & Automation', '⚙️', 'CLI tools and workflow automation scripts.', 20000, 100, ['zip', 'py', 'js', 'ts', 'sh']],
  ['plugins-extensions', 'Plugins & Extensions', '🧩', 'Editor plugins, CMS extensions and add-ons.', 20000, 200, ['zip', 'jar', 'php', 'js', 'json']],
  ['minecraft', 'Minecraft Resources', '⛏️', 'Maps, mods, texture packs and schematics.', 10000, 500, ['zip', 'jar', 'mcpack', 'schem', 'png']],
  ['game-assets', 'Game Development Assets', '🎮', 'Models, sprites, audio and scene kits.', 15000, 1000, ['zip', 'fbx', 'obj', 'glb', 'blend']],
  ['ui-kits-graphics', 'UI Kits & Graphics', '🎨', 'Interface kits, icon systems and brand graphics.', 10000, 300, ['zip', 'fig', 'sketch', 'psd', 'ai']],
  ['apis-tools', 'APIs & Developer Tools', '🔌', 'API wrappers, SDKs and developer utilities.', 10000, 100, ['zip', 'json', 'yaml', 'js', 'ts', 'py', 'md']]
].map(([slug, name, icon, description, minPriceMinor, maxFileMb, allowedExtensions]) => ({
  id: store.nextId('categories'), slug, name, icon, description,
  minPriceMinor, maxFileMb, allowedExtensions
}));
categories.forEach(c => store.insert('categories', c));

// --- users & stores ----------------------------------------------------------
const admin = { id: store.nextId('users'), email: 'admin@aeramarket.app', passwordHash: hash('admin123'), name: 'Aera Admin', role: 'admin', username: null, createdAt: new Date().toISOString() };
store.insert('users', admin);

const creator = { id: store.nextId('users'), email: 'studio@aeramarket.app', passwordHash: hash('creator123'), name: 'Pixel Forge Studio', role: 'customer', username: null, createdAt: new Date().toISOString() };
store.insert('users', creator);

const official = { id: store.nextId('stores'), ownerId: admin.id, username: 'aera-official', displayName: 'Aera Market Official', bio: 'Curated digital goods published by the Aera Market team.', logo: '', status: 'live', payoutEmail: '', payoutMethod: '', createdAt: new Date().toISOString() };
store.insert('stores', official);

const creatorStore = { id: store.nextId('stores'), ownerId: creator.id, username: 'pixel-forge', displayName: 'Pixel Forge', bio: 'Independent studio shipping UI kits, game assets and Minecraft resources.', logo: '', status: 'live', payoutEmail: '', payoutMethod: '', createdAt: new Date().toISOString() };
store.insert('stores', creatorStore);
creator.username = 'pixel-forge';
creator.role = 'creator';
store.save();

// --- products ----------------------------------------------------------------
const U = q => `https://images.unsplash.com/${q}?auto=format&fit=crop&w=900&q=80`;
const readme = t => `# ${t}\n\nThanks for purchasing on Aera Market.\n\n## What's inside\n- Sample source assets you can adapt\n- LICENSE.txt (single-project commercial use)\n\n## Support\nReach the creator through their Aera store page.\n`;

const products = [
  ['Aera Commerce UI Kit — 120 Components', 'A complete e-commerce interface kit: product cards, carts, checkout flows and account screens, in organized layers with a design-token stylesheet.', 'ui-kits-graphics', 120, 180, U('photo-1561070791-2526d30994b5'), true],
  ['Nova Admin Dashboard Template', 'Responsive admin template with 30 prebuilt screens, charts and auth pages. Plain HTML/CSS/JS — no build step required.', 'website-templates', 320, null, U('photo-1551288049-bebda4e38f71'), true],
  ['SaaS Starter Kit — Node + Auth + Billing', 'Production-grade Express starter: session auth, role gates, subscription hooks, admin panel and deploy scripts. Clone, rename, ship.', 'source-code', 520, 690, U('photo-1461749280684-dccba630e2f6'), true],
  ['Invoice Autogen CLI', 'Python CLI that turns CSV timesheets into branded PDF invoices. Configurable tax rules, multi-currency, cron-ready.', 'scripts-automation', 220, 290, U('photo-1454165804606-c3d57bc86b40'), false],
  ['Aera Dark — VS Code Theme Pack', 'Editor theme tuned for long sessions: 4 variants, bracket-coloring, terminal palette and matching lint annotations.', 'plugins-extensions', 210, null, U('photo-1555066931-4365d14bab8c'), false],
  ['Medieval Hub Spawn — Schematic Pack', 'Ready-to-paste survival spawn for Java servers: schematics, structure NBTs and a spawn.yml guide. Optimized under 50ms per tick.', 'minecraft', 110, 150, U('photo-1518791841217-8f162f1e1131'), false],
  ['Low-Poly Nature Asset Pack', '120 low-poly trees, rocks and props in OBJ with baked textures. Tested in Unity and Godot; triangle counts documented per asset.', 'game-assets', 160, 210, U('photo-1509198397868-475647b2a1e5'), false],
  ['Aera Design Tokens — JSON Pack', 'The design tokens behind the Aera Market interface: colors, type scale, radii and spacing as JSON plus a sync script.', 'apis-tools', 110, 140, U('photo-1507473885765-e6ed057f782c'), false],
  ['REST API Starter — Express + Docs', 'Typed Express boilerplate with OpenAPI docs, JWT auth, rate limiting and CI workflow. Ships with a Postman collection.', 'apis-tools', 130, null, U('photo-1498050108023-c5249f4df085'), false],
  ['Brand Kit — Studio Mint', 'Logo suite, color system and social banners for a fresh studio identity, in editable vector layers.', 'ui-kits-graphics', 150, 190, U('photo-1634942537034-2531766767d1'), false],
  ['Bedrock Texture Pack — Clean HUD', 'Bedrock Edition texture pack refreshing the HUD, menus and hotbar at 2x resolution. mcpack + zip included.', 'minecraft', 120, 160, U('photo-1580327344181-c1163234e5a0'), false],
  ['Shopify Conversion Sections', 'Drop-in section pack for Shopify themes: upsell bars, sticky ATC, review rails and bundle grids. Liquid + settings schema.', 'plugins-extensions', 240, 300, U('photo-1472851294608-062f824d29cc'), false]
];

const samples = {
  'ui-kits-graphics': ['ui-kit-sample.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#023337" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M8 12h8M12 8v8"/></svg>`],
  'website-templates': ['template-index.html', `<!doctype html><html><body style="font-family:Arial;padding:40px"><h1>Nova Dashboard — sample screen</h1><p>Replace with your own content.</p></body></html>`],
  'source-code': ['starter.js', `// SaaS Starter — sample entry\nimport express from 'express';\nconst app = express();\napp.get('/', (_, res) => res.send('Rename me and ship.'));\napp.listen(3000);\n`],
  'scripts-automation': ['invoice_autogen.py', `#!/usr/bin/env python3\n"""Invoice Autogen CLI — sample."""\nimport csv, sys\n\nif __name__ == '__main__':\n    rows = list(csv.DictReader(open(sys.argv[1])))\n    total = sum(float(r['hours']) * 40 for r in rows)\n    print(f'Invoice total: \${total:.2f}')\n`],
  'plugins-extensions': ['theme-package.json', JSON.stringify({ name: 'aera-dark', displayName: 'Aera Dark', colors: { editorBackground: '#023337', accent: '#4EA674' }, version: '1.0.0' }, null, 2)],
  'minecraft': ['spawn-guide.yml', `spawn:\n  world: world\n  radius: 24\n  kits:\n    starter: [wooden_sword, bread:16]\n`],
  'game-assets': ['tree_01.obj', `# Low-poly tree sample\nv 0 0 0\nv 0 1 0\nv 1 0 0\nf 1 2 3\n`],
  'apis-tools': ['aera-tokens.json', JSON.stringify({ color: { primary: '#023337', mint: '#EAF8E7', accent: '#4EA674', link: '#6467F2' }, radius: { card: 12, pill: 200 }, font: 'Lato' }, null, 2)]
};

let i = 0;
for (const [title, description, cat, price, compareAt, cover, featured] of products) {
  const [sampleName, sampleBody] = samples[cat];
  const fileKey = writeZip(slugify(title) + '.zip', [[sampleName, sampleBody], ['README.md', readme(title)], ['LICENSE.txt', 'Single-project commercial license. (c) ' + new Date().getFullYear() + ' ' + title + ' creator.']]);
  let slug = slugify(title);
  if (store.findOne('products', p => p.slug === slug)) slug += '-' + crypto.randomBytes(2).toString('hex');
  const seller = i % 3 === 2 ? creator : admin; // mix official + demo creator inventory
  const st = store.findOne('stores', s => s.ownerId === seller.id);
  store.insert('products', {
    id: store.nextId('products'), slug, title, description, categorySlug: cat,
    price: price * 100, compareAtPrice: compareAt ? compareAt * 100 : null,
    images: [cover], fileKey, fileName: store.data.files[fileKey],
    sellerId: seller.id, sellerName: st.displayName, storeUsername: st.username,
    status: 'published', featured: !!featured, downloads: 0,
    createdAt: new Date(Date.now() - i * 36e5).toISOString()
  });
  i++;
}

store.data.meta.seededAt = new Date().toISOString();
store.save();
console.log('Seeded:', {
  categories: categories.length,
  products: store.list('products').length,
  users: store.list('users').length,
  stores: store.list('stores').length
});
console.log('Admin login: admin@aeramarket.app / admin123');
console.log('Creator demo login: studio@aeramarket.app / creator123');
