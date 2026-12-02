# SORA Fertility — Phase 1 Independent Quality Audit Report

**Branch:** `restructure/sora-consumer-platform`  
**Audit Date:** 2026-12-03  
**Scope:** Audit-only inspection of Phase 0 + Phase 1 implementation (no source files modified)  
**Overall Recommendation:** **PASS WITH FIXES**

---

## 1. Executive Summary

Phase 1 successfully transitions SORA's public consumer surface to the **Warm Clinical** design system, removes clinic CRM promotions from the consumer header, footer, and homepage, removes fabricated user counts and star ratings from `/tools`, and introduces a dedicated B2B landing page at `/ivf-clinics`.

Production build (`next build`) passes cleanly (65/65 pages), all 12 new/redesigned Phase 1 files pass ESLint with `0` errors and `0` warnings, all 22 tested routes return HTTP `200`, and browser inspection at desktop (`1440x900`), tablet (`768x1024`), and mobile (`375x812`) shows zero console errors, zero failed network requests, zero horizontal overflow, and all images rendered.

Several **High** and **Medium** items—primarily pre-existing tracking architecture in `RootLayout`, production `403` behavior on `/api/assess` without `SORA_ALLOW_PUBLIC_DEMO_ASSESSMENT=true`, and placeholder anchor destinations for `Shop` and `My Journey / Sign in`—must be addressed before Phase 2/3 consumer accounts and commerce launch.

---

## 2. Desktop / Mobile UI Findings (Audit 1)

Inspected on `http://localhost:3099` (`next start`):

- **Desktop (`1440x900`) — `/`:**
  - Document width `1432px` (zero horizontal overflow; `overflows: []`), height `6124.73px`.
  - All 8 sections rendered in order: Hero, Four Offerings, Free Fertility Tools, Your Personal Fertility Journey, Learn & Explore, Membership, Trust & Medical Disclaimer, and Footer.
  - All 11 `<img>` elements rendered cleanly with non-zero bounding boxes and zero HTTP errors.
- **Tablet (`768x1024`) — `/`:**
  - Document width `760px`, zero horizontal overflow, mobile/tablet menu toggle opened and closed cleanly.
- **Mobile (`375x812`) — `/`:**
  - Document width `367px`, zero horizontal overflow, mobile menu opened cleanly displaying all 7 consumer destinations.
- **`/tools` (`1440x900`):**
  - Clean Warm Clinical cards across all 5 categories with zero fabricated metrics.
  - **Low:** The right-hand `300px` `<aside>` reserved for `AdsterraAd` renders blank whitespace when ad scripts are unpopulated/blocked in local environments.
- **`/ivf-clinics` (`1440x900`):**
  - All 5 images (logo + 4 CRM/patient screenshots) rendered cleanly with zero horizontal overflow.

---

## 3. Navigation & Route Findings (Audit 2)

Checked `Navbar.js`, `Footer.js`, and `ClinicNavbar.js`:

- **Consumer Navigation (`Navbar.js`):**
  - `Fertility Journey` -> `/fertility-assessment` (dropdown: `/fertility-assessment`, `/sample-report`, `/#personal-journey`)
  - `PCOS` -> `/pcos-assessment` (dropdown: `/pcos-assessment`, `/pcos-assessment/sample`)
  - `Fertility Planning` -> `/tools/egg-freezing-planner` (dropdown: `/tools/egg-freezing-planner`, `/tools/period-calculator`, `/tools/ovulation-calculator`, `/tools/due-date-calculator`, `/tools/bmi-calculator`)
  - `Free Tools` -> `/tools`
  - `Learn` -> `/blog`
  - **Medium — Placeholder Destinations:** `Shop` links to `/#membership` and `My Journey / Sign in` links to `/#personal-journey` (Phase 2/3 routes do not exist yet). While this prevents 404s, clicking `"Sign in"` scrolls to a "Coming Soon" section rather than an authentication screen.
