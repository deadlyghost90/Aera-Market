#!/usr/bin/env python3
"""One-time ledger cleanup for the "everything real" release.

Removes from server/data/db.json:
  - the junk studio test product ("Mega Kit Legit" — description "valid", no image)
  - ALL seeded/local demo accounts (admin@, studio@, qa.studio@) — from now on
    every account is a real Firebase Auth account; the admin identity is
    bootstrapped from ADMIN_EMAIL / ADMIN_PASSWORD environment variables
  - the rtdb-boot-test order + transaction artifacts and stale sessions

Then regenerate scripts/seed-core.mjs via gen-seed-core.py.
"""
import json

DB = '/home/z/my-project/aera-deploy/repo/server/data/db.json'
db = json.load(open(DB))

before = {k: len(v) if isinstance(v, (list, dict)) else v for k, v in db.items()}

# 1) drop the junk test product
db['products'] = [p for p in db['products'] if p.get('slug') != 'mega-kit-legit']

# 2) real users only — no seeded accounts at all
db['users'] = []

# 3) drop boot-test order artifacts
db['orders'] = []
db['transactions'] = []

# 4) stale sessions belong to removed users
db['sessions'] = {}

json.dump(db, open(DB, 'w'), ensure_ascii=False, indent=2)

after = {k: len(v) if isinstance(v, (list, dict)) else v for k, v in db.items()}
print('before:', before)
print('after :', after)
print('products kept:', [p['slug'] for p in db['products']])
