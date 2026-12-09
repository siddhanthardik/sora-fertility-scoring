# SORA — Phase 2A: Dependency & Code-Quality Remediation Report

**Date:** 2026-12-07  
**Workspace:** `D:\SORA` (`D:\SORA\landing`)  
**Branch:** `restructure/sora-consumer-platform`  
**Scope:** Local development only (no production deploy, no DB changes, no git commit/push, no deletion of test suites or user files, no edits to the 6 completed SEO tool pages or homepage)

---

## 1. Original Findings Addressed

From `SORA_PHASE_1_PRODUCTION_SAFETY_AUDIT.md` and `SORA_SEO_AEO_PHASE_1_LIVE_SOURCE_RECONCILIATION.md`:
1. **41 production dependency vulnerabilities** (`npm audit --omit=dev`): `1` critical (`next@16.2.6`), `39` high (`@tiptap/*`, `joi`, `nodemailer`), `1` moderate (`baseline-browser-mapping`).
2. **118 ESLint problems (`101` errors, `17` warnings)** masked by the deprecated `eslint: { ignoreDuringBuilds: true }` setting in `landing/next.config.mjs`.

---

## 2. Dependency Remediation (Before & After)

| Package | Before | After | Vulnerabilities Addressed | Compatibility Notes |
| :--- | :--- | :--- | :--- | :--- |
| `next` | `16.2.6` | `16.5.0` | **1 Critical** (`9.3.4-canary.0 - 16.4.4`) | Minor release; `128/128` routes built cleanly |
| `eslint-config-next` | `16.2.6` | `16.5.0` | Kept in sync with `next` | Clean lint run |
| `@tiptap/core` / `@tiptap/react` / `@tiptap/starter-kit` / `@tiptap/pm` / `@tiptap/extension-*` | `3.26.1` | `^3.35.1` | **High** (`@tiptap/core` ReDoS `GHSA-j95f-988m-3j2f` & `mergeAttributes` `__proto__` `GHSA-cp6q-959q-f8rh`) | All 6 `@tiptap/*` packages upgraded together within `3.x` to satisfy peer deps |
| `joi` | `18.2.1` | Patched (`18.x`) via `npm audit fix` | **High** (`18.0.0 - 18.3.0`) | Semver-compatible patch |
| `baseline-browser-mapping` | `2.10.32` | Patched (`>=2.11.0`) via `npm audit fix` | **Moderate** | Semver-compatible patch |
| `nodemailer` | `8.0.8` | `^10.6.4` | **High** (`<=10.1.3` advisories) | Only used in `src/app/api/tools/due-date/route.js` (`createTransport` + `sendMail`), compatible with Node `v25.8.2`; live SMTP not tested because `SMTP_*` env vars are empty |

**Remaining vulnerabilities (`npm audit --omit=dev`):** **`0` vulnerabilities** (`info: 0, low: 0, moderate: 0, high: 0, critical: 0`).

---

## 3. ESLint & `next.config.mjs` Remediation

- **`landing/next.config.mjs`:** Removed deprecated `eslint: { ignoreDuringBuilds: true }`, eliminating the Next.js 16 invalid-config build warning.
- **`landing/src/app/blog/[slug]/page.js` (43 errors fixed):** Moved data fetching inside `try/catch` (re-throwing `NEXT_NOT_FOUND`) and moved JSX rendering outside `try/catch` (`react-hooks/error-boundaries`).
- **`landing/src/app/components/LeadDetailsModal.js` (29 errors fixed):** Moved `DataRow` helper component from render body to module scope.
- **`landing/src/app/superadmin/page.js` (5 errors fixed):** Added missing `Package`, `TrendingUp`, `Globe` imports from `lucide-react` (preventing runtime `ReferenceError` in Superadmin sidebar) and escaped `Today&rsquo;s Users`.
- **`landing/src/app/components/PremiumReportTemplate.js` & `SocialShare.js`:** Replaced `setState` in `useEffect` for `window.location` with React 19 `useSyncExternalStore` (SSR-safe, zero hydration mismatch) and escaped quotes/apostrophes.
- **`landing/src/app/clinic/layout.js` & `clinic/reset-password/page.js` & `book-appointment/page.js`:** Replaced synchronous `setState` in `useEffect` with derived state (`openPath === pathname`, `displayError`, initial `useState` from `searchParams`).
- **`landing/src/app/clinic/page.js`, `billing/page.js`, `settings/page.js`, `widget/page.js`:** Moved async `fetch` calls into `useEffect` with `active` cleanup flag.
- **`landing/src/app/components/QuizWizard.js`, `SuperadminLeads.js`, and `superadmin/{customers,delivery,leads,orders,products,subscribers}/page.js`:** Deferred initial/filter `useEffect` callbacks via `queueMicrotask` with cancellation cleanup.
- **`landing/src/app/clinic/forgot-password/page.js`, `clinic/login/page.js`, `contact/page.js`:** Escaped unescaped apostrophes (`&rsquo;`).

