# Creator Studio — setup & operations guide

The Creator Studio is the **separate creators platform** of Aera Market:

| Surface | Route | Auth | Data |
| --- | --- | --- | --- |
| Platform landing | `/creators` | public | marketing |
| Sign up / sign in | `/creator/signup`, `/creator/login` | Firebase Auth | — |
| Studio panel | `/studio`, `/studio/products`, `/studio/products/new`, `/studio/orders`, `/studio/customers`, `/studio/transactions`, `/studio/settings` | Firebase Auth (guarded) | Firestore + RTDB + API ledger |
| Public storefront | `/creator/:handle` | public | API catalog |

Design language follows the DEALPORT reference set (white sidebar with green
active pills, stat cards, green-header tables, pill tabs) while the storefront
keeps its own Aera Market identity — the two UIs are fully separated.

## What runs where

- **Firebase Auth** (project `aera-s-store`) — the studio's identity. After
  sign-in the ID token is exchanged at `POST /api/auth/firebase` for a
  marketplace session, which unlocks the real orders ledger and publishing.
- **Firestore** — `creators/{uid}` profile + `products/{id}` catalog,
  rules-guarded (`firebase/firestore.rules`). The studio surfaces honest
  "rules not deployed" states instead of fake data until you deploy them.
- **Realtime Database** — `/studio/{uid}` presence heartbeat + live stats,
  rules-guarded (`firebase/database.rules.json`, node `studio/$uid`).
- **Backblaze B2** — product images and deliverable files. The browser
  uploads DIRECTLY to B2 with a short-lived ticket from
  `POST /api/studio/upload-ticket` (so Vercel's ~4.5 MB body limit never
  matters). The application key never leaves the server.
- **Marketplace catalog** — `POST /api/studio/publish` writes the studio
  product into the real catalog (category rules, min prices, per-category
  file types enforced server-side). Paid-order downloads of B2-hosted files
  stream through `GET /api/download/...`.

## One-time setup checklist

### 1. Firebase console (project aera-s-store)
1. **Authentication → Sign-in method**: enable *Email/Password* and *Google*.
2. **Authentication → Settings → Authorized domains**: add `localhost`,
   your preview domain and `market.aeraint.online`.
3. **Firestore Database**: create the database if it does not exist yet.
4. Deploy rules (needs the Firebase CLI, logged in as the project owner):

   ```bash
   npm i -g firebase-tools
   firebase deploy --project aera-s-store \
     --only firestore:rules,database
   ```

   `firebase.json` already points to `firebase/firestore.rules` and
   `firebase/database.rules.json`.

### 2. Backblaze B2
The studio uses the `aera-upload` application key. The **key id is known**
(`0038419aba147b90000000001`) but the **secret application key** — shown only
when the key was created — must be added to the environment:

```bash
# .env (local; gitignored) or your Vercel project environment variables
B2_APPLICATION_KEY_ID=0038419aba147b90000000001
B2_APPLICATION_KEY=<the key secret>
B2_BUCKET=            # optional — auto-discovers, prefers a bucket named aera*
```

If the secret is lost, create a new Application Key in the Backblaze console
(App Keys → Add New Key) and paste it. Verify at any time:

```bash
curl -s http://localhost:3100/api/studio/config
# → {"b2":{"enabled":true,"bucket":"...","kind":"allPublic"|...}, ...}
```

Bucket access: **public** buckets serve images straight from the friendly
`f000.backblazeb2.com` URL; **private** buckets are served through the
same-origin proxy `GET /api/b2/file/<key>` (server holds a rolling 7-day
download authorization). Deliverable files always download through the
paid-order endpoint, so buyers can never hotlink them.

### 3. Payments (makes orders become paid)
Unchanged from `docs/DEPLOY.md` — add `PADDLE_API_KEY` +
`PADDLE_WEBHOOK_SECRET`. Until then orders stay `awaiting_payment` and the
studio labels them honestly.

## Studio features (all real-data, no seeded numbers)

- **Dashboard** — revenue per day over the last 7 days from paid orders
  (SVG area chart with hover tooltip), stat cards with honest deltas,
  onboarding checklist, recent orders.
- **Product List** — Firestore catalog with tab pills (all / published /
  drafts / on sale), search, publish ↔ unpublish, edit, delete.
- **Add Product** — reference-faithful form: Basic Details, Pricing
  (discount + tax-included), Inventory (unlimited toggle), image upload panel
  (up to 6, first is the cover, direct to B2), deliverable file upload
  (direct to B2), category + tags + accent color.
- **Order Management** — every checkout that includes the creator's products,
  payment + delivery status badges.
- **Customers** — buyer list derived from real orders, spend, profile panel.
- **Transactions** — sales ledger + payout requests against the settled
  balance (`POST /api/creator/payouts`).
- **Settings** — profile (photo → B2), password change (Firebase reauth),
  store identity (name, handle, logo, bio → live storefront) and payout
  preferences.

## Publishing pipeline

```
Studio (Firestore doc, images/file on B2)
  └─ Publish → POST /api/studio/publish (session-verified)
       ├─ category + price + file-type validation (server-side)
       ├─ writes the product into the marketplace catalog
       └─ buyer checkout → paid (webhook) → GET /api/download streams from B2
```

Unpublishing in the studio marks the doc as a draft; removal from the public
catalog is an admin action (single source of truth stays with the platform).