- **Medium — Assessment Header CTA Regression:**
  - `ClientAssessment.js` (line 69) and `ClientPcosAssessment.js` (line 69) pass `onCtaClick`, `ctaText`, and `ctaColor` props to `<Navbar />`. The refactored `Navbar.js` ignores those props, so the navbar button on those pages reads `"My Journey / Sign in"` instead of `"Start fertility test"` / `"Start PCOS Assessment"`. (In-page hero CTAs still open the wizards.)
- **Footer (`Footer.js`):**
  - All links (`/fertility-assessment`, `/pcos-assessment`, `/tools/egg-freezing-planner`, `/tools`, `/blog`, `/about`, `/contact`, `/#membership`, `/sample-report`, `/privacy-policy`, `/terms-of-service`, `/cookie-policy`, `/sitemap.xml`) resolve to valid routes; dead `#` links and non-functional social buttons were removed.

---

## 4. Existing Assessment & Tool Regression Findings (Audit 3)

- **Route Availability:** All 7 tools (`/fertility-assessment`, `/pcos-assessment`, `/tools/period-calculator`, `/tools/ovulation-calculator`, `/tools/due-date-calculator`, `/tools/egg-freezing-planner`, `/tools/bmi-calculator`) return HTTP `200`.
- **High — `POST /api/assess` in Production Mode:**
  - Calling `POST /api/assess` on the local production server (`next start`, `NODE_ENV=production`) without `x-sora-clinic-id` or `x-sora-widget-token` returned `403 Forbidden` because `verifyClinicAccess()` (`src/app/api/assess/route.js:218`) requires `SORA_ALLOW_PUBLIC_DEMO_ASSESSMENT === "true"` in production.
- **API Verification (`POST /api/pcos-assessment`):**
  - Returned HTTP `200` with `success: true` on a test payload.
- **Low — Pre-existing Copy:**
  - `ClientPcosAssessment.js` (line 80) still contains `"clinical-grade assessment"` (already noted in `RESTRUCTURE_PLAN.md` for clinical review).
- **Checks Not Completed:**
  - Full interactive multi-step UI submission of all 7 calculators/wizards in the browser, PDF download verification, and authenticated `/clinic` dashboard CRUD (no clinic credentials or live payment transactions were executed).

---

## 5. Clinic Separation Findings (Audit 4)

- Consumer `Navbar.js` and `Footer.js` contain **zero** references to IVF CRM, Clinic Portal, Lead Management, Clinic Login, or Workflow Automation.
- `/ivf-clinics` uses dedicated `ClinicNavbar.js`, `DemoModal`, and a B2B footer linking to `/clinic/login`, `/clinic/register`, `/contact`, `/privacy-policy`, and `/`.
- `/crm` remains accessible (`200 OK`) using `ClinicNavbar` without a redirect.
- **Medium — Legacy `/crm` Unverified Claims:**
  - `/crm/page.js` still retains pre-existing unverified ROI claims (`35%`, `20h`, `98%`) and `HIPAA Compliant` badge (removed from `/ivf-clinics`, still present on `/crm` until `/crm` is retired/redirected in Phase 5).
- `/clinic/login`, `/clinic/register`, `/clinic`, `/clinic/settings`, and `/clinic/billing` all return HTTP `200`; `clinic/layout.js` and clinic APIs were not modified.

---

## 6. SEO and Tracking Findings (Audit 5)

- **Metadata, Sitemap & Robots:**
  - `layout.js`, `page.js`, `about/page.js`, and `ivf-clinics/page.js` reflect consumer vs. B2B positioning.
  - `sitemap.js` includes `/ivf-clinics`, `/pcos-assessment/sample`, and all `/tools/*` routes, and excludes `/clinic` and `/crm`.
  - `robots.js` disallows `/my-journey/`, `/my-account/`, `/checkout`, `/clinic/`, `/superadmin/`, `/crm/`, `/widget/`, `/api/`.
- **High — Global Tracking & Ad Scripts in `RootLayout` (`src/app/layout.js`):**
  - Google Tag Manager (`NEXT_PUBLIC_GTM_ID`), Meta Pixel (`NEXT_PUBLIC_META_PIXEL_ID`), and Google AdSense (`ca-pub-7005681470580247`) are loaded globally for all routes. Before Phase 2/3 consumer accounts, fertility journals, medical report vaults, and checkout launch, these must be excluded from `/my-journey/*`, `/my-account/*`, `/checkout`, and `/clinic/*`.
