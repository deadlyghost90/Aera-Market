# Aera Market — Vercel + Firebase go-live guide

The repo root is the deployable app: `vercel.json` builds the React SPA
(`npm run build` → `dist/`) and mounts `api/index.mjs` as the serverless API
for every `/api/*` request. The seeded product files ship inside the function
bundle (`server/files/**` via `includeFiles`), so downloads work from cold
starts with zero configuration.

## 1. One-time setup

1. Push this branch to `main` — Vercel auto-deploys (framework: **Other**;
   everything else comes from `vercel.json`).
2. In Vercel → Project → Settings → Environment Variables, add:

   | Variable | Value | Notes |
   |---|---|---|
   | `FIREBASE_BACKEND_EMAIL` | `backend@aeramarket.app` | already created in the project (uid `9KMMht1IfdQFS9iWQL9kZ7U84he2`) |
   | `FIREBASE_BACKEND_PASSWORD` | *(the backend password from your local `.env`)* | server secret |
   | `FIREBASE_DATABASE_URL` | `https://aera-s-store-default-rtdb.europe-west1.firebasedatabase.app` | optional — the client value is baked into the build |
   | `FIREBASE_API_KEY` | *(same as `VITE_FIREBASE_API_KEY`)* | optional — same, baked in |

   The Firebase **web client** values (`VITE_FIREBASE_*`) are public
   identifiers baked into the SPA build — no need to set them on Vercel.
3. Deploy the RTDB rules (Console → Realtime Database → Rules → paste
   `firebase/database.rules.json` → Publish, **or** `firebase deploy --only
   database` locally). The `/aeraMarket` node allows reads/writes **only** to
   `auth.token.email === 'backend@aeramarket.app'`; everything else is
   tightened per docs/INTEGRATION.md.
4. Firebase Console → Authentication → Settings → **Authorized domains** →
   add your Vercel domain (`<project>.vercel.app` and any custom domain).
   Without it, browser sign-in is blocked (`REQUESTS_FROM_REFERER_BLOCKED`).
5. Redeploy after adding env vars. On boot the API reports its state at
   `GET /api/platform` → `storage.mode` should read `rtdb`.

## 2. What works at each configuration level

| Level | Config | Works |
|---|---|---|
| Static-only | no env vars | whole UI, catalog (self-seeded per instance), Firebase sign-in, guest order lookup |
| Stateful | backend user + rules deployed | accounts, orders, sessions, newsletter, creator stores — persisted in RTDB `/aeraMarket` |
| Full payments | + Paddle keys + webhook | worldwide card/PayPal/Apple Pay checkout, auto-unlock of downloads |

Known limits (by design, honest in the UI):

- **Creator file uploads are ephemeral on serverless** (`/tmp` per instance).
  The seeded catalog downloads always work (bundled). Wire object storage
  (Backblaze B2 — already in the CSP) at the marked `saveFile` adapter point
  when creators upload regularly.
- Concurrent serverless instances are eventually consistent (last write wins
  per instance) — fine at marketplace scale; move to Firestore if you need
  transactional guarantees.

## 3. Payments go-live (Paddle)

1. `PADDLE_API_KEY` + `PADDLE_WEBHOOK_SECRET` → Vercel env vars.
2. Paddle dashboard → Notifications → Webhook endpoint:
   `https://<your-domain>/api/payments/webhook/paddle`.
3. Restart/redeploy — `/api/platform` reports `provider: "paddle"`.
4. Test in the Paddle sandbox first: orders flip to `paid` ONLY through the
   signature-verified webhook; there is no path that fakes a payment.

## 4. Verify after first deploy

```bash
curl https://<your-domain>/api/platform     # storage.mode == "rtdb", payments.provider
curl https://<your-domain>/api/catalog      # 8 categories, 13 products
curl https://<your-domain>/                 # SPA HTML
```

Then in the browser: sign up (Firebase), place an order (recorded,
`awaiting_payment`), check Firebase Console → Realtime Database → `/aeraMarket/orders`.
