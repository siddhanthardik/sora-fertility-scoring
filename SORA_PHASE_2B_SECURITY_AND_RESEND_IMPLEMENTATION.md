# SORA — Phase 2B: Security Hardening & Resend Email Implementation Report

**Date:** 2026-12-07  
**Workspace:** `D:\SORA` (`D:\SORA\landing`)  
**Branch:** `restructure/sora-consumer-platform`  
**Scope:** Local development only (no production deploy, no DNS/Cloudflare changes, no production DB migrations, no credential rotation, no backup deletion, no git commit/push)

---

## 1. Existing Email Architecture

Before Phase 2B, email sending was split across two implementations:
- **2 routes** used inline `new Resend(process.env.RESEND_API_KEY)` calls without checking `{ data, error }` in the Resend v6 response: `src/app/api/subscribe/route.js` and `src/app/api/tools/egg-freezing/route.js`.
- **6 files** used `nodemailer` over SMTP (`SMTP_HOST`/`SMTP_USER`/`SMTP_PASS`), with `src/app/api/contact/route.js` and `src/app/api/demo-request/route.js` mocking success when SMTP was unconfigured and `demo-request` logging full payloads:
  - `src/lib/commerce/email.js`
  - `src/app/api/tools/due-date/route.js`
  - `src/app/api/contact/route.js`
  - `src/app/api/demo-request/route.js`
  - `src/app/api/clinics/forgot-password/route.js`
  - `src/app/api/leads/route.js`

---

## 2. Resend Integration Status & Central Service

Created **`D:\SORA\landing\src\lib\email\resend.js`** using the official `resend` Node.js SDK (`^6.12.4`):
- **Server-side only:** Uses `RESEND_API_KEY` and `RESEND_FROM_EMAIL` (never `NEXT_PUBLIC_`).
- **Config validation (`validateResendConfig`):** Rejects missing or placeholder API keys and invalid sender addresses.
- **Recipient validation (`isValidEmailAddress`):** Validates single or array recipients before calling Resend.
- **Safe error & delivery handling (`sendTransactionalEmail`):** Checks `{ data, error }` returned by Resend v6 and never reports `sent: true` unless `data.id` is returned. Logs only `[email:<context>]` and `messageId` (never API keys, message bodies, or fertility data).
- **Idempotency support:** Forwards `idempotencyKey` in Resend `requestOptions` on commerce order confirmations (`commerce-order-<orderRef>`) and newsletter subscriptions (`subscribe-<email>`).
- **Nodemailer status:** No `src/` file imports `nodemailer` anymore. Keeping `nodemailer` (`^10.6.4`, 0 vulnerabilities) in `package.json` for now per instructions; recommend removing `nodemailer` from `package.json` in a dedicated cleanup step once Resend delivery is verified in staging.

---

## 3. Email Routes Inspected & Modified

| Route / Helper | Change |
| :--- | :--- |
| `src/lib/email/resend.js` | **Created** central Resend service (`validateResendConfig`, `isValidEmailAddress`, `sendTransactionalEmail`). |
| `src/lib/commerce/email.js` | Migrated order confirmation email from `nodemailer` to `sendTransactionalEmail` with `idempotencyKey`. |
| `src/app/api/subscribe/route.js` | Migrated welcome email to `sendTransactionalEmail` with `idempotencyKey`; returns `emailSent: delivery.sent`. |
| `src/app/api/tools/egg-freezing/route.js` | Migrated PDF email delivery to `sendTransactionalEmail`; returns `503`/`502`/`400` if delivery fails. |
| `src/app/api/tools/due-date/route.js` | Migrated PDF email delivery from `nodemailer` to `sendTransactionalEmail`; returns `503`/`502`/`400` if delivery fails. |
| `src/app/api/contact/route.js` | Migrated from `nodemailer` to `sendTransactionalEmail`; removed mocked success when unconfigured. |
| `src/app/api/demo-request/route.js` | Migrated from `nodemailer` to `sendTransactionalEmail`; removed mocked success and payload `console.log`. |
| `src/app/api/clinics/forgot-password/route.js` | Migrated password reset email from `nodemailer` to `sendTransactionalEmail`; hardened reset link origin resolution. |
| `src/app/api/leads/route.js` | Migrated patient readiness report and clinic lead notification emails from `nodemailer` to `sendTransactionalEmail`. |

*(Note: Consumer account confirmation/reset emails in `/api/my-account/*` are handled by Supabase Auth, not Nodemailer/Resend.)*