---

## 4. Verification Results

| Check | Command | Exit Code | Result |
| :--- | :--- | :---: | :--- |
| **ESLint (Full Repo)** | `npm run lint` | `0` | **0 errors**, `17` non-blocking warnings (`@next/next/no-img-element` & `react-hooks/exhaustive-deps`) |
| **Unit & Regression Tests** | `node --test tests/*.mjs` | `0` | **101 passed, 0 failed, 0 skipped** across 13 suites |
| **Production Dependency Audit** | `npm audit --omit=dev` | `0` | **0 vulnerabilities** (`found 0 vulnerabilities`) |
| **Production Build** | `npm run build` | `0` | Next.js `16.5.0` (Turbopack) compiled `128/128` routes cleanly; 0 config warnings |

**Behavioural / Compatibility Notes:**
- No auth, RLS, payment, webhook, or clinic-isolation logic was altered.
- `nodemailer` was upgraded from `8.x` to `10.x` (`^10.6.4`) for security; its `createTransport`/`sendMail` usage in `src/app/api/tools/due-date/route.js` builds cleanly, though live SMTP delivery remains unverified until `SMTP_*` env vars are configured.

---

## 5. Step 4 — File-by-File Security & SEO Remediation Plan (Deferred to Phase 2B)

1. **HTTP Security Headers & CSP (`landing/next.config.mjs`):**
   - Add `headers()` returning `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Strict-Transport-Security` (HSTS, eligible once HTTPS 301 redirect is active on `www.sorafertility.com`), and `X-Frame-Options: SAMEORIGIN` (excluding `/widget` via `Content-Security-Policy: frame-ancestors` allowlist from `SORA_ALLOWED_WIDGET_ORIGINS`).
   - Build CSP `script-src`/`connect-src`/`img-src` compatible with Next.js, Supabase, Razorpay (`checkout.razorpay.com`), and configured GTM/Meta Pixel.
2. **Clinic & Private Route Auth + `noindex` (`landing/src/proxy.js`, `landing/src/app/clinic/layout.js`, `my-account/`, `my-journey/`, `checkout/`, `order/`, `superadmin/`):**
   - Preserve `src/proxy.js` server-side cookie/HMAC enforcement on `/clinic/:path*` and `/my-journey/:path*` (reminder: `noindex` is not authentication).
   - Verify all `/api/clinic/*` endpoints enforce `verifyClinicSessionToken` + `clinic_id` scoping server-side.
   - Add server-side `robots: { index: false, follow: false }` metadata to `/clinic/*`, `/my-account/*`, `/my-journey/*`, `/checkout`, `/order/*`, and `/superadmin/*`.
3. **Canonical Hostname, Sitemap & Blog Canonicals (`landing/src/app/robots.js`, `landing/src/app/sitemap.js`, `landing/src/lib/seo.js`, `landing/src/app/blog/page.js`):**
   - Align `robots.js` and `sitemap.js` to `https://www.sorafertility.com`, pair with hosting-level 301 redirect from apex → `www`, and ensure `/blog` always sets `alternates.canonical` to `https://www.sorafertility.com/blog` (ignoring `?category=`).
4. **Operational Secrets & Backup Handling (`.env.local`, `.env.local.bak-20261206-160451`):**
   - Configure `SMTP_*`, `RESEND_API_KEY`, `CRON_SECRET`, and genuine Razorpay keys in staging/production secret vaults before enabling email, cron, or live checkout.
   - Assess whether any keys in `.env.local.bak-20261206-160451` are still active in production; rotate if needed and securely remove the local backup file only after vault verification.

---

## 6. Recommended Next Steps

1. Review this Phase 2A report.
2. Proceed to **Phase 2B** to implement the Step 4 security headers, `noindex` metadata on private/application routes, and hostname/canonical alignment (`robots.js`, `sitemap.js`, `/blog`, `/sample-report` H1 fix).
3. Complete **SEO Page 7 (`/tools/bmi-calculator`)** if required before production merge/deployment.
