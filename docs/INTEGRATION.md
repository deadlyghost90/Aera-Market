# Aera Market — Firebase & Worldwide Payments Integration

_Status: 2026-12-07 · Firebase project `aera-s-store` (Realtime Database, europe-west1)_

---

## 1. Firebase — what is live with this project

| Item | Status |
|---|---|
| Client config (API key, authDomain, projectId, databaseURL, appId…) | stored as `VITE_FIREBASE_*` (see `platform/.env.example`) |
| Email/Password sign-in | **enabled in the project** (verified via Identity Toolkit probe) |
| Sign-up / sign-in through Firebase | live — client calls Identity Toolkit REST, server verifies the ID token (RS256 signature, `aud`, `iss`, `exp`) against Google's public keys, then issues its own session. No service account needed |
| Server-side token verification | `/api/auth/firebase` — forged/mismatched tokens are rejected (tested → 401) |
| Password reset email | live ("Forgot password?" on the account page) |
| Google sign-in button | needs one console toggle (below) |
| Realtime Database as app database | prepared — rules in `firebase/database.rules.json` |

### 1.1 One-time console checklist

1. **Google sign-in** — Console → Authentication → Sign-in method → Google → Enable. (The session-exchange endpoint already accepts any verified Firebase ID token.)
2. **Authorized domains** — Console → Authentication → Settings → Authorized domains → add your preview/production domain. Without it, browser sign-in from that domain is blocked (`REQUESTS_FROM_REFERER_BLOCKED`).
3. **Lock down the Realtime Database** — an anonymous read of the RTDB succeeded at the root (`/categories`, `/users`, `/sellers` were world-readable). The hardened rules in `firebase/database.rules.json` fix this. Deploy:

```bash
npm i -g firebase-tools
firebase login
firebase deploy --only database     # uses firebase.json → firebase/database.rules.json
```

4. **(Optional) service account** — only needed if the backend should write to RTDB directly or use Admin SDK features. Create one in Project settings → Service accounts; store it as `GOOGLE_APPLICATION_CREDENTIALS` in `.env` — never commit it.

### 1.2 Existing RTDB data — adopted

The app's category taxonomy is taken **from the RTDB** (`/categories`): Source Code & Projects, Website Templates, Scripts & Automation, Plugins & Extensions, Minecraft Resources, Game Development Assets, UI Kits & Graphics, APIs & Developer Tools — including per-category `minPriceMinor`, `maxFileMb` and `allowedExtensions`, which the API enforces on creator listings (under-minimum price and wrong file type are both rejected).

---

## 2. Worldwide payments (Stripe/PayPal gap in Pakistan)

Stripe does not support Pakistan-based accounts and PayPal has no local Pakistan service. The working stack (researched Dec 2026):

| Layer | Provider | Why |
|---|---|---|
| Checkout / card acceptance | **Paddle** (Merchant of Record) | Paddle support confirms it supports sellers based in Pakistan. Accepts cards, PayPal, Apple Pay worldwide and remits global sales tax/VAT. Fee ≈ 5% + $0.50 |
| Alternative MoR | 2Checkout (Verifone) | Broad legacy country coverage, higher friction |
| Creator payouts | **Payoneer** | Works in Pakistan: platform pays out → creators withdraw to local banks, **JazzCash** (free withdrawals, 2 free ATM withdrawals/month) or via HBL rails. Wise works where available |
| Avoid | Stripe direct, PayPal direct | Not available to Pakistan-based entities. Lemon Squeezy is winding down (absorbed into Stripe Managed Payments) |

### 2.1 What is implemented

- Provider registry in `platform/server/index.mjs`: `paddle` and `stripe` adapters, activated purely by env keys — no code changes needed.
- **Webhook security:** an order can only become `paid` through `/api/payments/webhook/:provider` with a **verified signature** (Paddle `ts;h1` HMAC or Stripe `v1` scheme). Unsigned/forged webhook calls are rejected (tested → 503 while unconfigured, 400 with bad signature).
- Honest checkout: without keys, orders are recorded as `awaiting_payment`, nothing is charged, downloads stay locked (402) — no simulated success anywhere.
- Admin dashboard shows the real ledger ($0 GMV until a real payment clears).

### 2.2 To go live with Paddle

```bash
# platform/.env
PADDLE_API_KEY=pdl_live_...          # or sandbox key from the Paddle dashboard
PADDLE_WEBHOOK_SECRET=pdl_ntf_...    # Paddle → Notifications → Webhook secret
# Paddle dashboard: point webhook to  https://<your-domain>/api/payments/webhook/paddle
```

Restart the API — `/api/platform` will report `provider: "paddle"`.

### 2.3 Creator payouts go-live

1. Platform registers at Payoneer (as the payer) → request payouts via Payoneer's Partner API using `PAYONEER_PARTNER_ID` / `PAYONEER_USERNAME` / `PAYONEER_API_PASSWORD` in `.env`.
2. Creators store their Payoneer email as payout preference (already a field in onboarding).
3. Payout requests already exist as real records in the dashboard (`requested` → platform marks `paid` after transfer).

---

## 3. Environment variables reference (`platform/.env`)

| Variable | Purpose |
|---|---|
| `VITE_FIREBASE_API_KEY / AUTH_DOMAIN / PROJECT_ID / DATABASE_URL / STORAGE_BUCKET / MESSAGING_SENDER_ID / APP_ID / MEASUREMENT_ID` | Firebase client (public identifiers) |
| `FIREBASE_PROJECT_ID` | Server ID-token verification |
| `PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET` | Activate Paddle payments |
| `PAYONEER_*` | Creator payouts |

## 4. Demo logins (local seed)

- Admin: `admin@aeramarket.app` / `admin123` (rotate before production)
- Creator: `studio@aeramarket.app` / `creator123`
- These legacy accounts sign in via the API fallback; all NEW accounts go through Firebase.
