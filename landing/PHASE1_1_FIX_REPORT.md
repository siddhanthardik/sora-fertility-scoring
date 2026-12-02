# SORA Fertility — Phase 1.1 Quality Fixes Report

**Branch:** `restructure/sora-consumer-platform`  
**Date:** 2026-12-03  
**Scope:** Remediation of Phase 1 Audit findings (no database migrations, no scoring changes, no Razorpay changes, no production deployment)

---

## 1. Findings Addressed

1. **Global Advertising & Tracking Scripts on Private Routes (Audit High):** Moved Google Tag Manager, Meta Pixel, and Google AdSense out of unconditional `RootLayout` rendering into a route-aware `MarketingScripts` client component gated by `isPrivateRoute(pathname)`.
2. **Unfiltered `/api/analytics/track` & Meta Pixel Health Bridging (Audit High):** Added an explicit event-name allowlist, per-event metadata schema validation, sensitive-key rejection, URL query-string stripping, private-route rejection, `4096`-byte payload limit, and per-IP sliding-window rate limiting (`60 req/min`).
3. **Production `403` on Public Fertility Assessment `/api/assess` (Audit High):** Implemented an explicit, same-origin, rate-limited (`20 req/min`) `public-consumer` path via `X-Sora-Access-Mode: public-consumer` when no clinic/widget credentials are supplied, while preserving clinic/widget authentication and tenant isolation. Updated `QuizWizard.js` and `ClientAssessment.js` to use `publicMode={true}` so public consumer assessments do not write to clinic CRM tables or increment clinic usage counters.
4. **Placeholder Navigation Labels (Audit Medium):** Updated `Navbar.js` (desktop + mobile) from `"Shop"` to `"Guides & Membership"` and from `"My Journey / Sign in"` to `"My Journey (Coming Soon)"` so no link implies an active store or login page.
5. **Legacy `/crm` Unverified Claims (Audit Medium):** Removed unverified ROI claims (`35%`, `20h`, `98%`, `100% DATA INTEGRITY`, `50% DECREASE IN CALL VOLUME`) and `HIPAA Compliant` / `HIPAA/GDPR Core` badges from `landing/src/app/crm/page.js` while keeping `/crm` operational.
6. **Minor Quality Corrections (Audit Medium/Low):**
   - Removed obsolete `Navbar` props (`onCtaClick`, `ctaText`, `ctaColor`) from `ClientAssessment.js` and `ClientPcosAssessment.js`.
   - Replaced `"clinical-grade assessment"` on `ClientPcosAssessment.js` with `"structured symptom-awareness assessment"`.
   - Removed the empty `300px` `<aside>` sidebar from `/tools/page.js` so the tools grid spans cleanly without blank whitespace.

---

## 2. Files Created & Modified

### Created
- `landing/src/lib/tracking-routes.js` — Shared `PRIVATE_ROUTE_PREFIXES`, `isPrivateRoute()`, and `sanitizePublicUrl()` helpers.
- `landing/src/app/components/MarketingScripts.js` — Route-aware script loader for GTM, Meta Pixel, and AdSense with double-init guards.
- `landing/PHASE1_1_FIX_REPORT.md` — This report.

### Modified
- `landing/src/app/layout.js` — Replaced unconditional GTM/Meta/AdSense scripts with `<MarketingScripts />`.
- `landing/src/lib/analytics.js` — Enforced `isPrivateRoute()` early return, `sanitizePublicUrl()` query stripping, and `SAFE_CLIENT_METADATA_KEYS` filtering.
- `landing/src/lib/meta-pixel.js` — Enforced `isPrivateRoute()` guard inside `isPixelReady()`.
- `landing/src/app/api/analytics/track/route.js` — Added allowlist, per-event metadata schemas, sensitive-key rejection, URL sanitization, `4096`-byte limit, and per-IP rate limiting.
- `landing/src/app/api/assess/route.js` — Added explicit same-origin + rate-limited `public-consumer` path and guarded `recordAssessment()` with `if (access.clinic)`.
- `landing/src/app/components/QuizWizard.js` — Added `publicMode` prop to send `X-Sora-Access-Mode: public-consumer` when in public consumer mode.
- `landing/src/app/fertility-assessment/ClientAssessment.js` — Passed `publicMode={true}` to `QuizWizard` and removed obsolete `Navbar` props.
- `landing/src/app/pcos-assessment/ClientPcosAssessment.js` — Removed obsolete `Navbar` props and updated `"clinical-grade assessment"` to `"structured symptom-awareness assessment"`.
- `landing/src/app/components/Navbar.js` — Renamed `"Shop"` -> `"Guides & Membership"` and `"My Journey / Sign in"` -> `"My Journey (Coming Soon)"`.
- `landing/src/app/tools/page.js` — Removed empty `300px` `<aside>` sidebar layout.
- `landing/src/app/crm/page.js` — Removed unverified ROI percentages and HIPAA badges.

---

## 3. Security & Privacy Improvements

