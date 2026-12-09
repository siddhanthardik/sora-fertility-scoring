# SORA — Phase 11: Complete Superadmin, Membership, Leads & Digital Commerce Audit

**Workspace:** `D:\SORA\landing` | **Branch:** `restructure/sora-consumer-platform`  
**Staging Target:** `sora-staging` (`ivkxtuoaxbcerrckbwwt.supabase.co`) | **Mode:** Audit-Only (Zero Modifications)  
**Date:** 2026-12-06

---

## Part 1 — Existing Superadmin Inventory (`/superadmin` & `/superadmin/memberships`)

| # | Navigation Item | Route / Component | API Endpoint(s) | DB Table(s) & Staging Rows | Auth Enforced? | Real DB vs Hardcoded | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Registered Clinics | `src/app/superadmin/page.js` | `GET/POST /api/superadmin/clinics`, `POST /api/superadmin/clinics/update` | `clinic_registry` (`5` rows) | **Yes** (`requireSuperadmin` + `requireSameOrigin` on POST) | Real DB (fallback `data/clinics.json` if Supabase missing) | **PARTIALLY IMPLEMENTED** (works; lacks delete/usage reset UI) |
| 2 | Leads Management | `src/app/components/SuperadminLeads.js` | `GET /api/superadmin/leads` | `leads` (`1` row) | **NO** (comment: `"In a real app, you'd check superadmin authentication here"`) | Real DB | **PARTIALLY IMPLEMENTED** (CRITICAL: unauthenticated GET; read-only, no assignment/transfer/status edit) |
| 3 | Add New Clinic | `src/app/superadmin/page.js` | `POST /api/superadmin/clinics` | `clinic_registry` | **Yes** | Real DB | **COMPLETE** |
| 4 | Package Manager | `src/app/superadmin/page.js` | `GET /api/superadmin/packages`, `PATCH /api/superadmin/packages/[id]` | `sora_packages` (`3` rows) | **Yes** (`requireSuperadmin`; note `PATCH` returns `400` on auth error) | Real DB | **COMPLETE** (for clinic B2B tiers) |
| 5 | SEO Management | `src/app/superadmin/page.js` | `GET/POST /api/superadmin/seo` | `seo_settings` (`0` rows) | **BROKEN** (`cookieHeader.includes("sora_superadmin=authenticated")` never matches HMAC token & is trivially spoofable) | Real DB | **PARTIALLY IMPLEMENTED** (auth check broken) |
| 6 | Blog Management | `src/app/superadmin/page.js` | `GET/POST /api/superadmin/blogs`, `POST /api/superadmin/upload` | `blog_posts` (`3` rows), `blog_images` bucket | **Yes** (`requireSuperadmin`) | Real DB + Storage | **COMPLETE** |
| 7 | Growth Intelligence | `src/app/superadmin/page.js` | `GET /api/superadmin/analytics` | `sora_events` (`1,575` rows) | **NO** (zero auth check) | Mixed: `sora_events` real, `crmLeads: 0` hardcoded mock | **PARTIALLY IMPLEMENTED** (CRITICAL: unauthenticated; mocked `crmLeads`) |
| 8 | Subscribers | `src/app/superadmin/page.js` | `GET /api/superadmin/subscribers` | `subscribers` (`0` rows) | **BROKEN** (checks `Bearer === process.env.SUPERADMIN_PASSWORD`, which is `undefined`; client clears `password` on login) | Real DB (unreachable via UI) | **PARTIALLY IMPLEMENTED** (always returns `401`) |
| 9 | Platform Settings | `src/app/superadmin/page.js` | `GET/POST /api/superadmin/plan-limits`, `POST /api/superadmin/settings` | `sora_settings` (`1` row) + `.env.local` file write | **Yes** (`requireSuperadmin`) | `widgetHostUrl` real DB; password update writes `.env.local` on disk (fails in read-only prod) | **PARTIALLY IMPLEMENTED** |
| 10 | Consumer Memberships | `src/app/superadmin/memberships/page.js` (linked in sidebar footer) | `GET/POST/PATCH /api/superadmin/memberships/plans`, `.../grants` | `membership_plans` (`2`), `user_memberships` (`1`), `membership_events` (`1`) | **Yes** (`authorizeMembershipAdmin`) | Real DB | **PARTIALLY IMPLEMENTED** (separate page; missing pricing/duration/filters/revenue) |

---

## Part 2 — Digital Product Management

