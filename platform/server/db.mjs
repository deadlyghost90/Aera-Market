import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// ---------------------------------------------------------------------------
// File-backed database. Real persistence inside the sandbox; the interface
// (list/get/insert/update/remove) mirrors Firestore collections so the store
// can be swapped for a Firestore adapter once project credentials arrive.
// ---------------------------------------------------------------------------
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const FILES_DIR = path.join(__dirname, 'files');
const DB_PATH = path.join(DATA_DIR, 'db.json');

for (const d of [DATA_DIR, FILES_DIR]) if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });

const empty = () => ({
  meta: { seededAt: null, counters: {} },
  users: [],           // {id,email,passwordHash,name,role,username,createdAt}
  sessions: {},        // token -> {userId, createdAt}
  stores: [],          // {id,ownerId,username,displayName,bio,status,payoutEmail,payoutMethod,createdAt}
  categories: [],      // {id,name,slug,icon}
  products: [],        // {id,slug,title,description,categorySlug,price,compareAtPrice,images,fileName,fileSize,sellerId,storeId,status,featured,downloads,createdAt}
  orders: [],          // {id,userId,email,items,subtotal,total,status,paymentRef,providerStatus,createdAt}
  transactions: [],    // {id,orderId,type,amount,status,createdAt}
  payouts: [],         // {id,storeId,amount,status,createdAt}
  reviews: [],         // {id,productId,userId,orderId,rating,body,createdAt} - only real verified purchases
  newsletter: [],      // {id,email,createdAt}
  files: {}            // productId -> fileName (actual asset on disk)
});

let db;
try {
  db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
} catch {
  db = empty();
}
const save = () => fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
if (!db.meta) { db = Object.assign(empty(), db); save(); }

export const store = {
  data: db,
  save,
  nextId(col) {
    db.meta.counters[col] = (db.meta.counters[col] || 1000) + 1;
    return `${col.slice(0, 3)}_${db.meta.counters[col]}`;
  },
  list(col, filter = () => true) { return db[col].filter(filter); },
  get(col, id) { return db[col].find(x => x.id === id) || null; },
  findOne(col, filter) { return db[col].find(filter) || null; },
  insert(col, doc) {
    db[col].push(doc);
    save();
    return doc;
  },
  update(col, id, patch) {
    const doc = db[col].find(x => x.id === id);
    if (!doc) return null;
    Object.assign(doc, patch);
    save();
    return doc;
  },
  remove(col, id) {
    const i = db[col].findIndex(x => x.id === id);
    if (i < 0) return false;
    db[col].splice(i, 1);
    save();
    return true;
  }
};

export const filesDir = FILES_DIR;
