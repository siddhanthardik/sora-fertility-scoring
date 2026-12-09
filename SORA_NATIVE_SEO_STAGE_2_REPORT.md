# SORA Native SEO Command Centre — Stage 2 Report

**Date:** 2026-12-07  
**Branch:** `restructure/sora-consumer-platform`  
**Database Target Verified:** `sora-staging` (`ivkxtuoaxbcerrckbwwt.supabase.co`)  
**Additional Recurring Subscription Cost:** `₹0` (zero OpenSEO, DataForSEO, YepAPI, or paid AI APIs)

---

## 1. Staging Migration Verification

- User executed [phase5_native_seo_command_centre_reconcile.sql](file:///D:/SORA/landing/supabase/phase5_native_seo_command_centre_reconcile.sql) in the Supabase Dashboard SQL Editor on `sora-staging` (`ivkxtuoaxbcerrckbwwt.supabase.co`) with `Success. No rows returned`.
- Post-execution `service_role` checks confirmed all 5 tables (`seo_audit_history`, `seo_keyword_projects`, `seo_content_plans`, `seo_competitors`, `seo_action_log`) are accessible (`0` rows each), while `anon` access remains blocked (`HTTP 401`, `42501`).

---

## 2. Stage 2 Deliverables Implemented

### Backend Libraries (`landing/src/lib/seo-command/`)
- [keywords.js](file:///D:/SORA/landing/src/lib/seo-command/keywords.js) — Free keyword discovery via GSC queries, Google Autocomplete (India), Google Trends daily RSS, rule-based intent classification, topic clustering, and target SORA URL mapping (zero fabricated volume/KD/CPC).
- [competitors.js](file:///D:/SORA/landing/src/lib/seo-command/competitors.js) — Public-page competitor domain validator (`normalizeCompetitorDomain`) and structural crawler (`analyzeCompetitorDomain`) reusing SORA's SSRF-protected crawler.
- [logger.js](file:///D:/SORA/landing/src/lib/seo-command/logger.js) — `getSeoSupabaseClient` and `logSeoAction` with `sanitizeActionDetails` stripping tokens, secrets, emails, phones, and `assessment_answers`.

### Authenticated Superadmin API Routes (`landing/src/app/api/superadmin/seo/`)
Every route enforces `authorizeSuperadminRequest(request)` (and `{ checkOrigin: true }` on all `POST`/`PATCH`/`DELETE` mutations):
- [overview/route.js](file:///D:/SORA/landing/src/app/api/superadmin/seo/overview/route.js) (`GET`)
- [google/auth/route.js](file:///D:/SORA/landing/src/app/api/superadmin/seo/google/auth/route.js) (`GET`)
- [google/callback/route.js](file:///D:/SORA/landing/src/app/api/superadmin/seo/google/callback/route.js) (`GET`)
- [gsc/route.js](file:///D:/SORA/landing/src/app/api/superadmin/seo/gsc/route.js) (`GET`)
- [ga4/route.js](file:///D:/SORA/landing/src/app/api/superadmin/seo/ga4/route.js) (`GET`)
- [crawler/route.js](file:///D:/SORA/landing/src/app/api/superadmin/seo/crawler/route.js) (`GET`, `POST`)
- [keywords/route.js](file:///D:/SORA/landing/src/app/api/superadmin/seo/keywords/route.js) (`GET`, `POST`, `DELETE`)
- [competitors/route.js](file:///D:/SORA/landing/src/app/api/superadmin/seo/competitors/route.js) (`GET`, `POST`, `DELETE`)
- [aeo/route.js](file:///D:/SORA/landing/src/app/api/superadmin/seo/aeo/route.js) (`GET`, `POST`)
- [content-plans/route.js](file:///D:/SORA/landing/src/app/api/superadmin/seo/content-plans/route.js) (`GET`, `POST`, `PATCH`)
- [settings/route.js](file:///D:/SORA/landing/src/app/api/superadmin/seo/settings/route.js) (`GET`)

### Superadmin Dashboard UI
- Updated [superadmin/page.js](file:///D:/SORA/landing/src/app/superadmin/page.js) sidebar with **SEO Command Centre** (`/superadmin/seo`).
- Created [superadmin/seo/page.js](file:///D:/SORA/landing/src/app/superadmin/seo/page.js) & [seo.module.css](file:///D:/SORA/landing/src/app/superadmin/seo/seo.module.css) in SORA Warm Botanical Editorial styling with all 9 sections (Overview, Search Console, GA4, Technical Crawler, Keyword Intelligence, Competitors, AEO Intelligence, Content Planner, SEO Settings), date filters (`7`, `28`, `90`, `custom`), `recharts` line charts, and honest `Unavailable` / `Disconnected` states.

---

## 3. Verification Results (Run After Final Edit)

| Check | Result | Notes |
|---|---|---|
| `node --test tests/*.mjs` | **121 / 121 passed** (14 suites) | Includes `12/12` SEO Command Centre tests (mocked Google APIs & DNS/HTTP) |
| `npm run lint` | **0 errors** | 17 pre-existing warnings in unrelated files; 0 errors/warnings in Stage 2 files |
| `npm audit --omit=dev` | **0 vulnerabilities** | Verified |
| `npm audit` | **0 vulnerabilities** | Verified |
| `npm run build` | **Passed** | Next.js 16.5.0 (Turbopack), 140/140 static pages generated |

---

## 4. Honest Data Availability & Next Manual Steps

- **Live Google Search Console & GA4 APIs:** Remain in honest **`Disconnected`** state until `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `GOOGLE_OAUTH_REFRESH_TOKEN` (or `GOOGLE_SERVICE_ACCOUNT_JSON`), and `GA4_PROPERTY_ID` are configured in `.env.local` / staging environment. Live authenticated Google API calls have **not** been tested yet.
- **Production:** Untouched. No production migrations, deployments, DNS changes, or Git commits/pushes were performed.
