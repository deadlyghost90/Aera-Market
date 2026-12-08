# Aera Market

Marketplace for digital products — **Vite + React SPA + Express API**, with
Firebase Auth (project `aera-s-store`) and worldwide payments via Paddle
(Merchant of Record, Pakistan-supported) + Payoneer creator payouts.

This is the whole app at the repo root. The old vanilla-JS prototype lives in
[`legacy/`](legacy/) — kept for reference, superseded by this codebase.

```
src/          React SPA (marketplace, creator platform, admin panel)
server/       Express API (auth, catalog, honest checkout, webhooks, creator, admin)
server/files/ bundled product downloads (seeded catalog, deterministic keys)
scripts/      seed (embedded real catalog from the owner's RTDB taxonomy)
api/          Vercel serverless entry (mounts the Express app)
firebase/     RTDB security rules (firebase deploy --only database)
docs/         DEPLOY.md (Vercel go-live), INTEGRATION.md, PAYMENTS.md
```

## Run locally

```bash
cp .env.example .env     # Firebase client values are pre-filled (public identifiers)
npm install
npm run seed             # optional — the API also self-seeds an empty database
npm run server           # API on :3100
npm run dev              # SPA on :3000 (proxies /api)
```

Demo logins (local fallback auth): `admin@aeramarket.app / admin123`,
`studio@aeramarket.app / creator123`. All real sign-ups go through Firebase.

## Storage: file store vs Firebase RTDB

`server/db.mjs` picks persistence by environment:

| Configuration | Behavior |
|---|---|
| nothing set | file store at `server/data/db.json` (local dev, sandbox) |
| `FIREBASE_DATABASE_URL` + one auth method (see below) | **Firebase RTDB**, node `/aeraMarket` — required on Vercel |

Auth methods for the RTDB backend, in order of preference:

1. `FIREBASE_BACKEND_EMAIL` + `FIREBASE_BACKEND_PASSWORD` + `FIREBASE_API_KEY`
   — the dedicated backend user (`backend@aeramarket.app`); the deployed
   rules pin `/aeraMarket` writes to exactly this email.
2. `FIREBASE_SERVICE_ACCOUNT` — service-account JSON (raw or base64), admin.
3. `FIREBASE_DB_SECRET` — legacy database secret, admin.

Every fresh database — new checkout, wiped `server/data/`, empty
`/aeraMarket` — **self-seeds the same real catalog** (13 products, 8
categories from the owner's RTDB taxonomy, 2 stores). No fake metrics:
orders, reviews and revenue start at zero and grow only from real activity.
Honesty rules: downloads stay locked (HTTP 402) until a signature-verified
provider webhook marks the order `paid`; an order can never be marked paid
any other way.

## Deploy (Vercel)

`vercel.json` builds the SPA into `dist/` and mounts `api/index.mjs` as the
serverless API. Full walkthrough: **[docs/DEPLOY.md](docs/DEPLOY.md)**.

Minimum env vars on Vercel for a *stateful* live store:
`FIREBASE_BACKEND_EMAIL`, `FIREBASE_BACKEND_PASSWORD` (values in your local
`.env`), then deploy the RTDB rules and add your domain to Firebase Auth →
Authorized domains.

## Docs

- [docs/DEPLOY.md](docs/DEPLOY.md) — Vercel + Firebase go-live checklist
- [docs/INTEGRATION.md](docs/INTEGRATION.md) — Firebase & payments integration status
- [docs/PAYMENTS.md](docs/PAYMENTS.md) — worldwide payment architecture (Paddle/Payoneer)
- [docs/MARKETPLACE.md](docs/MARKETPLACE.md) — legacy prototype reference
