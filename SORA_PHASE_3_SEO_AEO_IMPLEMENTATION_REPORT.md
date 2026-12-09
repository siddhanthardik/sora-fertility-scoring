# SORA — Phase 3: Website-Wide SEO, AEO & Canonical Implementation Report

**Date:** 2026-12-07  
**Workspace:** `D:\SORA` (`D:\SORA\landing`)  
**Branch:** `restructure/sora-consumer-platform`  
**Preferred Canonical Hostname:** `https://www.sorafertility.com`  
**Scope:** Local implementation and staging/local verification only (no production deploy, no DNS/Cloudflare changes, no git commit/push)

---

## 1. Canonical Hostname Implementation

Standardized all public metadata, canonicals, Open Graph URLs, sitemap URLs, robots directives, and structured data on **`https://www.sorafertility.com`**:
- **`src/app/layout.js`:** Added `metadataBase: new URL("https://www.sorafertility.com")`, `openGraph.url`, `openGraph.siteName`, and `twitter` card metadata.
- **`src/app/page.js`:** Added default `alternates.canonical: "https://www.sorafertility.com"`, `robots: { index: true, follow: true }`, `openGraph.url`, `twitter`, and fallback `WebSite` + `Organization` JSON-LD when `seo_settings` is empty.
- **`src/app/blog/page.js`:** Enforced `alternates.canonical: "https://www.sorafertility.com/blog"` so `?category=*` filters do not create duplicate indexable URLs.
- **`src/app/blog/[slug]/page.js`:** Added `alternates.canonical: "https://www.sorafertility.com/blog/${blog.slug}"`, `robots: { index: true, follow: true }`, and updated `Article` JSON-LD publisher logo URL to `https://www.sorafertility.com/sora-logo.png`.

---

## 2. Files Changed

| File | Action | Summary |
| :--- | :--- | :--- |
| `src/app/layout.js` | Updated | Added `metadataBase`, `openGraph.url`, `siteName`, and `twitter` metadata on `https://www.sorafertility.com`. |
| `src/app/page.js` | Updated | Added canonical URL, `index, follow`, Open Graph/Twitter defaults, and `WebSite` + `Organization` JSON-LD fallback. |
| `src/app/robots.js` | Updated | Switched `Host` and `Sitemap` to `https://www.sorafertility.com`; removed private routes from `Disallow` so crawlers can read server-side `noindex` directives. |
| `src/app/sitemap.js` | Updated | Switched `baseUrl` to `https://www.sorafertility.com`; includes all public consumer pages, `/ivf-clinics`, all 7 tools, `/products`, `/membership`, and published blog slugs; excludes private/legacy routes (`/clinic`, `/superadmin`, `/crm`, `/order`, `/checkout`, `/my-journey`, `/my-account`). |
| `src/app/tools/layout.js` | Created | Added SEO metadata, canonical `https://www.sorafertility.com/tools`, `WebPage` + `BreadcrumbList` JSON-LD. |
| `src/app/about/page.js`, `ivf-clinics/page.js`, `products/page.js`, `membership/page.js` | Updated | Added `alternates.canonical` (`www.sorafertility.com`) and `index, follow` defaults. |
| `src/app/sample-report/layout.js` & `src/app/components/PremiumReportTemplate.js` | Created / Updated | Added `/sample-report` metadata + canonical; changed template header `<h1>` to `<div>` so `/sample-report` has exactly 1 `<h1>`. |
| `src/app/crm/layout.js` | Created | Set `robots: { index: false, follow: false }` and canonical `https://www.sorafertility.com/ivf-clinics`. |
| `src/app/blog/page.js` & `src/app/blog/[slug]/page.js` | Updated | Added explicit `www` canonicals and `index, follow`. |
| `src/app/tools/bmi-calculator/layout.js`, `editorial.module.css`, `page.js`, `public/bmi-hero.jpg` | Updated / Created | Completed Page 7 (BMI Calculator) SEO, editorial content, WHO/ACOG references, and 10 FAQs. |

---

## 3. Homepage Positioning

Confirmed `src/app/ClientHome.js` and `src/app/page.js` present SORA's consumer-first positioning (`"SORA Fertility | Your Reproductive-Health Companion"`): fertility awareness assessments, PCOS screening, 7 free browser-private calculators, and the Learning Hub—with zero clinic CRM sales messaging on `/` (IVF clinic software remains separated on `/ivf-clinics`).

---

## 4. SEO Status of All Seven Tools

