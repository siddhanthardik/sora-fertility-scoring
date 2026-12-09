# SORA Native SEO Command Centre — Full Implementation Report

**Date:** 2026-12-07  
**Project Root:** `D:\SORA`  
**Application:** `D:\SORA\landing` (`Next.js 16.5.0`, `React 19.2.4`)  
**Branch:** `restructure/sora-consumer-platform`

---

## 1. Architecture
A zero-subscription (`₹0` additional recurring SEO/AI API cost) native SEO & AEO Command Centre integrated into SORA's private Superadmin portal (`/superadmin/seo`), backed by official Google APIs (OAuth 2.0 / Service Account), a SORA-owned `cheerio` technical & competitor crawler, a local AEO heuristic analyzer, and `sora-staging` Supabase persistence (`service_role` only).

## 2. Modules Implemented
- **A. SEO Overview:** Real GSC/GA4 metrics (or explicit `Unavailable` when disconnected), 7/28/90/custom date filters, `recharts` trend chart, indexable page count, latest audit, content plans, and recent action log.
- **B. Google Search Console:** Property detection (`www` vs apex), queries, pages, country/device breakdown, high-impression/low-CTR queries, and pages losing clicks.
- **C. Google Analytics 4:** Non-PHI organic sessions, users, engagement, key events, landing pages, sources, devices, and countries.
- **D. Native Technical SEO Crawler:** Manual-only `cheerio` crawler starting from `sitemap.xml`, respecting `robots.txt` (`Allow`/`Disallow` wildcards), excluding private routes, enforcing SSRF/DNS-rebinding IP pinning, streaming size limits, and rate limits.
- **E. Keyword Intelligence:** Free discovery from GSC queries, Google Autocomplete (India), Google Trends RSS, and manual keywords with rule-based intent & cluster inference (no fabricated search volume, CPC, or KD).
- **F. Competitor Intelligence:** Public-page structural comparison for admin-added domains (no fabricated traffic/rankings/backlinks).
- **G. AEO Intelligence:** Local HTML heuristic scorer targeting SORA's 7 initial SEO/AEO routes with explicit non-prediction disclaimer.
- **H. Content Planner:** Human-gated workflow (`idea` → `planned` → `drafted` → `reviewed` → `approved` → `published`) enforced by DB triggers and API checks.
- **I. SEO Settings:** Canonical hostname, sitemap/robots status, Google connection state, OAuth connect trigger, crawler limits, competitor count, and last audit timestamp.

## 3. Google Integrations & Actual Data Availability
- **OAuth 2.0 & Service Account Auth:** Implemented server-side in [google-auth.js](file:///D:/SORA/landing/src/lib/seo-command/google-auth.js) with minimum read-only scopes (`webmasters.readonly`, `analytics.readonly`).
- **Missing Manual Configuration:** `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `GOOGLE_OAUTH_REFRESH_TOKEN` (or `GOOGLE_SERVICE_ACCOUNT_JSON`), and `GA4_PROPERTY_ID` are not configured in `landing/.env.local`. Live authenticated requests to Google APIs have **not** yet been tested.

## 4. Open-Source Packages & Licences
- **`cheerio@1.2.0`** — `MIT` licence (`0` vulnerabilities in `npm audit` and `npm audit --omit=dev`).
- **`recharts@^3.8.1`** & **`lucide-react@^1.17.0`** — already installed in `landing/package.json`.

## 5. Database Changes
- Applied [phase5_native_seo_command_centre_reconcile.sql](file:///D:/SORA/landing/supabase/phase5_native_seo_command_centre_reconcile.sql) to **`sora-staging` (`ivkxtuoaxbcerrckbwwt.supabase.co`)** only.
- Tables: `seo_audit_history`, `seo_keyword_projects`, `seo_content_plans`, `seo_competitors`, `seo_action_log` (all with RLS enabled, `anon`/`authenticated` revoked, `service_role` granted).
- Production (`crxwaihhwcqgxarikyyw.supabase.co`) was **not** modified.

## 6. Files Changed / Created
- **Libraries:** `src/lib/seo-command/{google-auth,gsc-client,ga4-client,crawler,aeo-analyzer,keywords,competitors,logger}.js`
- **API Routes:** `src/app/api/superadmin/seo/{overview,gsc,ga4,crawler,keywords,competitors,aeo,content-plans,settings}/route.js` and `src/app/api/superadmin/seo/google/{auth,callback}/route.js`
- **UI:** `src/app/superadmin/page.js` (sidebar link), `src/app/superadmin/seo/{page.js,seo.module.css}`
- **SQL:** `supabase/{phase5_native_seo_command_centre,phase5_native_seo_command_centre_v2,phase5_native_seo_command_centre_reconcile}.sql`
- **Tests:** `tests/seo-command-centre.test.mjs`

## 7. Authentication & Security
- All `/api/superadmin/seo/*` routes enforce `authorizeSuperadminRequest(request)` and `{ checkOrigin: true }` on mutations.
- Crawler enforces SSRF IPv4/IPv6/transition range blocking, `undici` IP pinning, manual redirect validation, `2 MB` streaming body cap, `robots.txt`, and private-route exclusion.
- GA4 client blocks sensitive health/assessment terms in dimensions, metrics, `dimensionFilter`, and `metricFilter`.
- `seo_action_log` strips tokens, secrets, emails, phones, and `assessment_answers`.

## 8. Test Results (After Final Edit)
- `node --test tests/*.mjs`: **121 / 121 passed** (`0` failed, `0` skipped)
- `npm run lint`: **0 errors** (17 pre-existing warnings in unrelated files)
- `npm audit --omit=dev` & `npm audit`: **0 vulnerabilities**
- `npm run build`: **Passed** (`140/140` static pages generated)

## 9. Ongoing External Costs & Limitations
- **Ongoing SEO/API subscription cost:** **₹0**.
- **Limitations of free keyword & competitor data:** No paid search volume, CPC, keyword difficulty, competitor traffic estimates, or competitor backlink indexes. Keyword intent/clusters and AEO scores are rule-based editorial heuristics.
