# SORA — Native SEO Command Centre: Stage 1 Final Review & Database Safety Verification

**Date:** 2026-12-07  
**Git Branch:** `restructure/sora-consumer-platform`  
**Mode:** **READ-ONLY VERIFICATION & MIGRATION HARDENING** (zero SQL executed, zero Supabase modifications, zero Stage 2 code written, zero credential/Git/deployment changes)

---

## 1. Supabase Target & Migration Status

### Environment & Target Distinction
- **Active `.env.local` Target:** `ivkxtuoaxbcerrckbwwt.supabase.co` (**`sora-staging`** — Staging database, `SUPABASE_SERVICE_ROLE_KEY` configured).
- **Active `.env.staging.local` Target:** `ivkxtuoaxbcerrckbwwt.supabase.co` (**`sora-staging`** — Staging database).
- **Production Target (NOT active in `.env.local`):** `crxwaihhwcqgxarikyyw.supabase.co` (referenced only in `.env.example` and stale `.env.local.bak-20261206-160451`; not queried or touched).

### Read-Only Table Existence Check (`sora-staging` / `ivkxtuoaxbcerrckbwwt.supabase.co`)
Using read-only `HEAD` queries via `@supabase/supabase-js` (`service_role`):
- `seo_audit_history`: **EXISTS** (`0` rows)
- `seo_keyword_projects`: **EXISTS** (`0` rows)
- `seo_content_plans`: **EXISTS** (`0` rows)
- `seo_competitors`: **EXISTS** (`0` rows)
- `seo_action_log`: **EXISTS** (`0` rows)
- `seo_settings` (existing baseline): **EXISTS** (`0` rows)
- `blog_posts` (existing baseline): **EXISTS** (`3` rows)

**Finding:** All 5 proposed tables already exist in **`sora-staging`** (`ivkxtuoaxbcerrckbwwt.supabase.co`) with 0 rows. Whether they exist in production (`crxwaihhwcqgxarikyyw.supabase.co`) is **unverified** (production was not accessed).

---

## 2. Migration Review & Corrected File (`phase5_native_seo_command_centre_v2.sql`)

