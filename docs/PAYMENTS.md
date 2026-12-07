# Aera Market — Worldwide Payments Architecture

## Problem

Aera Market is operated from **Pakistan**. Stripe does not onboard Pakistan-based
entities and PayPal has no Pakistan service — so the classic "Stripe checkout +
Stripe Connect payouts" stack is unavailable, both for collecting payments and
for paying creators.

## Decision

| Layer | Provider | Status |
|---|---|---|
| Checkout (cards, PayPal, Apple Pay — worldwide) | **Paddle — Merchant of Record** | Implemented (adapter + signature-verified webhook). Activates when `PADDLE_API_KEY` + `PADDLE_WEBHOOK_SECRET` are set |
| Fallback checkout | 2Checkout (Verifone) | Documented alternative |
| Creator payouts | **Payoneer** (local banks, JazzCash, HBL rails in Pakistan) | Payout records + preferences implemented; Partner API call activates with `PAYONEER_*` keys |
| Not usable | Stripe direct, PayPal direct, Lemon Squeezy | Country availability / service wind-down |

## Honest-payment guarantees (enforced in code)

1. Checkout never simulates success. An order is created as `awaiting_payment`.
2. The **only** code path that marks an order `paid` is the webhook endpoint
   `POST /api/payments/webhook/:provider`, which verifies the provider's HMAC
   signature (Paddle `ts;h1` scheme, Stripe `t=...,v1=...` scheme) against the
   secret in `.env`. Forged or unsigned calls are rejected.
3. Downloads (HTTP 402 until paid) unlock only after that webhook.
4. Revenue, GMV, and payout balances shown to creators and admins are computed
   from the real ledger — zero until a real payment clears.

## Fees & math to plan for

- Paddle: ~5% + $0.50 per transaction, as merchant of record it also handles
  global sales tax/VAT filings.
- Plan creator commission on top of that when defining marketplace take-rate.
- Payoneer receiving: ~0–2% depending on rails; JazzCash withdrawals free for
  two ATM withdrawals/month.

## Go-live checklist

1. Create a Paddle account (Pakistan-based seller), verify the business.
2. Put `PADDLE_API_KEY` and `PADDLE_WEBHOOK_SECRET` in `platform/.env`.
3. In Paddle → Notifications, point the webhook to
   `https://<your-domain>/api/payments/webhook/paddle`.
4. Place a real $1 sandbox→live test transaction; confirm the order flips to
   `paid` only via the webhook and downloads unlock.
5. Register the platform at Payoneer as a payer; add `PAYONEER_*` keys.
6. Have creators store their payout email in onboarding (already supported).