- **High — Unfiltered Analytics Endpoint & Health Event Bridging:**
  - `src/app/api/analytics/track/route.js` inserts `metadata` and `url` into `sora_events` without an event/field allowlist.
  - `src/lib/meta-pixel.js` bridges `fertility_assessment` and `pcos_assessment` events to `fbq('trackCustom', ...)`.

---

## 7. Build, Lint & Route Verification (Audit 6)

- **Production Build (`npm --prefix landing run build`):**
  - **PASS** (exit code `0`, 65/65 pages generated). Pre-existing `next.config.mjs` `eslint` option deprecation warning only.
- **ESLint (12 Phase 1 files):**
  - **PASS** (`0` errors, `0` warnings). Full-repo baseline lint errors in untouched files and 2 pre-existing `react/no-unescaped-entities` errors in `crm/page.js:204` remain unchanged from Phase 0.
- **Browser Console & Network (`http://localhost:3099` across `/`, `/tools`, `/ivf-clinics`):**
  - `0` browser console errors, `0` page errors, `0` failed HTTP (`>=400`) requests. (Normal Next.js RSC prefetch cancellations `ERR_ABORTED` occurred on navigation.)
- **Captured Browser Screenshots (from browser auditor subagent):**
  - Desktop `/` full-page: `C:\Users\hp\.gemini\antigravity\brain\ad1520fe-c4d9-4203-b796-31062ca621c0\browser_sandbox\screenshots\step_6_shot_1.png`
  - Tablet `/` (`768x1024`): `C:\Users\hp\.gemini\antigravity\brain\ad1520fe-c4d9-4203-b796-31062ca621c0\browser_sandbox\screenshots\step_17_shot_1.png`
  - Mobile `/` (`375x812`) & open menu: `step_19_shot_1.png`, `step_19_shot_2.png`
  - Desktop `/tools`: `step_23_shot_1.png`
  - Desktop `/ivf-clinics`: `step_25_shot_1.png`, `final_step_27.png`

---

## 8. Issue Classification Summary

| Severity | Finding | Location |
|---|---|---|
| **Critical** | None observed for Phase 1 scope | — |
| **High** | Global GTM, Meta Pixel & AdSense loaded in `RootLayout` (risk for future private consumer routes) | `landing/src/app/layout.js` |
| **High** | `/api/analytics/track` lacks event/metadata allowlist; `meta-pixel.js` bridges assessment events | `landing/src/app/api/analytics/track/route.js`, `landing/src/lib/meta-pixel.js` |
| **High** | `POST /api/assess` returns `403` in `NODE_ENV=production` without `SORA_ALLOW_PUBLIC_DEMO_ASSESSMENT=true` | `landing/src/app/api/assess/route.js` |
| **Medium** | `Shop` (`/#membership`) and `My Journey / Sign in` (`/#personal-journey`) are anchor placeholders pending Phase 2/3 | `landing/src/app/components/Navbar.js` |
| **Medium** | `ClientAssessment.js` & `ClientPcosAssessment.js` pass `onCtaClick`/`ctaText` props ignored by new `Navbar` | `landing/src/app/fertility-assessment/ClientAssessment.js`, `landing/src/app/pcos-assessment/ClientPcosAssessment.js` |
| **Medium** | Legacy `/crm` retains pre-existing unverified ROI claims & HIPAA badge until Phase 5 redirect | `landing/src/app/crm/page.js` |
| **Low** | Empty `300px` `<aside>` whitespace on `/tools` desktop when ads do not render | `landing/src/app/tools/page.js` |
| **Low** | Pre-existing `"clinical-grade assessment"` phrasing in PCOS hero | `landing/src/app/pcos-assessment/ClientPcosAssessment.js` |

---

## 9. Final Recommendation

**PASS WITH FIXES** — Phase 1 deliverables are solid, visually cohesive, and regression-safe. Address the Medium navigation/props items and High tracking/`SORA_ALLOW_PUBLIC_DEMO_ASSESSMENT` items before or alongside Phase 2.
