// One-off RTDB boot test: loads the adapter against the live database,
// reports the resolved storage mode, and exits non-zero on failure.
const mod = await import('../server/db.mjs');
const { store, storageMode, bootNote } = mod;
console.log('storageMode :', storageMode);
if (bootNote) console.log('bootNote    :', bootNote);
console.log('products    :', store.data.products.length);
console.log('categories  :', store.data.categories.length);
console.log('seededAt    :', store.data.meta.seededAt);
console.log('stray keys  :', Object.keys(store.data).filter(k => !['meta','users','sessions','stores','categories','products','orders','transactions','payouts','reviews','newsletter','files'].includes(k)));
process.exit(storageMode === 'rtdb' && store.data.products.length === 13 ? 0 : 1);
