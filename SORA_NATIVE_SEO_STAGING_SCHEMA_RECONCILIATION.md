# SORA — Staging Database Schema Reconciliation & Stage 1 Security Hardening Report

**Date:** 2026-12-07  
**Branch:** `restructure/sora-consumer-platform`  
**Target Inspected (Read-Only):** `ivkxtuoaxbcerrckbwwt.supabase.co` (**`sora-staging`**)  
**Restrictions Honoured:** Zero SQL executed, zero database modifications, zero Stage 2 dashboard/API code written, zero credential/Git/deployment changes.

---

## 1. Actual `sora-staging` Schema vs. `v1` and `v2` Migrations

Inspected via read-only PostgREST OpenAPI metadata (`GET /rest/v1/` with `service_role`) and read-only `anon` HTTP access checks (`GET /rest/v1/<table>?select=id&limit=1`).

### Column & Default Comparison
- **`seo_audit_history` (0 rows):** Actual columns match **`v2`** (`13` columns including `actor_verified_by` default `'superadmin_session'` and `expires_at` default `(now() + '90 days'::interval)`). `v1` lacked `actor_verified_by` and `expires_at`.
- **`seo_keyword_projects` (0 rows):** Actual columns match both `v1` and `v2` (`15` columns).
- **`seo_content_plans` (0 rows):** Actual columns match **`v2`** (`17` columns including `actor_verified_by` default `'superadmin_session'`). `v1` lacked `actor_verified_by`.
- **`seo_competitors` (0 rows):** Actual columns match both `v1` and `v2` (`9` columns).
- **`seo_action_log` (0 rows):** Actual columns match **`v2`** (`8` columns including `actor_verified_by` default `'superadmin_session'`). `v1` lacked `actor_verified_by`.

### Access & RLS Verification
- **`anon` key (`GET /rest/v1/seo_*`):** All 5 tables returned **HTTP `401`** (`code: "42501"`, permission denied for `anon`).
- **`service_role` key (`HEAD /rest/v1/seo_*`):** All 5 tables returned **HTTP `200`** (`0` rows).
- **What could NOT be inspected via PostgREST OpenAPI without executing SQL / direct `psql`:** PostgreSQL internal `CHECK` constraint expressions, `pg_indexes` definitions, `pg_trigger` / `pg_proc` bodies, and `pg_policies` rows.

---

## 2. Reconciliation Migration (`phase5_native_seo_command_centre_reconcile.sql`)

Created [phase5_native_seo_command_centre_reconcile.sql](file:///D:/SORA/landing/supabase/phase5_native_seo_command_centre_reconcile.sql) (**NOT executed**).

Because `sora-staging` already has the `v2` columns (`actor_verified_by`, `expires_at`) but internal constraints/triggers/grants could not be verified without `psql`/SQL access, the reconciliation migration:
- Preserves all existing tables and rows (no `DROP TABLE`, no `TRUNCATE`).
- Uses `CREATE OR REPLACE FUNCTION` for `seo_set_updated_at()` and `seo_enforce_content_plan_transition()`.
- Uses `ALTER TABLE IF EXISTS ... ADD COLUMN IF NOT EXISTS` (no-op on `sora-staging`).
- Wraps hardened `CHECK` constraints in `DO $$ IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = ...) ... END $$;` blocks so they are safely added only if missing.
- Idempotently recreates `BEFORE UPDATE` and editorial state-transition triggers (`DROP TRIGGER IF EXISTS ... CREATE TRIGGER`).
- Explicitly enforces `ENABLE ROW LEVEL SECURITY`, `REVOKE ALL ... FROM PUBLIC, anon, authenticated`, and `GRANT ALL ... TO service_role`.
- Documents a non-destructive rollback plan in comments.

---

## 3. Stage 1 Security Gaps Closed & Verified

1. **OAuth State Session Binding & One-Time Nonce (`google-auth.js`):**
   - `createOAuthStateToken` now embeds `sid` (SHA-256 hash of `sessionToken`).
   - `verifyOAuthStateToken` verifies `sid` match, expiry, HMAC-SHA256 signature, and rejects replay via `consumedOAuthNonces` one-time nonce tracking.
   - `sanitizeGoogleError` now also redacts `client_secret=...` strings.
2. **Crawler Streaming Response Size Limit (`crawler.js`):**
   - Added `readResponseTextWithLimit` enforcing `Content-Length` and streaming chunk byte limits (`2 MB` HTML default, `5 MB` sitemap, `512 KB` `robots.txt`).
3. **IPv4, IPv6 & Transition Address Blocking (`crawler.js`):**
   - Extended `isPrivateOrReservedIp` to block NAT64 (`64:ff9b::/96`), Teredo (`2001::/32`), 6to4 (`2002::/16`), discard-only (`100::/64`), documentation (`2001:db8::/32`), and benchmarking (`2001:2::/48`) ranges in addition to IPv4/IPv6/IPv4-mapped IPv6 private ranges.
4. **Validated IP Pinning (`crawler.js`):**
   - `assertSafePublicUrl` now returns `{ url, resolvedRecords }`.
   - `safeFetchWithRedirects` pins the validated IP on default `fetch` calls using an `undici` `Agent` custom `lookup` dispatcher, closing the DNS-rebinding TOCTOU window.
5. **Complete `robots.txt` Handling (`crawler.js`):**
   - `parseRobotsTxt` prefers `User-agent: SORA-Native-SEO-Crawler` rules when present and falls back to `User-agent: *`.
   - `isAllowedByRobots` evaluates `*` wildcards and `$` end anchors with longest-match precedence (`Allow` wins on ties).
6. **GA4 `dimensionFilter` & `metricFilter` PHI Guardrail (`ga4-client.js`):**
   - `assertNonPhiGa4Request` now recursively inspects all strings inside `dimensionFilter` and `metricFilter` as well as `dimensions` and `metrics`.

---

## 4. Test & Lint Results (Run After Final Edit)

- `node --test tests/seo-command-centre.test.mjs`: **9 / 9 passed** (mocked Google APIs, mocked DNS/HTTP, streaming body limit, IPv6 transition ranges, session-bound OAuth state + replay rejection, GA4 filter PHI checks, `robots.txt` wildcards).
- `node --test tests/*.mjs`: **118 / 118 passed** across 14 suites (`0` failed, `0` skipped).
- `npm run lint`: **0 errors** (17 pre-existing warnings in unrelated files; 0 in SEO Command Centre files).

---

## 5. Remaining Risks & Next Steps

- **In-memory OAuth Nonce Store:** `consumedOAuthNonces` is process-local; in multi-instance serverless deployments, Stage 2 should back one-time nonces with a short-lived signed/DB nonce or HttpOnly cookie clearing on callback.
- **Unverified Internal Postgres Catalog State:** Triggers, `CHECK` constraints, and `pg_policies` on `sora-staging` could not be read via PostgREST OpenAPI without SQL execution; running `phase5_native_seo_command_centre_reconcile.sql` (upon approval) will guarantee exact parity.
- **Live Google Credentials:** `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_OAUTH_REFRESH_TOKEN` / `GOOGLE_SERVICE_ACCOUNT_JSON`, and `GA4_PROPERTY_ID` remain unconfigured in `landing/.env.local`.
