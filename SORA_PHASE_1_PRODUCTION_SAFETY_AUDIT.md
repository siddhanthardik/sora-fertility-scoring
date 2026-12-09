# SORA Production Deployment Preparation — Phase 1
## Full Safety, Security and Deployment Readiness Audit

**Date:** 2026-12-07  
**Workspace:** `D:\SORA` (`D:\SORA\landing`)  
**Branch:** `restructure/sora-consumer-platform` (HEAD `171d480`, ahead `2` commits of `origin/restructure/sora-consumer-platform`)  
**Audit Mode:** **READ-ONLY** (no files deleted, no code/DB/env modified, no SQL executed, no commits/pushes/deploys)

---

## 1. Overall Readiness Assessment

### **Classification: `NOT READY — CRITICAL ISSUES FOUND`**

The core application architecture (Supabase RLS, HMAC-SHA256 clinic & superadmin sessions, consumer auth isolation, Razorpay captured-payment & webhook signature checks, and `101/101` unit tests + `128/128` Next.js production build routes) is well-structured, **but direct production deployment is blocked** by:
1. **1 Critical + 39 High production dependency vulnerabilities** (`next@16.2.6` critical advisory, `@tiptap/core` high ReDoS & prototype-pollution advisories).
2. **101 ESLint errors (118 total problems)** across existing pages/components masked by deprecated `eslint: { ignoreDuringBuilds: true }` in `next.config.mjs`.
3. **Missing HTTP security headers** (`CSP`, `HSTS`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`) in `next.config.mjs` / `src/proxy.js`.
4. **Unverified / unconfigured production credentials** (`.env.local` has empty `SMTP_*`, missing `RESEND_API_KEY` and `CRON_SECRET`, and staging Razorpay keys currently fail live Test API auth with `401`).
5. **Large uncommitted working tree** and **stale backup env file** (`.env.local.bak-20261206-160451` containing production Supabase ref + `rzp_live_` prefix on local disk).

---

## 2. Environment & Stack Summary

- **Runtime:** Node.js `v25.8.2`, npm `11.11.1`
- **Framework:** Next.js `16.2.6` (Turbopack), React `19.2.4`, Tailwind CSS `^4`
- **Git Status:** `restructure/sora-consumer-platform` at `171d480` (`ahead 2`); working tree has extensive uncommitted modifications and untracked files across Phases 2–17 and SEO Pages 1–6.
- **Supabase Environment Separation:**
  - **Staging (`sora-staging`):** `ivkxtuoaxbcerrckbwwt.supabase.co` (active in `.env.local` and `.env.staging.local`).
  - **Production:** `crxwaihhwcqgxarikyyw.supabase.co` (referenced in `.env.example` and `.env.local.bak-20261206-160451`).
  - Separation is clear by project ref, though `.env.local.bak-20261206-160451` should be removed from local workspace once production secrets are confirmed in the hosting provider's secret manager.

---

## 3. Findings by Severity

### Critical
- **C1 — Critical vulnerability in `next@16.2.6` (`npm audit --omit=dev`):** Affected range `9.3.4-canary.0 - 16.4.4`; fix available via `next@16.5.0` (non-breaking semver minor).
- **C2 — Full `npm run lint` fails (101 errors, 17 warnings):** Includes `react-hooks/error-boundaries` in `src/app/blog/[slug]/page.js` and `react-hooks/set-state-in-effect` across `src/app/superadmin/*`, currently bypassed during builds by deprecated `eslint: { ignoreDuringBuilds: true }` in `next.config.mjs`.

### High
- **H1 — High vulnerabilities in `@tiptap/core` (39 high advisories):** Quadratic ReDoS (`GHSA-j95f-988m-3j2f`) and `mergeAttributes()` `__proto__` prototype pollution (`GHSA-cp6q-959q-f8rh`), fixable via `npm audit fix`.
- **H2 — Missing HTTP security headers:** `landing/next.config.mjs` and `landing/src/proxy.js` do not set `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-Frame-Options` (excluding `/widget` if embedded), or `Content-Security-Policy`.
- **H3 — Missing/empty operational secrets in active env:** `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` are `<EMPTY>` in `.env.local` / `.env.staging.local`, and `RESEND_API_KEY` / `CRON_SECRET` are not present in `.env.local` (causing `/api/cron/reset-usage` to fail closed `503` and email endpoints `/api/tools/due-date` & `/api/tools/egg-freezing` to fail when email delivery is requested).
- **H4 — Razorpay Test-Mode credentials unverified against live gateway:** As documented in `SORA_PHASE_17_FINAL_REPORT.md`, current staging `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` return `401 BAD_REQUEST_ERROR` from Razorpay's API, and production live keys + dashboard webhooks + Razorpay subscription plan IDs are not yet provisioned.

### Medium
- **M1 — SEO canonical vs. sitemap/robots host mismatch:** `src/app/robots.js` and `src/app/sitemap.js` use apex `https://sorafertility.com`, whereas SEO tool pages (`period-calculator`, `ovulation-calculator`, `due-date-calculator`, `egg-freezing-planner`) use `https://www.sorafertility.com/...`. Standardize on one canonical host with 301 redirect in hosting/Vercel.
- **M2 — Remaining un-updated tool page (`/tools/bmi-calculator`):** Still carries pre-SEO metadata (`Free clinical tool by SORA`) and has not yet completed Page 7 editorial/SEO review.
- **M3 — Stale `.env.local.bak-20261206-160451` on disk:** Contains production Supabase ref (`crxwaihhwcqgxarikyyw`) and `rzp_live_` key prefix; ignored by `.gitignore`, but risky to leave in the workspace.
- **M4 — Local JSON fallback files (`landing/data/clinics.json`, `landing/data/settings.json`):** Contain dev/seed clinic data (`Krystal Clinic`); ignored by `.gitignore`, should not be relied on in production.

### Low
- **L1 — Deprecated `eslint` key in `next.config.mjs`:** Triggers Next.js 16 build warning on every build.
- **L2 — Missing `"type": "module"` in `landing/package.json`:** Node test runner prints `MODULE_TYPELESS_PACKAGE_JSON` reparsing warnings across test suites.
- **L3 — Root-level report/audit markdown clutter:** 29+ `SORA_*.md` and `landing/PHASE*.md` documents sit at repo/app root.

---

## 4. Security, Database & Payment Findings

- **Authentication & Access Control:**
  - `src/proxy.js` protects `/my-journey/:path*` (requires consumer cookies `sora_consumer_at` / `sora_consumer_rt`) and `/clinic/:path*` (verifies HMAC-signed `CLINIC_SESSION_COOKIE`, excluding public auth routes).
  - `src/app/lib/superadminAuth.js` enforces signed `sora_superadmin` cookies (`authorizeSuperadminRequest`) and origin checks (`requireSameOrigin`) on mutating superadmin routes.
  - `src/lib/cron-auth.js` fails closed (`503`) when `CRON_SECRET` is missing and rejects legacy hardcoded fallbacks (`401`).
- **Database & Storage (`sora-staging`):**
  - 25 `public` tables and 5 storage buckets (`consumer-products` private, `consumer-health-docs` private, `reports` private, `logos` public, `blog_images` public) verified in `SORA_DATABASE_SCHEMA_AUDIT.md`.
  - RLS enabled across consumer, commerce, membership, clinic, and admin tables; private buckets use `service_role` or `auth.uid()` folder policies.
  - **Staging synthetic records (do NOT confuse with production):** `2` `consumer_profiles`, `2` `cycle_records`, `1` `daily_journal_entries`, `1` `medication_records`, `8` `consumer_entitlements`, `1` `user_memberships`, `5` `clinic_registry`, `1` `leads`, `3` `blog_posts`, `1575` `sora_events`. Verify production Supabase (`crxwaihhwcqgxarikyyw`) has all Phase 2–4 SQL scripts applied and zero synthetic test records before launch.
- **Razorpay Integration:**
  - `validateRazorpayConfig(env)` blocks placeholder keys and `rzp_live_*` keys in staging/non-production.
  - `verifyConsumerPayment` requires `status === "captured"` before granting entitlements (`authorized` returns `402`).
  - `/api/billing/razorpay/webhook` verifies `x-razorpay-signature` against the exact raw HTTP body and deduplicates via `consumer_webhook_events.provider_event_id`.
  - **Remaining setup:** Provision valid Test Mode keys for final staging E2E verification, and configure Production Live keys, webhook URL, and `razorpay_plan_id_monthly` / `razorpay_plan_id_annual` in `membership_plans.access_rules` before live launch.

---

## 5. Exact Test-Artifact Cleanup Inventory

### Category A — Automated Tests & Regression Suites (**KEEP**)
- `D:\SORA\landing\tests\clinic-session.test.mjs`
- `D:\SORA\landing\tests\commerce.test.mjs`
- `D:\SORA\landing\tests\egg-freezing-planner.test.mjs`
- `D:\SORA\landing\tests\journey.test.mjs`
- `D:\SORA\landing\tests\membership.test.mjs`
- `D:\SORA\landing\tests\navigation.test.mjs`
- `D:\SORA\landing\tests\ovulation-calculator.test.mjs`
- `D:\SORA\landing\tests\phase12-1-cleanup.test.mjs`
- `D:\SORA\landing\tests\phase12-security.test.mjs`
- `D:\SORA\landing\tests\phase13-digital-commerce-admin.test.mjs`
- `D:\SORA\landing\tests\phase14-consumer-commerce.test.mjs`
- `D:\SORA\landing\tests\phase15-membership-system.test.mjs`
- `D:\SORA\landing\tests\phase16-platform-operations.test.mjs`
- `D:\SORA\landing\tests\phase17-razorpay-integration.test.mjs`
- **Purpose:** Unit & security regression suites (`101/101` passing). **Risk if deleted:** High (loss of regression safety).

### Category B — Test Fixtures, Mocks & Scripts (**KEEP** unless separately reviewed)
- Inline mocks within `D:\SORA\landing\tests\*.mjs` (no standalone mock-data routes exposed in production; `SORA_ENABLE_DEV_SAMPLE_CATALOG` is gated off in staging/prod).

### Category C — Temporary Test Accounts & Synthetic DB Records (Staging Only — **DO NOT DELETE IN PHASE 1**)
- `sora-staging` (`ivkxtuoaxbcerrckbwwt`): `2` `consumer_profiles`, `2` `cycle_records`, `1` `daily_journal_entries`, `1` `medication_records`, `5` `clinic_registry` rows, `1` `leads` row, `1575` `sora_events`.
- **Local dev JSON:** `D:\SORA\landing\data\clinics.json` (`clinic_krystal_clinic_4ded0a`), `D:\SORA\landing\data\settings.json`. Low risk to clean in staging/local; verify production DB separately.

### Category D — Dummy Orders, Entitlements & Memberships (Staging Only — **DO NOT DELETE IN PHASE 1**)
- `sora-staging` (`ivkxtuoaxbcerrckbwwt`): `8` `consumer_entitlements` rows, `1` `user_memberships` row, `1` `membership_events` row (`0` `consumer_orders`, `0` `consumer_payments`).

### Category E — Generated Design Review Screenshots & Temporary Uploads
- `D:\SORA\landing\design-review\wave-1\`, `wave-2\`, `wave-3\` (visual QA screenshots/artifacts).
  - **Purpose:** Historical Wave 1–3 UI review captures. **Environment:** Local workspace. **Deletion risk:** Low (untracked, not served by app).
- `D:\SORA\themes\` — Stitch/theme reference folder (untracked). **Deletion risk:** Low-Medium (archive or confirm before deleting).

### Category F — Logs, Reports & Build Artifacts
- `D:\SORA\landing\.next\` — Next.js build output (**regenerable** via `npm run build`; ignored by Git).
- `D:\SORA\SORA_*.md` (29 root markdown reports) and `D:\SORA\landing\PHASE*.md` / `landing\SORA_*.md` (26 markdown reports).
  - **Purpose:** Phase audit & SEO project documentation. **Deletion risk:** Low for runtime, Medium for audit trail (recommended: move to `D:\SORA\docs\reports\` rather than deleting).

### Category G — Environment Files & Credentials (**PRESERVE / SECURE**)
- **PRESERVE:** `D:\SORA\landing\.env.local`, `D:\SORA\landing\.env.staging.local`, `D:\SORA\landing\.env.example`, `D:\SORA\landing\.env.staging.local.example`.
- **REVIEW & REMOVE AFTER SECRET VAULT CHECK:** `D:\SORA\landing\.env.local.bak-20261206-160451` (contains production Supabase ref `crxwaihhwcqgxarikyyw` and `rzp_live_` prefix).

### Category H — User-Created Content & Production Assets (**PRESERVE**)
- `D:\SORA\landing\public\ovulation-hero.jpg`, `due-date-hero.jpg`, `egg-freezing-hero.jpg`, `hero-fertility.jpg`, `doctors.jpg`, `sora-logo.png`, and all `src/app/` routes and `supabase/` SQL schemas.
- All production records in `crxwaihhwcqgxarikyyw.supabase.co` (untouched).

---

## 6. Verification Results (Executed Read-Only)

| Check | Command | Result | Notes |
| :--- | :--- | :--- | :--- |
| **ESLint (Full Repo)** | `npm run lint` | **FAIL (exit 1)** | `118` problems (`101` errors, `17` warnings) in pre-existing `blog/[slug]`, `superadmin/*`, etc. |
| **Unit & Regression Tests** | `node --test tests/*.mjs` | **PASS** | `101` passed, `0` failed, `0` skipped across `13` suites |
| **Production Build** | `npm run build` | **PASS** | `128/128` static/dynamic routes compiled; 1 warning for deprecated `eslint` key in `next.config.mjs` |
| **Dependency Audit** | `npm audit --omit=dev` | **FAIL (41 advisories)** | `1` critical (`next`), `39` high (`@tiptap/core`), `1` moderate |

---

## 7. Production Environment Requirements

1. **Hosting Secrets:** Configure `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (pointing to production `crxwaihhwcqgxarikyyw`), `SORA_SUPERADMIN_EMAIL`, `SORA_SUPERADMIN_PASSWORD`, `SORA_SUPERADMIN_SESSION_SECRET`, `CLINIC_SESSION_SECRET`, `CRON_SECRET`, `RAZORPAY_KEY_ID` (`rzp_live_*`), `RAZORPAY_KEY_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID`, `RAZORPAY_WEBHOOK_SECRET`, `SMTP_*` / `RESEND_API_KEY`, `SORA_ALLOWED_WIDGET_ORIGINS`, `SORA_ENABLE_DEV_SAMPLE_CATALOG=false`, `SORA_ALLOW_PUBLIC_DEMO_ASSESSMENT=false`.
2. **Supabase Production:** Confirm all SQL schemas (`01`–`06`, `phase2`, `phase3`, `phase4`), RLS policies, and 5 storage buckets exist in `crxwaihhwcqgxarikyyw`; enable automated daily backups / Point-in-Time Recovery (PITR).
3. **Razorpay Production:** Register `https://www.sorafertility.com/api/billing/razorpay/webhook`, subscribe to `payment.captured`, `payment.failed`, `order.paid`, `refund.created`, `payment.refunded`, `subscription.*`, and populate live Razorpay Plan IDs in `membership_plans.access_rules`.

---

## 8. Backup & Rollback Recommendations

1. **Database:** Take a manual Supabase snapshot/dump of production (`crxwaihhwcqgxarikyyw`) before applying any pending SQL or seeding production `membership_plans`.
2. **Storage:** Export/verify object inventory of `consumer-products` and `consumer-health-docs` buckets prior to cutover.
3. **Application Rollback:** Deploy via immutable Vercel/platform releases tied to a tagged Git commit on `main` (after merging `restructure/sora-consumer-platform`), enabling 1-click instant rollback to the previous deployment if health checks fail.

---

## 9. Recommended Phase 2 Cleanup & Remediation Sequence

1. **Patch Dependencies:** Upgrade `next` to `>=16.5.0` and run `npm audit fix` for `@tiptap/core`; re-run `npm audit --omit=dev`, `node --test tests/*.mjs`, and `npm run build`.
2. **Fix ESLint Errors & `next.config.mjs`:** Remove deprecated `eslint` key from `next.config.mjs`, resolve the 101 ESLint errors across `blog/[slug]` and `superadmin/*`, and add HTTP security headers in `next.config.mjs`.
3. **Clean Workspace Artifacts:** Remove `.env.local.bak-20261206-160451` (after confirming prod secrets in vault), remove untracked `landing/design-review/` screenshots if no longer needed, and organize `SORA_*.md` / `PHASE*.md` reports under `docs/` (or `.gitignore` / clean commit).
4. **Standardize Canonical Host:** Align `robots.js` and `sitemap.js` with `https://www.sorafertility.com` (or apex) consistently with 301 redirect rules.
5. **Complete Page 7 (`/tools/bmi-calculator`)** if required before public SEO launch, then verify staging E2E with genuine Razorpay Test Mode keys and Resend/SMTP credentials.

---

## 10. Outstanding Blockers Before Production Deployment

1. Critical `next@16.2.6` vulnerability + 39 high `@tiptap/core` vulnerabilities.
2. 101 ESLint errors currently failing `npm run lint`.
3. Missing HTTP security headers in `next.config.mjs`.
4. Unconfigured production Razorpay live keys, webhook registration, `CRON_SECRET`, and `SMTP_*` / `RESEND_API_KEY`.
5. Uncommitted working tree on `restructure/sora-consumer-platform` not yet reviewed/committed/merged to `main`.