- **Private Route Exclusion:** Routes matching `/my-journey`, `/my-account`, `/checkout`, `/order`, `/clinic`, and `/superadmin` (and all subpaths) are excluded from GTM, Meta Pixel, AdSense, `window.dataLayer`, and `/api/analytics/track`.
- **Query String & Health Data Protection:** Client URLs are stripped to `origin + pathname` before transmission; `api/analytics/track` rejects sensitive health/PII keys (`age`, `bmi`, `amh`, `fsh`, `afc`, `symptoms`, `cycle*`, `period*`, `medication*`, `notes`, `email`, `phone`, `name`, `diagnosis`, `document`, `report`, etc.).
- **No Double Initialization:** `MarketingScripts.js` guards GTM and Meta Pixel initialization with `window.__soraGtmLoaded` and `window.__soraMetaLoaded`.

---

## 4. Public Assessment API Decision & Test Results

- **Decision:** Public consumer access to `/fertility-assessment` **is** intended without clinic credentials (`RESTRUCTURE_PLAN.md`), while preserving strict clinic/widget authentication and tenant isolation for B2B embeds.
- **Implementation:** `ClientAssessment.js` now passes `publicMode={true}` to `QuizWizard.js`, which sends `X-Sora-Access-Mode: public-consumer` without any clinic ID. `POST /api/assess` permits this path only when no clinic/widget credentials are present, the request is same-origin, and the IP is within the `20 req/min` limit. `access.clinic` remains `null`, so no clinic database records, storage buckets, or monthly usage counters are touched.
- **Test Results (`http://localhost:3099`):**
  - `POST /api/assess` (`X-Sora-Access-Mode: public-consumer`, same-origin) -> `200 OK`, `success: true`, `pdfUrl: null`
  - `POST /api/assess` (`X-Sora-Access-Mode: public-consumer`, cross-origin `https://evil.example.com`) -> `403 Forbidden`
  - `POST /api/assess` (no headers) -> `403 Forbidden`
  - `POST /api/assess` (invalid `X-Sora-Clinic-Id`) -> `403 Forbidden`
  - `POST /api/assess` (invalid `X-Sora-Widget-Token`) -> `403 Forbidden`

---

## 5. Analytics Event Allowlist

`POST /api/analytics/track` permits only:
- `tool_viewed`: `{}` (no metadata)
- `tool_started`: `{}` (no metadata)
- `report_downloaded`: `{}` (no metadata)
- `tool_completed`: `{ method?: string <= 40, report_type?: "basic" | "premium" }`
- `revenue_generated`: `{ revenue?: number (0..1,000,000), currency?: /^[A-Z]{3}$/ }`
- `page_view`: `{ category?: string <= 40, source?: string <= 40 }`

**Test Results (`http://localhost:3099/api/analytics/track`):**
- Valid `tool_viewed` (`period_calculator`) -> `200 OK`
- Unlisted event (`arbitrary_event`) -> `400 Bad Request`
- Sensitive metadata (`{ age: 32, symptoms: "irregular" }`) -> `400 Bad Request`
- Private route URL (`https://sorafertility.com/my-journey/journal`) -> `403 Forbidden`
- Oversized payload (`> 4096` bytes) -> `413 Payload Too Large`

---

## 6. Tracking Exclusion & Route Verification

- **SSR & Browser DOM Check (`/clinic/login`, `/superadmin`):** Confirmed `0` occurrences of `pagead2.googlesyndication.com`, `googletagmanager.com`, and `connect.facebook.net` in SSR HTML and live browser DOM/network requests.
- **Public Route Check (`/`, `/tools`, `/ivf-clinics`, `/crm`, `/fertility-assessment`, `/pcos-assessment`):** All returned `200 OK` with `MarketingScripts` active.

---

## 7. Build, Lint & Browser Test Results

- **Production Build (`npm --prefix landing run build`):** **PASSED** (exit code `0`, 65/65 pages).
- **ESLint (13 Phase 1.1 files):** `0` errors on all modified/created files except pre-existing baseline errors in `QuizWizard.js:523` (`react-hooks/set-state-in-effect`) and `ClientAssessment.js:115,146,170,243,250,252` (`react/no-unescaped-entities` / `no-img-element`). `crm/page.js` now has `0` errors.
- **Browser Tests (`1440x900` & `375x812`):** Verified updated navbar labels, clean mobile drawer with zero horizontal overflow, full-width `/tools` grid without empty `300px` aside, `/crm` free of unverified claims, and `0` console errors / `0` HTTP `>=400` responses.

---

## 8. Remaining Known Limitations

- Rate limiting on `/api/analytics/track` and `/api/assess` uses in-memory per-instance `Map` storage (sufficient for single-instance/Phase 1; distributed Redis/Upstash rate limiting is recommended if deployed across multiple serverless instances).
- Untouched baseline ESLint errors in other existing files (documented in `PHASE0_BASELINE.md`) remain unchanged.

---

## 9. Compliance Confirmation

- **No database migrations** were created or executed.
- **No scoring algorithms or Razorpay payment logic** were modified.
- **No production deployment** occurred.
