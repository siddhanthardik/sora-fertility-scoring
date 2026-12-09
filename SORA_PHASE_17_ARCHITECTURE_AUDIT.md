# SORA — Phase 17 Payment Architecture Audit

**Date:** 2026-12-07  
**Target Environment:** `sora-staging` (`ivkxtuoaxbcerrckbwwt.supabase.co`)  
**SDK:** `razorpay` `^2.9.6`

---

## 1. Existing Implementation Status

| Component | Current State | Phase 17 Action |
| --- | --- | --- |
| **Environment Config** | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID` exist in `.env.local`, but Razorpay API returned `401 Authentication failed` in Phase 14 (non-live placeholder keys) | Add strict server config validator (`validateRazorpayConfig`), block `rzp_live_` in non-production, return `503` on gateway auth failure, and document local Test Mode setup |
| **One-Time Checkout (`POST /api/commerce/checkout`)** | Server retrieves published product price, creates pending `consumer_orders` + `consumer_order_items`, calls `razorpay.orders.create`, reuses pending orders within 10 min | Keep & harden error handling (`503` on Razorpay auth error) |
| **Payment Verification (`POST /api/commerce/verify`)** | Verifies HMAC-SHA256 (`order_id\|payment_id`), fetches payment from Razorpay, checks amount/currency, grants entitlement | Tighten to **`status === "captured"` ONLY** (`authorized` must NOT grant access) |
| **Webhook (`POST /api/billing/razorpay/webhook`)** | Verifies raw body `x-razorpay-signature` with `RAZORPAY_WEBHOOK_SECRET`, deduplicates via `consumer_webhook_events`, handles `payment.captured`, `payment.failed`, `refund.created`, `payment.refunded` | Add `order.paid`, out-of-order protection, and **Razorpay Subscription** lifecycle events (`subscription.activated`, `subscription.charged`, `subscription.pending`, `subscription.halted`, `subscription.cancelled`, `subscription.completed`) |
| **Reconciliation** | Missing | Add `reconcileConsumerOrder` + `POST /api/commerce/reconcile` + `POST /api/superadmin/commerce/orders/[id]/reconcile` |
| **Membership Subscriptions** | `membership_plans`, `user_memberships`, `membership_events`, `consumer_entitlements` exist; manual Superadmin grants work; Razorpay Subscriptions not yet wired | Store `razorpay_plan_id_monthly` / `razorpay_plan_id_annual` in `membership_plans.access_rules` (`JSONB`); add `POST /api/membership/subscribe` & `POST /api/membership/verify` + webhook lifecycle |
| **Superadmin Payment View (`/superadmin/orders`)** | Lists orders, Razorpay Payment ID, amount, status, and detail drawer | Add Internal Order ID, Razorpay Order ID, refund status, and **Reconcile** button |

---

## 2. Database Schema & Migration Assessment

**NO SQL MIGRATION REQUIRED.**
- Existing tables reused: `consumer_products`, `consumer_orders`, `consumer_order_items`, `consumer_payments`, `consumer_entitlements`, `consumer_access_tokens`, `consumer_webhook_events`, `membership_plans`, `user_memberships`, `membership_events`.
- `membership_plans.access_rules` (`JSONB`) stores `razorpay_plan_id_monthly` and `razorpay_plan_id_annual`.
- `user_memberships.source` already permits `'future_webhook'` and `membership_events.details` (`JSONB`) stores `razorpay_subscription_id` and `razorpay_payment_id` cleanly.
