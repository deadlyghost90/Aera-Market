#!/usr/bin/env python3
"""Generate scripts/seed-core.mjs from the seeded database (server/data/db.json).

The emitted module embeds the real catalog (categories from the owner's RTDB
taxonomy, stores, demo users, products with deterministic file keys and the
file map) so every fresh boot self-seeds identical records — locally, in
containers, on Vercel, or into an empty RTDB namespace. No python zip building,
no random keys: product downloads reference the bundled files in server/files/.
"""
import json, os, sys

APP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB_PATH = os.path.join(APP, 'server', 'data', 'db.json')
OUT = os.path.join(APP, 'scripts', 'seed-core.mjs')

db = json.load(open(DB_PATH))

def clean(v):
    return json.dumps(v, ensure_ascii=False, separators=(',', ': '))

users = [u for u in db.get('users', []) if 'preview-test' not in u.get('email', '')]
for u in users:
    u.pop('firebaseUid', None)  # demo users are local-fallback accounts

products = db.get('products', [])
files = db.get('files', {})
counters = db.get('meta', {}).get('counters', {})
categories = db.get('categories', [])
stores = db.get('stores', [])

# Catalog layout version — bumped when the embedded catalog changes so remote
# databases (RTDB) upgrade themselves on boot instead of serving stale data.
SEED_VERSION = 2

missing = [p['fileKey'] for p in products if p.get('fileKey') and p['fileKey'] not in files]
if missing:
    sys.exit(f'products reference file keys missing from the files map: {missing}')

out = f'''// ---------------------------------------------------------------------------
// GENERATED FILE — the embedded seed catalog. Source of truth:
//   server/data/db.json  ->  regenerate via  python3 scripts/gen-seed-core.py
//
// Every fresh boot (new checkout, wiped server/data, empty RTDB namespace)
// self-seeds these real records: categories mirror the owner's Firebase RTDB
// taxonomy (aera-s-store), products reference the bundled downloads in
// server/files/ by deterministic key. No fake metrics anywhere — orders,
// reviews and revenue start at zero and only grow from real activity.
// ---------------------------------------------------------------------------

const CATEGORIES = {clean(categories)};

const STORES = {clean(stores)};

const USERS = {clean(users)};

const PRODUCTS = {clean(products)};

const FILES = {clean(files)};

const COUNTERS = {clean(counters)};

// Catalog layout version — bumped when the embedded catalog changes so remote
// databases (RTDB) upgrade themselves on boot instead of serving stale data.
export const SEED_VERSION = {SEED_VERSION};

export function seedDb(db) {{
  db.meta = {{ seededAt: new Date().toISOString(), seedVersion: SEED_VERSION, counters: JSON.parse(JSON.stringify(COUNTERS)) }};
  db.users = JSON.parse(JSON.stringify(USERS));
  db.sessions = {{}};
  db.stores = JSON.parse(JSON.stringify(STORES));
  db.categories = JSON.parse(JSON.stringify(CATEGORIES));
  db.products = JSON.parse(JSON.stringify(PRODUCTS));
  db.orders = [];
  db.transactions = [];
  db.payouts = [];
  db.reviews = [];
  db.newsletter = [];
  db.files = JSON.parse(JSON.stringify(FILES));
  return db;
}}
'''

with open(OUT, 'w') as f:
    f.write(out)

print(f'wrote {OUT}')
print(f'  categories={len(categories)} stores={len(stores)} users={len(users)} products={len(products)} files={len(files)}')
print(f'  bundled files present:', all(
    os.path.exists(os.path.join(APP, 'server', 'files', k)) for k in files
))
