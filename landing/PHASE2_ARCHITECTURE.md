# SORA Fertility — Phase 2 Digital Commerce Architecture

**Branch:** `restructure/sora-consumer-platform`  
**Date:** 2026-12-03  
**Initial Market & Currency:** India (`INR`, integer paise) via `Razorpay`  

---

## 1. Current Architecture & Reusable Components

- **Application:** Next.js `16.2.6` (App Router, Turbopack), React `19.2.4` in `landing/`.
- **Database & Storage:** Supabase (`@supabase/supabase-js`) with server-side `supabaseAdmin` (`landing/src/app/lib/supabaseClient.js`).
- **Email:** `nodemailer` configured with `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM` (used in `api/contact`, `api/leads`, `api/clinics/forgot-password`).
- **UI & Privacy Components:** `Navbar.js`, `Footer.js`, `MarketingScripts.js`, and `tracking-routes.js` (which already exclude `/checkout`, `/order/*`, `/my-journey/*`, `/my-account/*`, `/clinic/*`, and `/superadmin/*` from GTM, Meta Pixel, and AdSense).

---

## 2. Current Payment Integration & Security Findings

| Endpoint | Current Role | Assessment |
|---|---|---|
| `POST /api/billing/razorpay/create-order` | Clinic CRM plan upgrades | Uses `sora_clinic_session` cookie and `sora_packages` server pricing. **Preserved untouched.** |
| `POST /api/billing/razorpay/consumer-order` | Legacy widget report payment | **Security Risk:** Accepts client-supplied `amount` and `clinicId` with placeholder key fallbacks. **Not reused for digital product commerce.** |
| `POST /api/billing/razorpay/webhook` | Razorpay webhook handler | Currently uses `!==` string comparison and a placeholder fallback secret. Will be hardened with fail-closed secret check, `crypto.timingSafeEqual`, and idempotent routing for `consumer_digital_product` events while preserving existing clinic/widget handlers. |

---

## 3. Proposed Consumer Commerce Architecture

### Isolated Domain Boundaries
- Consumer commerce is **completely isolated** from `clinic_registry`, `assessments`, `leads`, and `sora_packages`.
- No consumer order ever requires or references a `clinic_id`.
- No health assessment responses, cycle logs, or clinical answers are ever sent to Razorpay, analytics, or commerce tables.

### End-to-End Secure Checkout Flow (India / INR)
1. Customer browses published products at `/products` and `/products/[slug]`.
2. Customer clicks **Purchase** -> navigates to `/checkout?product=<slug>`.
3. Customer enters email (and optional name) and submits checkout.
4. `POST /api/commerce/checkout` validates email, loads the **published** product from `consumer_products` (rejects drafts/missing/unavailable), calculates authoritative `price_paise` and `currency` (`INR`), creates a `pending` row in `consumer_orders` + immutable `consumer_order_items` snapshot, creates a Razorpay order via the server SDK, and returns only safe checkout parameters (`orderRef`, `razorpayOrderId`, `amountPaise`, `currency`, `publicKeyId`, `productTitle`).
5. Frontend opens Razorpay Checkout modal.
6. On payment completion, frontend calls `POST /api/commerce/verify` with `{ orderRef, razorpay_order_id, razorpay_payment_id, razorpay_signature }`.
7. Backend verifies HMAC-SHA256 signature using `crypto.timingSafeEqual`, fetches the payment from Razorpay API (or verifies order/amount/currency match against `consumer_orders`), prevents replay, records `consumer_payments`, marks order `paid`, creates `consumer_entitlements`, generates a SHA-256 hashed guest access token in `consumer_access_tokens`, and emails the confirmation + access link via `nodemailer`.
8. `POST /api/billing/razorpay/webhook` independently handles `payment.captured`, `payment.failed`, `refund.created` / `payment.refunded` idempotently using `consumer_webhook_events` (`provider_event_id` unique).
9. `/order/success?order=<orderRef>&token=<rawToken>` and `/order/failed` query `GET /api/commerce/orders/[orderRef]` with token verification—never granting access from URL params alone.

---

## 4. Proposed Database Schema (`landing/supabase/phase2_consumer_commerce.sql`)

