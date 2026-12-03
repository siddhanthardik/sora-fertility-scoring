# SORA — Staging Supabase Live Connection Verification Report

**Branch:** `restructure/sora-consumer-platform`  
**Staging Project:** `sora-staging` (`ivkxtuoaxbcerrckbwwt`)  
**Staging URL:** `https://ivkxtuoaxbcerrckbwwt.supabase.co`  
**Date:** 2026-12-03  

---

## 1. Runtime Environment Verification

- **Launcher (`landing/scripts/start-staging.ps1`):**
  - Clears all Supabase, Razorpay, SMTP, and tracking keys in the PowerShell process (`""`) before parsing `landing/.env.staging.local`.
  - Sets every variable from `landing/.env.staging.local` as a **process-level** environment variable (`[Environment]::SetEnvironmentVariable($key, $val, "Process")`).
  - Validates that both `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_URL` equal `https://ivkxtuoaxbcerrckbwwt.supabase.co` before starting `next dev`.
- **Precedence Over `.env.local`:**
  - Next.js (`@next/env`) logs `- Environments: .env.local` whenever `.env.local` exists on disk, **but** `@next/env` preserves existing `process.env` keys and never overwrites process-level variables. Therefore, the process-level `sora-staging` values set by `start-staging.ps1` take precedence over `.env.local`.
- **Running Local App Check:**
  - Read-only `GET http://localhost:3000/api/commerce/products` returned **HTTP `200`**.

---

## 2. Supabase Project Identity & REST API Connection Result

Read-only `GET https://ivkxtuoaxbcerrckbwwt.supabase.co/rest/v1/` checks (no writes, no migrations, no keys or schemas printed):

| Test | Headers Sent | HTTP Status | Diagnosis / Result |
|---|---|---|---|
| Publishable key (`sb_publishable_...`) | `apikey` only (IPv4) | `401` | Reached approved staging host (`172.64.149.246`). Supabase gateway returned `"Secret API key required — Only secret API keys can be used for this endpoint."` (Supabase restricts `/rest/v1/` OpenAPI root introspection to secret keys). |
| Secret key (`sb_secret_...`) | `apikey` only (IPv4) | **`200`** | **Accepted.** Approved staging REST API reachable and authenticated. |
| Secret key (`sb_secret_...`) | `apikey` + `Authorization: Bearer` (IPv4) | **`200`** | **Accepted.** Approved staging REST API reachable and authenticated. |

### Network / IPv6 Observation
- Default Node.js `fetch` (`undici`) timed out (`UND_ERR_CONNECT_TIMEOUT` at 10s) connecting to `ivkxtuoaxbcerrckbwwt.supabase.co:443`, whereas IPv4 (`curl.exe -4`) connected immediately (`200 OK` via `172.64.149.246`). If local Node.js API routes experience connect timeouts on this Windows host, setting `NODE_OPTIONS=--dns-result-order=ipv4first` before starting Next.js resolves dual-stack IPv6 fallback delays.

---

## 3. Server-Side Secret-Key Compatibility Findings

Inspected without modifying code or running writes:
1. **`landing/src/app/lib/supabaseClient.js` (`@supabase/supabase-js@2.106.2`):** Compatible with `sb_publishable_...` and `sb_secret_...`.
2. **`landing/src/app/lib/clinicRegistry.js` (lines 338–339) & `landing/src/app/api/leads/route.js` (lines 244–245):**
   - Both send `apikey: supabaseServiceRoleKey` **and** `Authorization: Bearer ${supabaseServiceRoleKey}` in direct `fetch` calls to `/rest/v1/...`.
   - Live read-only verification against `https://ivkxtuoaxbcerrckbwwt.supabase.co/rest/v1/` confirmed **`200 OK`** when `sb_secret_...` is sent in both `apikey` and `Authorization: Bearer`. No legacy `service_role` JWT substitution is required for `/rest/v1/`.

---

## 4. Remaining Blockers

1. **Staging Database Migrations:** `sora-staging` has not had SQL migrations applied yet (`phase2_consumer_commerce.sql` and base clinic/blog/SEO tables).
2. **Razorpay Test-Mode Credentials:** `landing/.env.staging.local` still uses `rzp_test_replace_...` placeholders for Razorpay checkout/webhooks.
3. **Local Node.js IPv4 DNS Order (if needed):** If server-side `fetch` calls from `next dev` time out on this machine, launch with `NODE_OPTIONS=--dns-result-order=ipv4first`.
