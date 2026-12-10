// ---------------------------------------------------------------------------
// Seed v3 — the "no fake content" release. The platform boots with REAL
// infrastructure records only:
//   - 8 categories mirroring the owner's Firebase RTDB taxonomy
//     (aera-s-store): per-category min price, max file size and allowed
//     file extensions, which the API enforces on creator listings.
//   - ZERO products, ZERO stores, ZERO users, ZERO reviews. Every product,
//     store, order, review and revenue figure in the system originates from
//     real activity through the app (Studio publishing, checkout, reviews).
//
// Upgrades from seed v1/v2 databases wipe the demo catalog (the 12 bundled
// sample products, the 2 sample stores and their bundled files) while
// preserving all real activity — see server/db.mjs.
// ---------------------------------------------------------------------------

const CATEGORIES = [{"id": "cat_1001","slug": "source-code","name": "Source Code & Projects","icon": "🧑‍💻","description": "Full codebases and ready-to-run projects.","minPriceMinor": 50000,"maxFileMb": 500,"allowedExtensions": ["zip","rar","js","ts","py"]},{"id": "cat_1002","slug": "website-templates","name": "Website Templates","icon": "🖥️","description": "Production-ready site and landing templates.","minPriceMinor": 30000,"maxFileMb": 300,"allowedExtensions": ["zip","html","css","js","png"]},{"id": "cat_1003","slug": "scripts-automation","name": "Scripts & Automation","icon": "⚙️","description": "CLI tools and workflow automation scripts.","minPriceMinor": 20000,"maxFileMb": 100,"allowedExtensions": ["zip","py","js","ts","sh"]},{"id": "cat_1004","slug": "plugins-extensions","name": "Plugins & Extensions","icon": "🧩","description": "Editor plugins, CMS extensions and add-ons.","minPriceMinor": 20000,"maxFileMb": 200,"allowedExtensions": ["zip","jar","php","js","json"]},{"id": "cat_1005","slug": "minecraft","name": "Minecraft Resources","icon": "⛏️","description": "Maps, mods, texture packs and schematics.","minPriceMinor": 10000,"maxFileMb": 500,"allowedExtensions": ["zip","jar","mcpack","schem","png"]},{"id": "cat_1006","slug": "game-assets","name": "Game Development Assets","icon": "🎮","description": "Models, sprites, audio and scene kits.","minPriceMinor": 15000,"maxFileMb": 1000,"allowedExtensions": ["zip","fbx","obj","glb","blend"]},{"id": "cat_1007","slug": "ui-kits-graphics","name": "UI Kits & Graphics","icon": "🎨","description": "Interface kits, icon systems and brand graphics.","minPriceMinor": 10000,"maxFileMb": 300,"allowedExtensions": ["zip","fig","sketch","psd","ai"]},{"id": "cat_1008","slug": "apis-tools","name": "APIs & Developer Tools","icon": "🔌","description": "API wrappers, SDKs and developer utilities.","minPriceMinor": 10000,"maxFileMb": 100,"allowedExtensions": ["zip","json","yaml","js","ts","py","md"]}];

export const SEED_VERSION = 3;

// Identities of the retired v2 demo catalog — used by the boot upgrade in
// server/db.mjs to wipe the sample products/stores/files from existing
// databases without touching anything real.
export const SEED_STORE_IDS = ['sto_1001', 'sto_1002'];
export const SEED_PRODUCT_IDS = Array.from({ length: 12 }, (_, i) => 'pro_' + (1001 + i));
export const SEED_FILE_KEYS = [
  'd67760dbb8deece2-aera-commerce-ui-kit-120-components.zip',
  'a45bd78da868c87a-nova-admin-dashboard-template.zip',
  '7f58bedaf583ee5c-saas-starter-kit-node-auth-billing.zip',
  '2f7196be07c80e8d-invoice-autogen-cli.zip',
  'e98d5c75d39ed85e-aera-dark-vs-code-theme-pack.zip',
  '79944c406c145e00-medieval-hub-spawn-schematic-pack.zip',
  '28a8bda549512de6-low-poly-nature-asset-pack.zip',
  'adccd80764b8da19-aera-design-tokens-json-pack.zip',
  '83d6cf2f6cfdee11-rest-api-starter-express-docs.zip',
  '63fd2e399b2af02f-brand-kit-studio-mint.zip',
  '33c510ced6775db7-bedrock-texture-pack-clean-hud.zip',
  '179c7107f0335264-shopify-conversion-sections.zip',
  'd80f3ef89c32799f-kit.zip'
];

export function seedDb(db) {
  db.meta = {
    seededAt: new Date().toISOString(),
    seedVersion: SEED_VERSION,
    counters: { categories: 1008, users: 1000, stores: 1000, products: 1000, orders: 1000, transactions: 1000, newsletter: 1000 }
  };
  db.users = [];
  db.sessions = {};
  db.stores = [];
  db.categories = JSON.parse(JSON.stringify(CATEGORIES));
  db.products = [];
  db.orders = [];
  db.transactions = [];
  db.payouts = [];
  db.reviews = [];
  db.newsletter = [];
  db.files = {};
  return db;
}