Existing Commerce Backend: `src/lib/commerce/catalog.js`, `service.js`, `store.js`, `security.js`, `format.js`, `email.js`, `consumer_products` (`0` rows on staging), `consumer-products` bucket.

- **Product Catalogue in Superadmin:** **NOT IMPLEMENTED.** There are **zero** Superadmin UI tabs or `/api/superadmin/products*` endpoints to create, edit, price (INR/discounts/bundles), upload cover images, save drafts, publish/unpublish, or archive `consumer_products`.
- **Digital Content Upload in Superadmin:** **NOT IMPLEMENTED.** No admin endpoint uploads PDF/ZIP files to `consumer-products` private bucket, versions files, or configures previews/delivery instructions.
- **Product Sales Analytics in Superadmin:** **NOT IMPLEMENTED.** No Superadmin view queries `consumer_orders`, `consumer_order_items`, or `consumer_payments` for product sales, revenue, or conversion rates.

---

## Part 3 — Digital Product Purchase & Delivery

- **Storefront & Checkout (`src/app/products/**`, `src/app/checkout/**`, `src/app/order/**`, `src/app/api/commerce/**`):**
  - `GET /api/commerce/products` (`catalog.js`): Reads `status = 'published'` from `consumer_products` (excludes `storage_bucket`/`storage_object_path`). Returns `[]` cleanly when `0` products are published.
  - `POST /api/commerce/checkout` (`service.js`): Server-authoritative INR paise pricing, 10-minute duplicate pending order reuse, creates Razorpay order with `notes.type = "consumer_digital_product"`.
  - `POST /api/commerce/verify`: Verifies HMAC-SHA256 Razorpay signature, fetches payment from Razorpay API to verify order/amount/currency/capture status, records `consumer_payments`, marks order `paid`, grants `consumer_entitlements`, generates 30-day SHA-256-hashed `consumer_access_tokens`, sends confirmation email.
  - `POST /api/billing/razorpay/webhook`: Verifies `x-razorpay-signature`, enforces idempotency via `consumer_webhook_events`, handles `payment.captured`, `payment.failed`, `refund.created`, and `payment.refunded` (revokes entitlements).
  - `GET /api/commerce/fulfillment/[orderRef]` & `GET /api/commerce/orders/[orderRef]`: Validates hashed token + expiry + revocation + `order.status === "paid"` + active entitlement, and generates a 300-second Supabase signed URL from `consumer-products`. **Browser redirect to `/order/success` does NOT grant access without a valid token.**
- **Gaps:**
  1. `0` published products in staging `consumer_products` (and no Superadmin UI to create them).
  2. No customer "My Orders / Digital Library" UI inside `/my-journey` (guests rely on `/order/success?order=...&token=...` email link; `consumer_orders.user_id` is `NULL` on guest checkout).
  3. No Superadmin Order & Delivery Inspector UI/API.
  4. No download activity log table (only `consumer_access_tokens.last_accessed_at` is updated).

---

## Part 4 — Membership Management (Superadmin Only)

- **Existing:** `/superadmin/memberships` + `/api/superadmin/memberships/plans` + `/api/superadmin/memberships/grants` + `src/lib/membership/service.js`.
- **Working:** List/create/activate/deactivate `membership_plans`, look up consumers by email (`auth.admin.listUsers` first 50 users only!), manually grant membership (`user_memberships` + `consumer_entitlements`), revoke membership with audit log (`membership_events`).
- **Missing:**
  1. **Unified Navigation:** `/superadmin/memberships` is a separate page linked from sidebar footer rather than an integrated `Superadmin → Memberships` workspace with Plans, Customers, and Reporting tabs.
  2. **Plan Configuration:** `membership_plans` UI only edits `slug`, `name`, `tier_code`, `description`, `is_active` — no INR pricing, billing duration, renewal rules, or structured benefits/access rules editor.
  3. **Customer Membership Management:** `listUsers({ page: 1, perPage: 50 })` misses users beyond 50; no filter by `active`/`expired`/`cancelled`/`pending`; no payment/renewal history.
  4. **Membership Reporting:** No active/new/expired/cancelled counts, membership revenue, or renewal rate metrics.

---

## Part 5 — Two Distinct Lead Management Systems

### A. Consumer Assessment & Pregnancy-Test Activity
- **Tables & APIs:** `public.assessments` (`0` rows), `/api/assess` (fertility assessment), `/api/pcos-assessment` (stateless scoring only — **does not persist to DB!**), `sora_events` (`1,575` anonymous tool events).
- **Gap:** Superadmin has **no** Consumer Assessments / Test Activity section. `assessments` stores `patient_name`, `patient_email`, `patient_phone`, `payload`, `fertistat_score`, `risk_band` — mixing raw PHI with clinic `clinic_id` rather than separating aggregated consumer test analytics from clinic-consented enquiries.

