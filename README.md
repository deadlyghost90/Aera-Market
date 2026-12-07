# Aera Market — Digital Products Marketplace

**Three experiences, one codebase (in `platform/`):**

1. **Public marketplace** — browse, search, cart, worldwide checkout, customer accounts with real downloads
2. **Creator platform** — intro, sign up/sign in (Firebase), 4-step onboarding, product publishing, public storefronts at `/creator/<username>`, earnings dashboard
3. **Admin panel** — re-skinned inherited views plus a real ledger overview

## Monorepo layout

```
platform/            ← THE APP (Vite + React SPA + Express API) — start here
  server/            Express API: auth, catalog, checkout, payment webhooks, creator, admin
  src/               React app (marketplace / creator / admin)
  scripts/seed.mjs   Seeds categories from the owner's Firebase RTDB + real zip products
  docs/              INTEGRATION.md (Firebase + payments), PAYMENTS.md (architecture)
firebase/            Hardened RTDB security rules (deployable with firebase.json)
docs/                Platform-level integration & payments docs
```

The vanilla-JS prototype that previously lived at this root is preserved in git
history; it is superseded by `platform/`.

## Quick start

```bash
cd platform
cp .env.example .env       # Firebase client values pre-filled (public identifiers)
npm install
npm run seed               # real records — no fake metrics anywhere
npm run server             # API on :3100
npm run dev                # SPA on :3000 (proxies /api + /files)
```

## What is wired up

| Area | Status |
|---|---|
| Firebase Authentication (`aera-s-store`) | Live — email/password + password reset; server verifies every ID token (RS256, aud/iss/exp) |
| Firebase RTDB rules | Hardened rules in `firebase/database.rules.json` — deploy with `firebase deploy --only database` |
| Worldwide payments | Paddle (Merchant of Record, Pakistan-supported) + Payoneer creator payouts. Honest checkout: orders stay `awaiting_payment` until a **signature-verified webhook** confirms payment |
| Downloads | Locked (HTTP 402) until payment confirmed; then real files stream from the server |
| Reviews | Verified buyers only — seeded nothing |
| Admin | Real ledger ($0 GMV until a real sale) + inherited views re-skinned |

## Docs

- [`docs/INTEGRATION.md`](docs/INTEGRATION.md) — Firebase console checklist, RTDB rules deployment, Paddle/Payoneer go-live steps
- [`docs/PAYMENTS.md`](docs/PAYMENTS.md) — worldwide payments architecture and honest-payment guarantees
- [`platform/README.md`](platform/README.md) — architecture and quick start