1. **`consumer_products`**: `id (UUID PK)`, `slug (TEXT UNIQUE)`, `title`, `short_description`, `description`, `category`, `product_type` (`digital_guide` | `programme` | `toolkit`), `price_paise (INTEGER >= 0)`, `currency (TEXT DEFAULT 'INR')`, `status` (`draft` | `published` | `archived`), `cover_image_url`, `what_you_receive (JSONB)`, `intended_audience`, `storage_bucket`, `storage_object_path`, `metadata (JSONB)`, `created_at`, `updated_at`.
2. **`consumer_orders`**: `id (UUID PK)`, `order_ref (TEXT UNIQUE)`, `user_id (UUID NULLABLE)` *(ready for Phase 3 Supabase Auth)*, `customer_email (TEXT NOT NULL)`, `customer_name`, `status` (`pending` | `paid` | `failed` | `cancelled` | `refunded`), `currency (TEXT DEFAULT 'INR')`, `subtotal_paise (INTEGER)`, `total_paise (INTEGER)`, `razorpay_order_id (TEXT UNIQUE)`, `provider (TEXT DEFAULT 'razorpay')`, `created_at`, `updated_at`.
3. **`consumer_order_items`**: `id (UUID PK)`, `order_id (UUID FK -> consumer_orders)`, `product_id (UUID FK -> consumer_products)`, `product_slug`, `product_title`, `unit_price_paise (INTEGER)`, `quantity (INTEGER DEFAULT 1)`, `currency (TEXT)`, `created_at`.
4. **`consumer_payments`**: `id (UUID PK)`, `order_id (UUID FK -> consumer_orders)`, `provider (TEXT DEFAULT 'razorpay')`, `razorpay_order_id`, `razorpay_payment_id (TEXT UNIQUE)`, `amount_paise (INTEGER)`, `currency (TEXT)`, `status` (`created` | `authorized` | `captured` | `failed` | `refunded`), `verified_via` (`signature` | `webhook`), `raw_summary (JSONB)`, `created_at`, `updated_at`.
5. **`consumer_entitlements`**: `id (UUID PK)`, `user_id (UUID NULLABLE)`, `customer_email (TEXT NOT NULL)`, `order_id (UUID FK -> consumer_orders)`, `product_id (UUID FK -> consumer_products)`, `access_type` (`one_time` | `membership` | `free`), `plan_code (TEXT NULLABLE)`, `billing_interval (TEXT NULLABLE)`, `status` (`active` | `revoked` | `expired`), `starts_at (TIMESTAMPTZ)`, `expires_at (TIMESTAMPTZ NULLABLE)`, `revoked_at (TIMESTAMPTZ NULLABLE)`, `created_at`, `updated_at`.
   - Unique index on `(order_id, product_id)` prevents duplicate entitlements per order.
6. **`consumer_access_tokens`**: `id (UUID PK)`, `order_id (UUID FK -> consumer_orders)`, `customer_email (TEXT NOT NULL)`, `token_hash (TEXT UNIQUE NOT NULL)`, `expires_at (TIMESTAMPTZ NOT NULL)`, `last_accessed_at`, `revoked_at`, `created_at`.
7. **`consumer_webhook_events`**: `id (UUID PK)`, `provider (TEXT DEFAULT 'razorpay')`, `provider_event_id (TEXT UNIQUE NOT NULL)`, `event_type (TEXT NOT NULL)`, `razorpay_order_id`, `razorpay_payment_id`, `processing_status` (`processed` | `ignored` | `failed`), `processed_at (TIMESTAMPTZ DEFAULT NOW())`.

### Row Level Security (RLS)
- RLS is enabled on all 7 tables.
- Public (`anon`) can `SELECT` only `consumer_products WHERE status = 'published'`.
- All order, payment, entitlement, access-token, and webhook writes/reads happen exclusively through server-side API routes using `supabaseAdmin` (service role) with strict token-hash / order-ref verification.
- Future Phase 3 policies (`auth.uid() = user_id` and email-claim verification) are prepared via nullable `user_id` columns on `consumer_orders` and `consumer_entitlements`.

---

## 5. Guest Checkout & Digital Content Delivery

- Because Phase 3 consumer authentication is not yet implemented, purchases generate a cryptographically random 32-byte access token (`crypto.randomBytes(32).toString("hex")`).
- Only the **SHA-256 hash** (`token_hash`) is stored in `consumer_access_tokens` with a 30-day expiry (`expires_at`).
- The raw token is returned once in the verified `/api/commerce/verify` response (and emailed via `nodemailer` if SMTP is configured) for the `/order/success` link and `GET /api/commerce/fulfillment/[orderRef]?token=...` download/content endpoint.
- Paid digital files are served exclusively through `GET /api/commerce/fulfillment/[orderRef]` after verifying active entitlement + valid unexpired token hash—never via permanent public URLs.

---

## 6. External Integration & Deployment Dependencies

- **Database Migration:** Apply `landing/supabase/phase2_consumer_commerce.sql` to Supabase before production launch.
- **Razorpay:** `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID` (must be live keys in production; webhook URL configured to `/api/billing/razorpay/webhook`).
- **Email Delivery:** `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` for order confirmation emails.
- **Private Storage Bucket:** `consumer-products` private bucket in Supabase Storage for downloadable PDF guides.