### B. Clinic Leads
- **Tables & APIs:** `public.leads` (`1` synthetic row), `/api/leads`, `/api/book-appointment`, `/api/clinic/leads`, `/api/superadmin/leads`.
- **Working:** `clinic_id` isolation in `/api/clinic/leads` (`GET` & `PATCH` scoped via HMAC-signed `sora_clinic_session`); 10-minute duplicate check in `/api/leads`.
- **Gaps:**
  1. `GET /api/superadmin/leads` is **unauthenticated**.
  2. Superadmin `SuperadminLeads.js` is read-only — cannot assign/transfer leads to clinics, update status, log follow-ups, or view attribution.
  3. Status mismatch: `/clinic` supports `new`, `contacted`, `consultation_booked`, `archived`; missing `uncontacted`, `converted`, `not_interested`, and follow-up/audit history.

### C. Lead Attribution & Conversion
- **Gap:** `sora_events` tracks anonymous `session_id` tool views/starts/completions, while `leads` and `assessments` do not link `session_id` or `user_id` — cannot trace Tool → Assessment → Registration → Clinic Consult → Booking.

---

## Part 6 — Customer Management
- **NOT IMPLEMENTED.** No Superadmin Customers directory, profile viewer, consent/order/entitlement/membership unified view, support requests, or duplicate-account detector exists.

---

## Part 7 — Payment & Financial Management
- **NOT IMPLEMENTED in Superadmin.** `consumer_orders`, `consumer_payments`, and `consumer_webhook_events` exist in DB, and Razorpay signature/webhook logic works in `lib/commerce/service.js`, but Superadmin has **no** revenue, AOV, failed/pending payment, Razorpay ID, refund/revocation, or webhook-failure UI/API. `Growth Intelligence` reads only `sora_events` and mocks `crmLeads: 0`.

---

## Part 8 — Marketing & Content
- **Working:** Blog Management (`/api/superadmin/blogs`, `/api/superadmin/upload`, `blog_posts`, `blog_images`).
- **Broken Auth:** SEO Management (`/api/superadmin/seo`), Subscribers (`/api/superadmin/subscribers`).
- **Not Implemented:** Coupons, discounts, promotional campaigns, email template editor, and marketing-to-product attribution.

---

## Part 9 — Clinic Management
- **Working & Isolated:** `Registered Clinics`, `Add New Clinic`, `Package Manager` (`sora_packages`: `starter`/`growth`/`enterprise`), and Clinic Portal (`/clinic/*` protected by HMAC-signed `sora_clinic_session` in `src/lib/clinic-session.js` + `src/proxy.js`). Clinic plans are cleanly separated from consumer commerce and memberships.
- **Gaps:** `/clinic/billing` only initiates Razorpay order (`create-order`) — no invoice history or subscription cancellation UI; no Superadmin clinic deletion or manual usage reset button.

---

## Part 10 — Platform Security & Reliability Gaps (Prioritized)

| Severity | Finding | Location |
| --- | --- | --- |
| **P0** | **Unauthenticated Superadmin Leads API** exposes all patient leads (`name`, `email`, `phone`, `payload`) | `src/app/api/superadmin/leads/route.js` |
| **P0** | **Unauthenticated Superadmin Analytics API** | `src/app/api/superadmin/analytics/route.js` |
| **P0** | **Broken/Spoofable SEO Auth** (`cookieHeader.includes("sora_superadmin=authenticated")`) | `src/app/api/superadmin/seo/route.js` |
| **P0** | **Broken Subscribers Auth** (`process.env.SUPERADMIN_PASSWORD` undefined; client clears password) | `src/app/api/superadmin/subscribers/route.js` |
| **P1** | **Hardcoded Cron Secret Fallback** (`process.env.CRON_SECRET \|\| 'sora_cron_secret'`) | `src/app/api/cron/reset-usage/route.js` |
| **P1** | **Settings Password Update Writes `.env.local`** (fails on read-only production containers) | `src/app/api/superadmin/settings/route.js` |
| **P2** | **Email-Lookup Pagination Limit** (`listUsers({ perPage: 50 })`) misses users > 50 | `src/app/api/superadmin/memberships/grants/route.js` |

