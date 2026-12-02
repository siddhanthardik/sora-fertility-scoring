# SORA Fertility — Phase 2 Implementation Report

**Branch:** `restructure/sora-consumer-platform`  
**Date:** 2026-12-03  
**Market & Currency:** India (`INR`, integer paise) via `Razorpay`  

---

## 1. Architecture Implemented

Phase 2 implements an isolated, server-authoritative digital product commerce system for one-time purchases in India (`INR` / Razorpay) while preparing the data model for Phase 3 consumer accounts and Phase 4 memberships:
- **Catalog:** Published-only consumer product catalog (`consumer_products`) across 5 categories (`Fertility Education`, `IVF Preparation`, `PCOS Education`, `Fertility Planning`, `Pregnancy Preparation`). Development sample records (`DEV_SAMPLE_PRODUCTS`) are clearly labelled `"Development Sample"` and restricted to non-production or explicit `SORA_ENABLE_DEV_SAMPLE_CATALOG=true`.
- **Checkout & Verification:** Client sends only `{ productSlug, customerEmail, customerName }`; backend resolves authoritative `price_paise` and `currency`, creates a `pending` order + immutable `consumer_order_items` snapshot, creates a Razorpay order, verifies checkout HMAC-SHA256 signatures with `crypto.timingSafeEqual`, validates payment order/amount/currency via Razorpay API, records `consumer_payments`, grants `consumer_entitlements`, and issues a 30-day SHA-256 hashed guest access token (`consumer_access_tokens`).
- **Webhooks:** `POST /api/billing/razorpay/webhook` verifies raw-body HMAC signatures using `crypto.timingSafeEqual` (failing closed if `RAZORPAY_WEBHOOK_SECRET` is missing/placeholder) and processes `payment.captured`, `payment.failed`, and `refund.created` / `payment.refunded` idempotently via `consumer_webhook_events`, while preserving legacy clinic and widget handlers.
- **Digital Fulfillment:** Paid content and short-lived (300s) Supabase Storage signed URLs are served only via `GET /api/commerce/fulfillment/[orderRef]` after verifying an active entitlement and unexpired, unrevoked SHA-256 token hash.
- **Membership Readiness:** `consumer_entitlements` includes `access_type` (`one_time`, `membership`, `free`), `plan_code`, `billing_interval`, `starts_at`, `expires_at`, and `revoked_at`. No subscription billing or recurring charges are enabled.

---

## 2. Files Created & Modified

### Created
- `landing/PHASE2_ARCHITECTURE.md`
- `landing/PHASE2_IMPLEMENTATION_REPORT.md`
- `landing/PHASE2_TEST_REPORT.md`
- `landing/PHASE2_DEPLOYMENT_CHECKLIST.md`
- `landing/supabase/phase2_consumer_commerce.sql`
- `landing/src/lib/commerce/format.js`
- `landing/src/lib/commerce/security.js`
- `landing/src/lib/commerce/catalog.js`
- `landing/src/lib/commerce/email.js`
- `landing/src/lib/commerce/store.js`
- `landing/src/lib/commerce/service.js`
- `landing/src/app/api/commerce/products/route.js`
- `landing/src/app/api/commerce/checkout/route.js`
- `landing/src/app/api/commerce/verify/route.js`
- `landing/src/app/api/commerce/orders/[orderRef]/route.js`
- `landing/src/app/api/commerce/fulfillment/[orderRef]/route.js`
- `landing/src/app/products/page.js`
- `landing/src/app/products/ClientProducts.js`
- `landing/src/app/products/[slug]/page.js`
- `landing/src/app/products/products.module.css`
- `landing/src/app/checkout/page.js`
- `landing/src/app/checkout/ClientCheckout.js`
- `landing/src/app/checkout/checkout.module.css`
- `landing/src/app/order/success/page.js`
- `landing/src/app/order/failed/page.js`
- `landing/tests/commerce.test.mjs`

### Modified
- `landing/src/app/api/billing/razorpay/webhook/route.js` — Hardened with fail-closed secret check, `crypto.timingSafeEqual`, and idempotent consumer commerce webhook routing.
- `landing/src/app/components/Navbar.js` — Linked `"Digital Guides"` to `/products`.
- `landing/src/app/sitemap.js` — Added `/products`.
- `landing/src/app/robots.js` — Disallowed `/order/` alongside `/checkout`.

---

## 3. Incomplete / Future-Phase Features (By Design)

- Consumer authentication and email-claim purchase linking (Phase 3).
- Recurring Razorpay subscription billing and membership activation (Phase 4).
- Live production product catalog seeding (requires applying `phase2_consumer_commerce.sql` and inserting approved products).