---

## 4. Required Environment Variables (Names Only)

- **Required for Resend:** `RESEND_API_KEY`, `RESEND_FROM_EMAIL` (optional override; defaults to `SORA Fertility <hello@sorafertility.com>`).
- **Optional recipient override:** `SORA_CONTACT_RECIPIENT` (for `/api/contact` and `/api/demo-request`).
- **Environment separation:**
  - **Local / Staging:** Add a restricted/staging-scoped `RESEND_API_KEY` in `.env.local` / `.env.staging.local` privately (never commit or paste into chat).
  - **Production:** Configure production `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, and `CRON_SECRET` in the hosting provider's production secret store only.

---

## 5. Sender Identity Verification

- Resend dashboard domain `sorafertility.com` is confirmed **Verified**, which supports `SORA Fertility <hello@sorafertility.com>` (`DEFAULT_RESEND_FROM`).
- Live Resend API delivery was not executed in Phase 2B because `RESEND_API_KEY` is not yet set in `.env.local` and no real patient emails may be sent.

---

## 6. Cron Endpoint Audit

- **Existing cron endpoint:** `src/app/api/cron/reset-usage/route.js` (resets `clinic_registry.usage.monthlyAssessments` at the start of a new month; dynamic reset also occurs during assessment recording).
- **Auth behaviour:** Uses `verifyCronAuthorization(authHeader, process.env.CRON_SECRET)` from `src/lib/cron-auth.js`. Fails closed (`503`) when `CRON_SECRET` is missing, rejects missing/wrong tokens (`401`), and accepts exact `Bearer <CRON_SECRET>` (`200`).
- **Launch necessity:** Optional at launch because monthly assessment counters also roll over dynamically; if scheduled later, `CRON_SECRET` must be provisioned in production. No production cron job was created.

---

## 7. Clinic Route Access-Control Results

- **Page-level protection (`src/proxy.js`):** Protects `/clinic/:path*` (excluding `/clinic/login`, `/clinic/register`, `/clinic/forgot-password`, `/clinic/reset-password`) by verifying HMAC-signed `CLINIC_SESSION_COOKIE` via `verifyClinicSessionToken` and redirecting unauthenticated requests to `/clinic/login`. Also protects `/my-journey/:path*`.
- **API-level protection & tenant isolation:**
  - `src/app/api/clinic/leads/route.js` (`GET`, `PATCH`), `src/app/api/clinic/settings/route.js` (`GET`, `PATCH`), and `src/app/api/clinic/widget/route.js` (`GET`, `PATCH`) all independently verify `getVerifiedClinicId(cookieStore)`, return `401` when unauthenticated, and filter every Supabase query/update by `.eq("clinic_id", clinicId)` / `.match({ id: assessmentId, clinic_id: clinicId })`.

---

## 8. Security Headers & 9. CSP Compatibility

Implemented `buildSecurityHeaders` and `async headers()` in `D:\SORA\landing\next.config.mjs`:
- **Enforced on all routes:**
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- **Framing:** `X-Frame-Options: SAMEORIGIN` and `frame-ancestors 'self'` on all non-`/widget` routes; `/widget` omits `X-Frame-Options` so clinic embeds continue working.
- **CSP (`Content-Security-Policy-Report-Only`):** Deployed in **report-only mode** first so Supabase (`https://*.supabase.co`), Razorpay (`checkout.razorpay.com`, `api.razorpay.com`, `lumberjack.razorpay.com`), Google Fonts, GTM, Meta Pixel, and Next.js inline hydration/JSON-LD scripts are not broken while violations can be observed.
- **HSTS (`Strict-Transport-Security`):** Configured to emit `max-age=31536000; includeSubDomains` **only** when `VERCEL_ENV === "production"`, avoiding premature HSTS caching on localhost or before DNS/HTTPS 301 alignment.

---

## 10. Private Route Indexing Changes

- `src/app/clinic/layout.js`: Extracted client UI into `src/app/clinic/ClinicShell.js` (`"use client"`) and converted `layout.js` to a server layout exporting `robots: { index: false, follow: false }`.
- `src/app/superadmin/layout.js`: **Created** with `robots: { index: false, follow: false }`.
- `src/app/order/layout.js`: **Created** with `robots: { index: false, follow: false }`.
- `src/app/my-account/layout.js`, `src/app/my-journey/layout.js`, and `src/app/checkout/page.js`: Verified existing `robots: { index: false, follow: false }`.
- Public consumer pages and public clinic marketing pages (`/ivf-clinics`) remain indexable.