---

## Part 11 — Complete Database & Code Inventory Summary
- **Routes:** `54` App Router `page.js` routes (Consumer public/tools/commerce/auth/journey, Clinic B2B/auth/portal, Superadmin `/superadmin`, `/superadmin/login`, `/superadmin/memberships`).
- **API Endpoints:** `45` `route.js` endpoints across `analytics`, `assess`, `pcos-assessment`, `leads`, `book-appointment`, `contact`, `subscribe`, `packages`, `tools/*`, `billing/razorpay/*`, `commerce/*`, `membership/*`, `my-account/*`, `my-journey/*`, `clinics/*`, `clinic/*`, `superadmin/*`, `cron/*`.
- **Database (`25` tables + `5` buckets on `ivkxtuoaxbcerrckbwwt`):** `16` consumer/membership tables + `9` clinic/CMS/leads/analytics tables; buckets `consumer-products` (private), `consumer-health-docs` (private), `reports` (private), `logos` (public), `blog_images` (public).
- **Auth Middleware & Helpers:** `src/proxy.js` (`/my-journey/*` + `/clinic/*`), `src/lib/clinic-session.js` (HMAC-SHA256), `src/app/lib/superadminAuth.js` (HMAC-SHA256 + email/password), `src/lib/membership/admin-auth.js`, `src/lib/consumer-auth.js`.
- **Disconnected/Unused:** `assessments` table (`0` rows; `/clinic/leads` reads `leads`, `/api/pcos-assessment` writes nothing); `subscribers` UI unreachable; `seo_settings` UI auth broken.

---

## Part 12 — Feature Matrix, 13 Audit Conclusions & Roadmap

### Feature Matrix
| Feature | Planned | Implemented | Verified | Status | Evidence |
| --- | --- | --- | --- | --- | --- |
| Superadmin Auth & `/superadmin/login` | Yes | Yes | Yes | **COMPLETE** | `superadminAuth.js`, `api/superadmin/session/route.js`, `superadmin/login/page.js` |
| Registered Clinics & Add Clinic | Yes | Yes | Yes | **COMPLETE** | `superadmin/page.js`, `api/superadmin/clinics/*`, `clinic_registry` |
| Clinic Package Manager (`sora_packages`) | Yes | Yes | Yes | **COMPLETE** | `superadmin/page.js`, `api/superadmin/packages/*`, `sora_packages` |
| Blog Management & Image Upload | Yes | Yes | Yes | **COMPLETE** | `superadmin/page.js`, `api/superadmin/blogs`, `api/superadmin/upload`, `blog_posts`, `blog_images` |
| Clinic Portal & HMAC Session | Yes | Yes | Yes | **COMPLETE** | `lib/clinic-session.js`, `proxy.js`, `api/clinic/*` |
| Superadmin Leads Management | Yes | Partial | Partial | **PARTIALLY IMPLEMENTED** | `SuperadminLeads.js`, `api/superadmin/leads/route.js` (unauthenticated; read-only) |
| SEO & Subscribers Management | Yes | Partial | Yes | **PARTIALLY IMPLEMENTED** | `api/superadmin/seo` (broken cookie check), `api/superadmin/subscribers` (broken Bearer check) |
| Growth Intelligence | Yes | Partial | Yes | **PARTIALLY IMPLEMENTED** | `api/superadmin/analytics` (unauthenticated; `crmLeads: 0` mock) |
| Superadmin Memberships | Yes | Partial | Yes | **PARTIALLY IMPLEMENTED** | `superadmin/memberships/page.js`, `api/superadmin/memberships/*` (missing pricing/filters/revenue) |
| Digital Product Storefront & Fulfillment | Yes | Backend+UI | Unit tests | **PARTIALLY IMPLEMENTED** | `lib/commerce/*`, `api/commerce/*`, `products/*`, `checkout/*` (`0` staging products; no user library) |
| Superadmin Digital Product Manager | Yes | No | — | **NOT IMPLEMENTED** | No UI or `/api/superadmin/products*` |
| Consumer Assessments Analytics | Yes | No | — | **NOT IMPLEMENTED** | `assessments` (`0` rows), no Superadmin view |
| Superadmin Customer Management | Yes | No | — | **NOT IMPLEMENTED** | No UI or `/api/superadmin/customers*` |
| Superadmin Payments, Orders & Refunds | Yes | Webhook only | Unit tests | **API ONLY** | `lib/commerce/service.js` + `webhook/route.js` (no Superadmin UI) |
| Coupons, Discounts & Campaigns | Yes | No | — | **NOT IMPLEMENTED** | None |