Original [phase5_native_seo_command_centre.sql](file:///D:/SORA/landing/supabase/phase5_native_seo_command_centre.sql) was preserved untouched for comparison.  
Created [phase5_native_seo_command_centre_v2.sql](file:///D:/SORA/landing/supabase/phase5_native_seo_command_centre_v2.sql) (NOT executed) with the following corrections:

1. **Explicit `service_role` Privileges & `PUBLIC` Revocation:** Added `REVOKE ALL ... FROM PUBLIC, anon, authenticated;` and explicit `GRANT ALL ON ... TO service_role;` on all 5 tables.
2. **Keyword Uniqueness & Bounds:** Added functional unique index `idx_seo_keyword_projects_keyword_norm` on `LOWER(TRIM(keyword))` plus non-empty/length/metric bounds (`CHECK (gsc_ctr >= 0 AND gsc_ctr <= 1)`).
3. **Secret & PII Protection in `seo_action_log`:** Added `CHECK` constraint blocking JSONB keys matching `access_token`, `refresh_token`, `client_secret`, `private_key`, `password`, `email`, `phone`, `assessment_answers`, plus a 64 KB `details` size cap and `actor_verified_by` column.
4. **Audit Snapshot Size & Retention Controls:** Added `pages_crawled <= 150`, `octet_length(pages_data::text) <= 2097152` (2 MB cap), and `expires_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '90 days')` with `idx_seo_audit_history_expires_at`.
5. **Editorial Approval State Machine:** Added `seo_enforce_content_plan_transition()` trigger blocking direct inserts as `approved`/`published`, requiring `reviewed_by` for `reviewed`, requiring `reviewed -> approved` with `approved_by` + `approved_at`, and blocking `published` unless previously `approved`.
6. **Reliable `updated_at` Handling:** Added `seo_set_updated_at()` `BEFORE UPDATE` triggers on `seo_keyword_projects`, `seo_content_plans`, and `seo_competitors`.
7. **Server-Verified Actor Identity & Domain Constraints:** Added `actor_verified_by` (`'superadmin_session'`) on audit/content/action tables and strict hostname regex + `.local`/`.internal`/`.localhost`/`.arpa` rejection on `seo_competitors.domain`.
8. **Documented Rollback SQL:** Included commented-out rollback `DROP TRIGGER` / `DROP FUNCTION` / `DROP TABLE` statements at the end of the file.

---

## 3. Backend Source-Code Security Review

Inspected [google-auth.js](file:///D:/SORA/landing/src/lib/seo-command/google-auth.js), [gsc-client.js](file:///D:/SORA/landing/src/lib/seo-command/gsc-client.js), [ga4-client.js](file:///D:/SORA/landing/src/lib/seo-command/ga4-client.js), [crawler.js](file:///D:/SORA/landing/src/lib/seo-command/crawler.js), and [aeo-analyzer.js](file:///D:/SORA/landing/src/lib/seo-command/aeo-analyzer.js):

1. **OAuth State Binding & One-Time Use (`google-auth.js`):**
   - *Verified:* HMAC-SHA256 signed `{ nonce, exp }`, timing-safe comparison, expiry validation, minimum read-only scopes (`webmasters.readonly`, `analytics.readonly`).
   - *Gap to harden before Stage 2:* `createOAuthStateToken` / `verifyOAuthStateToken` does not yet bind the state to a Superadmin session hash or consume the `nonce` server-side as one-time use (the HTTP `/google/auth` and `/google/callback` routes are Stage 2).
2. **Token & Credential Protection (`google-auth.js`):**
   - *Verified:* `getGoogleConnectionStatus` returns booleans and missing env var names only; `sanitizeGoogleError` redacts `ya29.*`, `1//*`, and PEM private keys.
   - *Gap to harden:* Add in-memory short-lived access-token caching (avoiding unnecessary token exchanges) and extend `sanitizeGoogleError` to redact `client_secret` query/body strings if echoed.
3. **Service Account JWT Validation (`google-auth.js`):**
   - *Verified:* RS256 JWT assertion signed with Node `crypto.createSign("RSA-SHA256")` and validated `client_email` + `private_key` presence.
4. **DNS Rebinding & Redirect Handling (`crawler.js`):**
   - *Verified:* `assertSafePublicUrl` resolves DNS via `dns.promises.lookup(..., { all: true })` and rejects if any IP is private/reserved; `safeFetchWithRedirects` uses `redirect: "manual"` and re-validates every redirect hop (max 5 hops).
   - *Residual Risk:* Standard `fetch()` performs its own DNS lookup at TCP connect time; pinning the validated IP via a custom `undici` `Agent` dispatcher is recommended for complete TOCTOU DNS-rebinding elimination.
5. **IPv4, IPv6 & Mapped IPv6 Blocking (`crawler.js`):**
   - *Verified:* Blocks IPv4 loopback, RFC 1918, link-local (`169.254.0.0/16`), CGNAT (`100.64.0.0/10`), multicast/reserved, IPv6 `::`, `::1`, `fc00::/7`, `fe80::/10`, `ff00::/8`, and `::ffff:` IPv4-mapped IPv6 (both dotted and hex).
   - *Gap to harden:* Explicitly block NAT64 (`64:ff9b::/96`), Teredo (`2001::/32`), and 6to4 (`2002::/16`) transition ranges.
6. **Crawl Response Size & `robots.txt` (`crawler.js`):**
   - *Verified:* `timeoutMs = 10000`, `maxPages` cap (`150`), `delayMs` rate limit (`350ms`), private route exclusion (`/superadmin`, `/clinic`, `/order`, `/checkout`, `/my-journey`, `/my-account`, `/widget`, `/crm`, `/api`, `/_next`), and `User-agent: *` `Allow`/`Disallow` parsing.
   - *Gap to harden:* `response.text()` currently has no streaming byte-size cap (recommend 2 MB HTML / 5 MB sitemap cap), and `parseRobotsTxt` does not yet evaluate `*` / `$` wildcards or crawler-specific `User-agent` sections.
7. **GA4 Non-PHI Restrictions (`ga4-client.js`):**
   - *Verified:* `assertNonPhiGa4Request` blocks sensitive terms in dimensions/metrics and queries aggregate `Organic Search` metrics only.
   - *Gap to harden:* Extend `assertNonPhiGa4Request` to also inspect `dimensionFilter` values if custom event filtering is added in Stage 2.

---

## 4. Remaining Blockers & Recommended Next Steps

1. **Blockers:**
   - Google OAuth 2.0 / Service Account credentials and `GA4_PROPERTY_ID` are not configured in `landing/.env.local`; live Google API calls remain unverified.
   - `phase5_native_seo_command_centre_v2.sql` has not been reviewed/applied to `sora-staging` (and production `crxwaihhwcqgxarikyyw.supabase.co` status is unverified).
2. **Recommended Next Steps (upon your approval):**
   - Review and approve applying `phase5_native_seo_command_centre_v2.sql` to `sora-staging` (`ivkxtuoaxbcerrckbwwt.supabase.co`) to add the hardened constraints, triggers, and `service_role` grants to the existing staging tables.
   - Harden the Stage 1 gaps noted above (response byte-size cap, NAT64/6to4/Teredo IPv6 ranges, OAuth session-bound state + one-time nonce) alongside **Stage 2** API routes and `/superadmin/seo` UI.