---

## 11. Environment Backup Investigation (`.env.local.bak-20261206-160451`)

- **Metadata:** Size `1,378` bytes, last modified `2026-06-25`, copied/backed up `2026-12-06 16:04:51`.
- **Git exposure check:** `git log --all --full-history --stat -- "**/.env*" "landing/.env*"` confirmed **only** `.env.example` and `.env.staging.local.example` were ever committed; `.env.local` and `.env.local.bak-20261206-160451` are ignored by `.gitignore` and have **never** been committed to Git.
- **Contents comparison (names & presence only, zero values exposed):**
  - Differs from current `.env.local` on almost all secret keys (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `RAZORPAY_*`, `SORA_SUPERADMIN_*`, `SORA_ALLOWED_WIDGET_ORIGINS`, `SMTP_*`, `NEXT_PUBLIC_GTM_ID`, `NEXT_PUBLIC_META_PIXEL_ID`).
  - Contains production Supabase ref (`crxwaihhwcqgxarikyyw`) and `rzp_live_` Razorpay key prefix (observed in Phase 1).
- **Recommendation (not deleted in Phase 2B):** Confirm all production Supabase, Razorpay, and Superadmin secrets from `.env.local.bak-20261206-160451` are safely stored in your password manager / Vercel Production Environment Variables, then securely delete the local backup file (and rotate any keys if that workstation backup was ever synced to unencrypted cloud storage).

---

## 12. Files Created & Modified

- **Created:** `src/lib/email/resend.js`, `src/app/clinic/ClinicShell.js`, `src/app/superadmin/layout.js`, `src/app/order/layout.js`, `tests/phase2b-security-resend.test.mjs`, `SORA_PHASE_2B_SECURITY_AND_RESEND_IMPLEMENTATION.md`.
- **Modified:** `next.config.mjs`, `src/app/clinic/layout.js`, `src/lib/commerce/email.js`, `src/app/api/subscribe/route.js`, `src/app/api/tools/egg-freezing/route.js`, `src/app/api/tools/due-date/route.js`, `src/app/api/contact/route.js`, `src/app/api/demo-request/route.js`, `src/app/api/clinics/forgot-password/route.js`, `src/app/api/leads/route.js`.

---

## 13. Verification Results

| Check | Command | Exit Code | Result |
| :--- | :--- | :---: | :--- |
| **ESLint** | `npm run lint` | `0` | **0 errors**, `17` non-blocking warnings |
| **Unit & Security Tests** | `node --test tests/*.mjs` | `0` | **109 passed, 0 failed, 0 skipped** across 14 suites (includes 8 new Phase 2B tests) |
| **Audit (All)** | `npm audit` | `0` | **0 vulnerabilities** |
| **Audit (Prod)** | `npm audit --omit=dev` | `0` | **0 vulnerabilities** |
| **Production Build** | `npm run build` | `0` | Next.js `16.5.0` compiled `128/128` routes cleanly |

---

## 14. Remaining Risks & Manual Configuration Required

1. **`RESEND_API_KEY` not yet set locally/staging:** Add your Resend API key privately to `.env.local` / `.env.staging.local` and your production hosting secret store.
2. **Razorpay credentials & `CRON_SECRET`:** Valid Test Mode keys (for staging E2E) and Live Mode keys + `CRON_SECRET` (for production) must be configured privately in environment settings.
3. **CSP enforcement:** Once staging/preview traffic confirms zero false-positive violations on `Content-Security-Policy-Report-Only`, promote to enforcing `Content-Security-Policy`.
4. **Canonical hostname & Page 7 SEO:** Deferred to the dedicated SEO implementation stage as instructed.

---

## 15. Production Readiness Assessment

**`READY FOR SEO / DEPLOYMENT PREP (CONDITIONAL ON SECRET CONFIGURATION)`** — All code-level dependency vulnerabilities (`0`), ESLint errors (`0`), Resend email migrations, security headers/CSP-report-only, clinic access-control verification, and private-route `noindex` protections are complete and passing `109/109` tests and `128/128` build routes. Live deployment remains gated on adding `RESEND_API_KEY`, Razorpay keys, and `CRON_SECRET` to the target environment, completing the SEO canonical/hostname stage, and deploying `restructure/sora-consumer-platform`.
