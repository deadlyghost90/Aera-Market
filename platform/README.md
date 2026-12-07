# Aera Market — platform (v2)

The current, canonical Aera Market application: a digital-products marketplace
with a public storefront, a creator platform and an admin dashboard, backed by
an Express API, Firebase Authentication (project `aera-s-store`) and
worldwide-capable payments.

> The vanilla JS version that used to live at this repo root is kept for
> reference/deployment history. **This `platform/` directory is the app to run.**

## Quick start

```bash
cd platform
cp .env.example .env          # Firebase client values are pre-filled (public identifiers)
npm install
npm run seed                  # real records: RTDB taxonomy + genuine zip products (no fake metrics)
npm run server                # Express API on :3100
# in a second terminal
npm run dev                   # Vite SPA on :3000 (proxies /api and /files to :3100)
```

Demo logins created by the seed (legacy/local, rotate before production):

- Admin: `admin@aeramarket.app` / `admin123`
- Creator: `studio@aeramarket.app` / `creator123`

All **new** accounts go through Firebase (email/password; password reset included).

## Architecture

```
platform/
  server/index.mjs   Express API — auth, catalog, checkout, webhooks, creator, admin
  server/db.mjs      file-backed store (same shape as Firestore collections)
  src/lib/           api client, Firebase auth bridge, cart/wishlist, router, format
  src/site/          marketplace chrome (header/footer/product card)
  src/pages/         landing, browse, product, cart, checkout, account, saved, static
  src/creator/       intro, auth, 4-step onboarding, dashboard, public store
  src/admin/         admin dashboard (real ledger only — $0 GMV until a real payment clears)
  scripts/seed.mjs   seeds categories from the owner's RTDB + real zip products
```

### Payments (worldwide)

Stripe and PayPal do not support Pakistan-based accounts, so checkout is built
around **Paddle (Merchant of Record)** with **Payoneer** for creator payouts.
Orders are recorded honestly: `awaiting_payment` until `/api/payments/webhook/:provider`
receives a **signature-verified** webhook; downloads stay locked (HTTP 402) until
then. Set `PADDLE_API_KEY` + `PADDLE_WEBHOOK_SECRET` in `.env` to go live — see
`docs/PAYMENTS.md` and `docs/INTEGRATION.md`.

### Firebase connection

- Client: Identity Toolkit sign-in/up + password reset (`.env` → `VITE_FIREBASE_*`)
- Server: ID-token verification against Google public keys (RS256, aud/iss/exp) → `/api/auth/firebase`
- RTDB security rules: `firebase/database.rules.json` (deploy with the Firebase CLI)
- Console checklist (Google sign-in toggle, authorized domains, rules): `docs/INTEGRATION.md`
