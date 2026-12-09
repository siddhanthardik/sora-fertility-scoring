# SORA — SEO/AEO Phase 1: Live Website vs. Local Source Reconciliation

**Date:** 2026-12-07  
**Workspace:** `D:\SORA` (`D:\SORA\landing`)  
**Branch:** `restructure/sora-consumer-platform`  
**Live Hosts Inspected:** `https://www.sorafertility.com` and `https://sorafertility.com`  
**Mode:** **READ-ONLY** (no code edits, no file deletions, no DB changes, no deploys/commits/pushes)

---

## Executive Summary

The live deployed site (`https://www.sorafertility.com`) is running an **older pre-restructure deployment** and **does NOT reflect** the local `restructure/sora-consumer-platform` codebase:
- None of the six completed SEO/editorial pages (`/fertility-assessment`, `/pcos-assessment`, `/tools/period-calculator`, `/tools/ovulation-calculator`, `/tools/due-date-calculator`, `/tools/egg-freezing-planner`) are live yet.
- The live homepage (`/`) still presents SORA as an `"enterprise-grade CRM software"` + patient-tool platform, whereas the local homepage (`src/app/layout.js` + `src/app/ClientHome.js`) is consumer-first (`"SORA Fertility | Your Reproductive-Health Companion"`).
- Live `sitemap.xml` contains only `14` URLs, **omits all five `/tools/*` calculator routes**, and **includes `/clinic` and `/crm`**.
- Neither `https://sorafertility.com` nor `https://www.sorafertility.com` redirects to the other—both serve HTTP `200`, while `robots.txt` and `sitemap.xml` use apex `sorafertility.com` and local SEO pages use `www.sorafertility.com`.
- Live `/clinic`, `/clinic/billing`, `/clinic/settings`, and `/clinic/widget` return HTTP `200` unauthenticated (missing `src/proxy.js` in the live deployment) and lack `noindex` metadata in both live and local code.

---

## 1. Route-by-Route Live vs. Local Comparison

*(Live fetched from `https://www.sorafertility.com` with `redirect: "manual"`.)*

| Route | Live Status | Live Title | Local Title | Live Canonical / Robots | Local Canonical / Robots | Live H1(s) | In Live Sitemap? | In Local `sitemap.js`? | Matches Local? |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- | :---: | :---: | :---: |
| `/` | `200` | `SORA Fertility \| Advanced Fertility Platform` | `SORA Fertility \| Your Reproductive-Health Companion` | `null` / `null` | Inherited (`null` / default index) | `Understand Your Fertility. Make Confident Decisions.` (`1`) | Yes | Yes | **No** |
| `/tools` | `200` | `SORA Fertility \| Private Fertility Risk Awareness Tool` (fallback) | Inherits root layout | `null` / `null` | `null` / default index | `SORA Fertility Hub` (`1`) | Yes | Yes | **No** |
| `/fertility-assessment` | `200` | `Fertility Risk Assessment \| SORA` | `Free Online Fertility Assessment for Women \| SORA` | `null` / `null` | `https://www.sorafertility.com/fertility-assessment` / `index, follow` | `Know your fertility signals. Before time becomes pressure.` (`1`) | Yes | Yes | **No** |
| `/pcos-assessment` | `200` | `PCOS Risk Assessment \| SORA` | `PCOS Symptoms & Risk Assessment – Free Online Tool \| SORA` | `null` / `null` | `https://www.sorafertility.com/pcos-assessment` / `index, follow` | `Understand your PCOS Risk. Evidence-based screening.` (`1`) | Yes | Yes | **No** |
| `/tools/period-calculator` | `200` | `Period & Ovulation Calculator \| SORA Fertility` | `Period Calculator – Estimate Your Next Period Date \| SORA` | `null` / `null` | `https://www.sorafertility.com/tools/period-calculator` / `index, follow` | `Period Calculator` (`1`) | **No** | Yes | **No** |
| `/tools/ovulation-calculator` | `200` | `SORA Fertility \| Private Fertility Risk Awareness Tool` | `Ovulation Calculator – Estimate Your Fertile Window \| SORA` | `null` / `null` | `https://www.sorafertility.com/tools/ovulation-calculator` / `index, follow` | `Ovulation Calculator` (`1`) | **No** | Yes | **No** |
| `/tools/due-date-calculator` | `200` | `Pregnancy Due Date Calculator (IVF, IUI, Natural) \| SORA Fertility` | `Pregnancy Due Date Calculator – Estimate Your Due Date \| SORA` | `null` / `null` | `https://www.sorafertility.com/tools/due-date-calculator` / `index, follow` | `SORA Pregnancy Due Date Calculator™` (`1`) | **No** | Yes | **No** |
| `/tools/egg-freezing-planner` | `200` | `Egg Freezing Planner™ \| Understand Your Future Fertility Options \| SORA Fertility` | `Egg Freezing Planner – Understand Your Options \| SORA` | `null` / `null` | `https://www.sorafertility.com/tools/egg-freezing-planner` / `index, follow` | `Egg Freezing Planner™` (`1`) | **No** | Yes | **No** |
| `/tools/bmi-calculator` | `200` | `BMI Fertility Calculator \| SORA Fertility` | `BMI Fertility Calculator \| SORA Fertility` (Page 7 pending) | `null` / `null` | `null` / default index | `BMI Fertility Calculator` (`1`) | **No** | Yes | Yes (pre-SEO) |
| `/blog` | `200` | `SORA Fertility Blog \| Clinical Insights & Research` | `SORA Learning Hub \| Reproductive-Health Education` | `null` / `null` | `buildMetadata("/blog")` (no canonical if `seo_settings` empty) | `SORA Learning Hub` (`1`) | Yes | Yes | **No** |
| `/clinic` | `200` | `SORA Fertility \| Private Fertility Risk Awareness Tool` | Client layout (no route metadata); `src/proxy.js` redirects unauth to `/clinic/login` | `null` / `null` | Missing `noindex` in `clinic/layout.js` | `Welcome` (`1`) | **Yes** | Excluded | **No** |
| `/clinic/billing` | `200` | `SORA Fertility \| Private Fertility Risk Awareness Tool` | Same as `/clinic` | `null` / `null` | Missing `noindex` | `0` H1s (client shell) | No | Excluded | **No** |
| `/clinic/settings` | `200` | `SORA Fertility \| Private Fertility Risk Awareness Tool` | Same as `/clinic` | `null` / `null` | Missing `noindex` | `0` H1s (client shell) | No | Excluded | **No** |
| `/clinic/widget` | `200` | `SORA Fertility \| Private Fertility Risk Awareness Tool` | Same as `/clinic` | `null` / `null` | Missing `noindex` | `0` H1s (client shell) | No | Excluded | **No** |
| `/sample-report` | `200` | `SORA Fertility \| Private Fertility Risk Awareness Tool` | Inherits root layout | `null` / `null` | `null` / default index | **11 H1s** (`Sample Premium Report Generator` + 10× `SORA Fertility` in template) | Yes | Yes | **No** |
| `/crm` | `200` | `SORA Fertility \| Private Fertility Risk Awareness Tool` | Inherits root layout | `null` / `null` | `null` / default index | `Sora CRM — Complete Platform for Modern IVF Clinics` (`1`) | **Yes** | Excluded (replaced by `/ivf-clinics`) | **No** |

