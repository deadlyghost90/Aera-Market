import { store, storageMode } from '../server/db.mjs';
import { seedDb } from './seed-core.mjs';

// Seeds the platform with REAL records (embedded in scripts/seed-core.mjs,
// generated from the owner's Firebase RTDB taxonomy):
//   - 8 categories incl. per-category min price, max file size and allowed
//     file extensions, which the API enforces on creator listings
//   - 12 products referencing the bundled .zip downloads in server/files/
//   - 2 live creator stores
// No fake accounts, no fake metrics: every user is a real Firebase Auth
// account (or the environment-bootstrapped admin), zero reviews, zero sales,
// zero revenue until real activity happens through the app.
//
// Note: the API also self-seeds on boot when it finds an empty database, so
// this script is an explicit/idempotent alternative:
//   npm run seed
if (store.data.meta.seededAt) {
  console.log(`Database already seeded at ${store.data.meta.seededAt} (storage: ${storageMode}) - skipping.`);
} else {
  seedDb(store.data);
  store.save();
  console.log(`Seeded ${store.data.products.length} products / ${store.data.categories.length} categories (storage: ${storageMode}).`);
}
