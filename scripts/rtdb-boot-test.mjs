// One-off RTDB boot test: loads the adapter against the live database,
// reports the resolved storage mode, and exits non-zero on failure.
// Seed v3: boots must carry the 8-category taxonomy and ZERO demo content.
const mod = await import('../server/db.mjs');
const { store, storageMode, bootNote } = mod;
console.log('storageMode :', storageMode);
if (bootNote) console.log('bootNote    :', bootNote);
console.log('products    :', store.data.products.length);
console.log('stores      :', store.data.stores.length);
console.log('categories  :', store.data.categories.length);
console.log('seedVersion :', store.data.meta.seedVersion);
console.log('seededAt    :', store.data.meta.seededAt);
console.log('stray keys  :', Object.keys(store.data).filter(k => !['meta','users','sessions','stores','categories','products','orders','transactions','payouts','reviews','newsletter','files'].includes(k)));
const ok = storageMode === 'rtdb'
  && store.data.products.length === 0
  && store.data.stores.length === 0
  && store.data.categories.length === 8
  && (store.data.meta.seedVersion || 0) >= 3;
process.exit(ok ? 0 : 1);