---

## 2. Confirmed Metadata & On-Page Discrepancies

1. **Zero canonicals or explicit robots tags on live site:** Every single inspected live route returned `canon: null` and `robots: null`.
2. **Stale fallback titles on live site:** `/tools`, `/tools/ovulation-calculator`, `/clinic`, `/clinic/billing`, `/clinic/settings`, `/clinic/widget`, `/sample-report`, and `/crm` all serve the old fallback title `"SORA Fertility | Private Fertility Risk Awareness Tool"` and `"Take a private, evidence-aligned fertility risk awareness check..."` description.
3. **Multiple H1s on `/sample-report`:** `11` `<h1>` elements on live `/sample-report` (because `PremiumReportTemplate` renders an `<h1>` per `.report-page`).
4. **Local gaps remaining:**
   - `/`, `/tools`, `/tools/bmi-calculator`, `/blog`, `/sample-report`, `/ivf-clinics`, and `/crm` lack explicit `alternates.canonical` in local metadata when `seo_settings` in Supabase has 0 rows.
   - `/blog?category=...` has no canonical pointing back to `/blog` when `seo_settings` is empty (`src/lib/seo.js` returns `baseMetadata` without `alternates.canonical`).

---

## 3. Hostname & Canonical Findings

Observed HTTP responses:
- `http://sorafertility.com/` → `301` → `https://sorafertility.com/` → **`200`**
- `http://www.sorafertility.com/` → `301` → `https://www.sorafertility.com/` → **`200`**
- `https://sorafertility.com/` → **`200`** (no redirect to `www`)
- `https://www.sorafertility.com/` → **`200`** (no redirect to apex)