### 13 Mandatory Audit Conclusions
1. **Working in Superadmin:** Auth (`/superadmin/login`, `/superadmin`, `/superadmin/memberships`), `Registered Clinics`, `Add New Clinic`, `Package Manager`, `Blog Management`, `Platform Settings` (`widgetHostUrl`), and basic `Memberships` plan toggle + manual grant/revoke.
2. **UI without working backend:** `Subscribers` (always `401` due to `SUPERADMIN_PASSWORD` mismatch) and `SEO Management` (always `401` due to `sora_superadmin=authenticated` check).
3. **Backend without admin interface:** Digital commerce (`consumer_products`, `consumer_orders`, `consumer_payments`, `consumer_entitlements`, `consumer_webhook_events`, `lib/commerce/*`), `consumer_profiles`, and `assessments`.
4. **Completely missing:** Superadmin Digital Product Manager, Order/Delivery Inspector, Revenue/Refund Console, Customer Directory, Consumer Assessment Analytics, Lead Assignment/Transfer workflow, Coupons/Discounts, and Customer "My Library" in `/my-journey`.
5. **Duplicated or disconnected:** `assessments` vs `leads` (`clinic/leads` reads `leads`, while `assess` writes `assessments`); `/superadmin/memberships` is detached from `/superadmin` sidebar tabs; `analytics` reads `sora_events` and ignores `consumer_orders`/`leads`.
6. **Can Superadmin create & publish a digital product today?** **No.**
7. **Can customers purchase & securely download it today?** **Backend + storefront/checkout code is ready** (verified by unit tests), **but blocked in staging** until at least 1 product is created/published in `consumer_products` and Razorpay live/test keys are used.
8. **Can Superadmin monitor all product sales today?** **No.**
9. **Can Superadmin manage memberships entirely within the panel?** **Partially** (manual grant/revoke and plan active toggle work at `/superadmin/memberships`, but plan pricing/duration/customer filtering/revenue reporting are missing).
10. **Are pregnancy-test & consumer assessment records separate from clinic leads?** **Partially** (`leads` vs `assessments` tables are separate, `/api/pcos-assessment` is stateless, and `/api/leads` requires explicit consent to notify clinics; however, `assessments` lacks a Superadmin aggregated-only analytics layer).
11. **Can Superadmin manage clinic leads & assignments?** **No** (read-only table with unauthenticated API; no assignment, transfer, or status editing).
12. **Can clinics only access their authorised leads?** **Yes** (`GET`/`PATCH /api/clinic/leads` enforce HMAC-signed `sora_clinic_session` and scope queries by `clinic_id`).
13. **Are payment, customer privacy & access controls production-ready?** **No** — P0 Superadmin API auth gaps (`leads`, `analytics`, `seo`, `subscribers`) and `cron/reset-usage` fallback secret must be fixed first.

### Prioritized Implementation Roadmap (Reusing Existing Modules)
- **P0 (Security & Access Control):** Add `requireSuperadmin()` to `/api/superadmin/leads`, `/api/superadmin/analytics`, `/api/superadmin/seo`, and `/api/superadmin/subscribers` (removing `SUPERADMIN_PASSWORD` / `sora_superadmin=authenticated`); remove hardcoded `'sora_cron_secret'` fallback in `/api/cron/reset-usage`.
- **P1 (Digital Product Manager, Orders, Downloads & Memberships):** Build `/api/superadmin/products*` + Superadmin Products tab reusing `consumer_products` & `consumer-products` bucket; add Superadmin Orders/Entitlements tab reusing `consumer_orders`/`consumer_payments`/`consumer_entitlements`; add Customer Library tab in `/my-journey`; integrate Memberships into Superadmin navigation with status filters, pagination fix, pricing/duration fields, and membership metrics.
- **P2 (Consumer Assessments, Clinic Leads & Customer Management):** Add aggregated Consumer Assessment Analytics (without exposing raw PHI); add Superadmin Clinic Lead assignment/transfer/status/audit controls on `leads`; add Superadmin Customer Directory aggregating `auth.users`, `consumer_profiles`, `consumer_orders`, and `user_memberships`.
- **P3 (Revenue Reporting, Growth Intelligence & Marketing):** Connect Growth Intelligence to real `consumer_orders`, `user_memberships`, `sora_packages`, and `leads` metrics; add coupon/discount support and automated post-purchase marketing emails.