| Route | Title | Canonical (`www.sorafertility.com`) | H1 Count | Sitemap | Status |
| :--- | :--- | :--- | :---: | :---: | :--- |
| `/fertility-assessment` | `Free Online Fertility Assessment for Women \| SORA` | `/fertility-assessment` | 1 | Yes | Verified |
| `/pcos-assessment` | `PCOS Symptoms & Risk Assessment – Free Online Tool \| SORA` | `/pcos-assessment` | 1 | Yes | Verified |
| `/tools/period-calculator` | `Period Calculator – Estimate Your Next Period Date \| SORA` | `/tools/period-calculator` | 1 | Yes | Verified |
| `/tools/ovulation-calculator` | `Ovulation Calculator – Estimate Your Fertile Window \| SORA` | `/tools/ovulation-calculator` | 1 | Yes | Verified |
| `/tools/due-date-calculator` | `Pregnancy Due Date Calculator – Estimate Your Due Date \| SORA` | `/tools/due-date-calculator` | 1 | Yes | Verified |
| `/tools/egg-freezing-planner` | `Egg Freezing Planner – Understand Your Options \| SORA` | `/tools/egg-freezing-planner` | 1 | Yes | Verified |
| `/tools/bmi-calculator` | `BMI Fertility Calculator – Understand BMI & Reproductive Health \| SORA` | `/tools/bmi-calculator` | 1 | Yes | **Completed & Verified** |

---

## 5. Sitemap, Robots & Public vs. Private Route Indexing

- **`/robots.txt` (`200`):** Points `Host` and `Sitemap` to `https://www.sorafertility.com/sitemap.xml`; disallows `/api/`, `/widget/`, `/_next/`.
- **`/sitemap.xml` (`200`):** `24` URLs, **`0` non-`www` URLs**, includes all 7 tools, `/fertility-assessment`, `/pcos-assessment`, `/ivf-clinics`, `/products`, `/membership`, `/blog`, and published blog articles.
- **Public routes (`16/16` tested locally):** All returned HTTP `200`, unique `<title>` and `<meta name="description">`, `https://www.sorafertility.com/...` canonicals, `index, follow`, and `1` `<h1>`.
- **Private & application routes:**
  - `/clinic/login`, `/superadmin/login`, `/my-account/login`, `/checkout`, `/order/success`, `/crm`: returned `noindex, nofollow`.
  - `/clinic` and `/my-journey`: returned `307` server-side redirects to `/clinic/login` and `/my-account/login?next=%2Fmy-journey`.

---

## 6. Verification Results

| Check | Command / Scope | Result |
| :--- | :--- | :--- |
| **ESLint** | `npm run lint` | **PASS (exit 0)** — `0` errors (`17` pre-existing warnings) |
| **Unit & Security Tests** | `node --test tests/*.mjs` | **PASS** — `109` passed, `0` failed, `0` skipped across `14` suites |
| **Dependency Audits** | `npm audit` & `npm audit --omit=dev` | **PASS** — `0` vulnerabilities |
| **Production Build** | `npm run build` | **PASS** — Next.js `16.5.0` compiled `128/128` routes cleanly |
| **Page 7 Browser QA** (`http://localhost:3000/tools/bmi-calculator`) | Desktop (`1280×800`) & Mobile (`375×812`) | **PASS** — HTTP `200`, `0` console/page errors, `0` horizontal overflow, `/bmi-hero.jpg` & `/doctors.jpg` loaded (`200`), 0 forbidden editorial strings, Metric (`17.3` Underweight, `22.0` Healthy, `27.5` Overweight, `33.2` Obesity) & Imperial (`22.6` Healthy) verified, empty input blocked by `required`, `10` FAQs present & first expanded cleanly |

---

## 7. Remaining External & Pre-Launch Requirements

1. **Hosting / Edge 301 Redirect:** Configure a single 301 redirect in Vercel/DNS from `https://sorafertility.com/*` → `https://www.sorafertility.com/*` (currently both serve HTTP `200` on live).
2. **Google Search Console:** After deploying `restructure/sora-consumer-platform` to production, verify `https://www.sorafertility.com`, submit `https://www.sorafertility.com/sitemap.xml`, and request re-indexing of `/`, `/tools`, and all 7 tool URLs.
3. **Keyword Research Limitations:** Copy and headings were structured around clear user-intent clusters without external Search Console / paid keyword volume exports; monitor actual impressions and CTR post-launch.
4. **Production Deployment Checklist:**
   - Add production `RESEND_API_KEY`, `CRON_SECRET`, and live Razorpay credentials in Vercel Production Environment Variables.
   - Verify production Supabase (`crxwaihhwcqgxarikyyw`) has all Phase 2–4 SQL migrations applied.
   - Merge `restructure/sora-consumer-platform` → `main` and deploy.
   - Confirm `/clinic` redirects unauthenticated users and `https://sorafertility.com` 301-redirects to `https://www.sorafertility.com`.