**Inconsistency:**
- Live `robots.txt` (`Host: https://sorafertility.com`), live `sitemap.xml`, and local `src/app/robots.js` + `src/app/sitemap.js` use **apex** `https://sorafertility.com`.
- Local SEO pages (`/fertility-assessment`, `/pcos-assessment`, `/tools/period-calculator`, `/tools/ovulation-calculator`, `/tools/due-date-calculator`, `/tools/egg-freezing-planner`) use **`https://www.sorafertility.com/...`** as their canonical URL.
- **Recommendation:** Standardize on `https://www.sorafertility.com` (the project's stated domain), update `robots.js` and `sitemap.js` to `https://www.sorafertility.com`, and configure a single 301 redirect from `sorafertility.com` → `www.sorafertility.com` at the hosting layer.

---

## 4. Sitemap & Robots Findings

- **Live `robots.txt` (`200`):** Allows `/`, `/tools/`, and all 5 calculator paths, and disallows `/api/`, `/superadmin/`, `/crm/`, `/clinic/`, `/widget/`, `/_next/` (note: live `robots.txt` does **not** disallow `/my-journey/`, `/my-account/`, `/checkout`, `/order/`, whereas local `src/app/robots.js` does).
- **Live `sitemap.xml` (`200`, `14` URLs):**
  - **Missing all 5 `/tools/*` calculator pages** (including the 4 recently optimised calculators).
  - **Includes `/clinic` and `/crm`** even though `robots.txt` disallows `/clinic/` and `/crm/`.
- **Local `src/app/sitemap.js`:** Correctly includes all 5 `/tools/*` pages, `/fertility-assessment`, `/pcos-assessment`, `/ivf-clinics`, `/products`, and excludes `/clinic`, `/crm`, `/my-journey`, `/superadmin`. However, it uses `baseUrl = "https://sorafertility.com"` instead of `https://www.sorafertility.com`.

---

## 5. Clinic Route Security & Indexing Findings

- **Live Deployment:** `/clinic`, `/clinic/billing`, `/clinic/settings`, and `/clinic/widget` all return **HTTP `200`** to unauthenticated requests because `src/proxy.js` (which enforces HMAC-signed `CLINIC_SESSION_COOKIE` verification and redirects to `/clinic/login`) is not present on the live deployment. While client-side APIs may gate data, unauthenticated visitors can still load the clinic portal shell routes with `200 OK` and no `noindex` tag.
- **Local Source (`src/proxy.js` + `src/app/clinic/layout.js`):**
  - `src/proxy.js` redirects unauthenticated requests to `/clinic/:path*` (except login/register/password reset) to `/clinic/login`.
  - However, `src/app/clinic/layout.js` is a `"use client"` component and exports **no `robots: { index: false, follow: false }`** metadata (nor do `/clinic/login`, `/clinic/billing`, `/clinic/settings`, `/clinic/widget`). Adding `noindex, nofollow` metadata in a server layout or route layouts is still needed as defence-in-depth.

---

## 6. Homepage, Positioning & Medical Content Review

- **Homepage Positioning:**
  - **Live `/`:** Outdated enterprise CRM messaging (`"SORA brings enterprise-grade CRM software and patient-facing fertility risk tools into one unified platform."`).
  - **Local `/` (`ClientHome.js`):** Consumer-first positioning (fertility journey, PCOS assessment, 7 free calculators, Learning Hub).
  - **Clinic Software Separation:** Local `/ivf-clinics` and `/crm` exist separately; however, `/crm` still has `"Sora CRM — Complete Platform for Modern IVF Clinics"` and lacks a canonical/noindex or consolidation decision relative to `/ivf-clinics`.
- **Medical & Editorial Review:**
  - **Live site** shows `hasForbidden: false` for `"Author / Editor"`, `"SORA Editorial Team"`, `"Pending review"`, and `"Last reviewed"`, **but** live `/tools/egg-freezing-planner` and `/tools/due-date-calculator` still serve the **old un-audited copy** (including `"estimated costs"` in the old Egg Freezing Planner meta description and old `"Egg Freezing Planner™"` / `"SORA Pregnancy Due Date Calculator™"` branding).
  - **Local source** has removed all forbidden editorial metadata blocks (`0` occurrences across `src/`), aligned the Ovulation Calculator to the 6-day fertile window, and completed the Egg Freezing Planner medical wording & PDF/email safety audit.
  - **Remaining local page pending SEO/editorial pass:** `/tools/bmi-calculator` (still has `"Free clinical tool by SORA"` in `layout.js`), and `/sample-report` (uses `"Sora_Premium_Report_Sample.pdf"` and `mockResults` with 11 `<h1>` tags in `PremiumReportTemplate`).

---

## 7. Prioritised Fixes for Implementation (Phase 2)

1. **[P0 — Security & Deployment]** Deploy `restructure/sora-consumer-platform` (after Phase 2 dependency/lint fixes) so `src/proxy.js` protects `/clinic/*` and `/my-journey/*` on live, and add `robots: { index: false, follow: false }` to `/clinic/*`, `/my-account/*`, `/my-journey/*`, `/checkout`, `/order/*`, and `/superadmin/*`.
2. **[P0 — Hostname & Canonicals]** Configure a single 301 redirect (`https://sorafertility.com/*` → `https://www.sorafertility.com/*`) at DNS/Vercel, and update `src/app/robots.js` + `src/app/sitemap.js` `baseUrl` to `https://www.sorafertility.com`.
3. **[P1 — Blog & Missing Canonicals]** Add explicit `alternates.canonical` defaults in `/`, `/tools`, `/blog` (stripping `?category=` query params so `/blog?category=*` canonicalizes to `https://www.sorafertility.com/blog`), `/ivf-clinics`, `/sample-report`, and `/tools/bmi-calculator`.
4. **[P1 — SEO Page 7 & Sample Report]** Complete the SEO/editorial pass for `/tools/bmi-calculator` and fix the multiple `<h1>` tags in `/sample-report` (`PremiumReportTemplate`).
5. **[P2 — `/crm` vs `/ivf-clinics`]** Decide whether `/crm` should 301 redirect to `/ivf-clinics` or remain `noindex` / canonicalized, preventing duplicate B2B clinic pages.
