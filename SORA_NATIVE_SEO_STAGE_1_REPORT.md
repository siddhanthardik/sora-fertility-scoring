# SORA Native SEO Command Centre — Stage 1 Report

**Date:** 2026-12-07  
**Branch:** `restructure/sora-consumer-platform` (preserved existing working-tree changes)  
**Cost Target:** `₹0` additional recurring SEO/API subscription cost (zero OpenSEO, DataForSEO, YepAPI, or paid AI APIs)

---

## 1. Stage 1 Deliverables Created

### Open-Source Dependency
- Installed **`cheerio@1.2.0`** (`MIT` licence) in `landing/package.json` (`--save-exact`).
- `npm audit --omit=dev` and `npm audit` both report **`0 vulnerabilities`**.

### Backend Modules (`landing/src/lib/seo-command/`)
1. **`google-auth.js`**
   - Server-side only (`typeof window !== "undefined"` guard).
   - Minimum read-only scopes: `https://www.googleapis.com/auth/webmasters.readonly` and `https://www.googleapis.com/auth/analytics.readonly`.
   - Supports OAuth 2.0 (HMAC-SHA256 signed state tokens, timing-safe comparison, code exchange, refresh token) and RS256 Service Account JWT signing via Node `crypto`.
   - `getGoogleConnectionStatus()` reports honest `disconnected` state and missing env var names without ever exposing tokens or secrets.
   - `sanitizeGoogleError()` redacts `ya29.*` access tokens, `1//*` refresh tokens, and PEM private keys.
2. **`gsc-client.js`**
   - Integrates with Google Search Console REST API (`https://www.googleapis.com/webmasters/v3`).
   - `listSearchConsoleSites()` detects verified `www` (`https://www.sorafertility.com/`) vs apex (`https://sorafertility.com/` / `sc-domain:sorafertility.com`) properties.
   - `getSearchConsoleDashboardData()` supports `7`, `28`, `90` days and custom date ranges, previous-period comparison, top queries, top pages, country/device breakdown, high-impression/low-CTR queries, and pages losing clicks.
   - Returns honest `disconnected` / `error` states when credentials are missing or API errors occur.
3. **`ga4-client.js`**
   - Integrates with Google Analytics Data API v1beta (`https://analyticsdata.googleapis.com/v1beta`).
   - Enforces `assertNonPhiGa4Request()` privacy guardrail blocking sensitive fertility/assessment/health fields (`assessment_answers`, `pcos_result`, `amh`, `diagnosis`, `symptom`, `email`, `phone`).
   - Queries aggregate `Organic Search` sessions, total users, engagement rate, average session duration, key events, landing pages, traffic sources, devices, and countries.
   - Returns honest `disconnected` state when OAuth/Service Account or `GA4_PROPERTY_ID` is not configured.
4. **`crawler.js`**
   - Uses `cheerio@1.2.0` (`MIT`) and Node `dns.promises.lookup`.
   - **SSRF & DNS Rebinding Protection:** `isPrivateOrReservedIp()` blocks loopback, RFC 1918, link-local (`169.254.0.0/16`), CGNAT (`100.64.0.0/10`), multicast/reserved IPv4, IPv6 ULA/link-local/loopback, and IPv4-mapped IPv6 (`::ffff:...`). `assertSafePublicUrl()` validates protocol, embedded credentials, approved hostnames, private route exclusions, and DNS resolution before every fetch.
   - **Manual Redirect Validation:** `safeFetchWithRedirects()` uses `redirect: "manual"` and re-validates every `Location` hop.
   - **Scope & Rate Limits:** Excludes `/superadmin`, `/clinic`, `/order`, `/checkout`, `/my-journey`, `/my-account`, `/widget`, `/crm`, `/api`, `/_next`, respects `robots.txt` (`Allow` / `Disallow`), and enforces conservative crawl delays (`delayMs`) and page caps (`maxPages`).
   - **Checks:** HTTP status, redirects, missing/duplicate titles, missing/duplicate descriptions, missing canonicals, H1 count & heading hierarchy, meta/header robots & indexability, sitemap inclusion, broken internal links, missing image alt text, optional bounded image status check, orphan pages, thin content (`< 300` words), duplicate content hashes, and JSON-LD validity.
5. **`aeo-analyzer.js`**
   - Runs 100% locally on public HTML via `cheerio` (zero external API calls, zero health/patient data sent externally).
   - Evaluates 10 heuristics (early answer, question headings, concise definitions, lists/tables, medical limitations disclaimer, authoritative references, JSON-LD, internal linking, content completeness, SORA entity consistency) and includes the explicit disclaimer: *"AEO readiness score is an editorial heuristic and does not predict or guarantee AI search citations."*

### Database Migration File (NOT Executed)
- Created `landing/supabase/phase5_native_seo_command_centre.sql` defining `seo_audit_history`, `seo_keyword_projects`, `seo_content_plans`, `seo_competitors`, and `seo_action_log` with RLS enabled and `REVOKE ALL ... FROM anon, authenticated` (`service_role` only). **Not executed against any database.**

---

## 2. Verification Results (Run After Final Edit)

| Check | Result | Notes |
|---|---|---|
| `node --test tests/seo-command-centre.test.mjs` | **9 / 9 passed** | Mocked Google OAuth/GSC/GA4 responses, mocked DNS/HTTP for SSRF/DNS-rebinding/redirect/crawler/AEO tests |
| `node --test tests/*.mjs` | **118 / 118 passed** (14 suites) | Zero failures, zero skipped |
| `npm run lint` | **0 errors** | 17 pre-existing warnings in unrelated files; 0 in new files |
| `npm audit --omit=dev` | **0 vulnerabilities** | Verified after `cheerio@1.2.0` install |
| `npm audit` | **0 vulnerabilities** | Verified after `cheerio@1.2.0` install |
| `npm run build` | **Passed** | Next.js 16.5.0 (Turbopack), 128/128 static pages generated |

---

## 3. Not Verified / Pending Manual Configuration

- **Live Google Search Console & GA4 API calls:** **Not verified** because `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `GOOGLE_OAUTH_REFRESH_TOKEN` (or `GOOGLE_SERVICE_ACCOUNT_JSON`), and `GA4_PROPERTY_ID` are not configured in `landing/.env.local`. All Google API tests used mocked HTTP responses.
- **Database Migration Execution:** `landing/supabase/phase5_native_seo_command_centre.sql` has **not** been applied to staging or production Supabase.
- **Superadmin UI & API Routes:** Intentionally deferred to Stage 2 per Stage 1 boundaries.
