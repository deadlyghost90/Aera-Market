import { store, storageMode } from '../server/db.mjs';
import { seedDb } from './seed-core.mjs';

// Seeds the platform with REAL records only (embedded in scripts/seed-core.mjs):
//   - 8 categories incl. per-category min price, max file size and allowed
//     file extensions, which the API enforces on creator listings
//   - ZERO demo content: no sample products, no sample stores, no fake
//     accounts. Every product, store, review and revenue figure originates
//     from real activity through the app (Studio publishing, checkout).
//
// Note: the API also self-seeds on boot when it finds an empty database, so
// this script is an explicit/idempotent alternative:
//   npm run seed
if (store.data.meta.seededAt) {
  console.log(`Database already seeded at ${store.data.meta.seededAt} (storage: ${storageMode}) - skipping.`);
} else {
  seedDb(store.data);
  store.save();
  console.log(`Seeded ${store.data.categories.length} categories, 0 demo products (storage: ${storageMode}).`);
}
