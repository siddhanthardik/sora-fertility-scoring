# SORA — Safe Staging Environment Setup & Validation Report

**Branch:** `restructure/sora-consumer-platform`  
**Staging Project:** `sora-staging` (`ivkxtuoaxbcerrckbwwt`)  
**Staging URL:** `https://ivkxtuoaxbcerrckbwwt.supabase.co`  
**Date:** 2026-12-03  

---

## 1. Environment File Validation Results

Validated `landing/.env.staging.local` and `landing/.env.staging.local.example` without printing or exposing secret values:

| Check | Result |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` equals `https://ivkxtuoaxbcerrckbwwt.supabase.co` | **PASS** |
| `SUPABASE_URL` equals `https://ivkxtuoaxbcerrckbwwt.supabase.co` | **PASS** |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` non-empty & non-placeholder (`sb_publishable_...`) | **PASS** |
| `SUPABASE_SERVICE_ROLE_KEY` non-empty & non-placeholder (`sb_secret_...`) | **PASS** |
| Production project URL (`crxwaihhwcqgxarikyyw`) absent | **PASS** |
| Zero secrets (`sb_secret_*`, `rzp_live_*`) exposed in `NEXT_PUBLIC_*` variables | **PASS** |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` / `RAZORPAY_KEY_ID` use `rzp_test_*` prefix | **PASS** *(currently placeholder `rzp_test_replace_...`)* |
| Outgoing email (`SMTP_USER`) disabled in staging | **PASS** |
| `landing/.env.staging.local.example` contains placeholders only | **PASS** |
| `landing/.env.staging.local` ignored by Git (`landing/.gitignore:36:.env.staging.*`) | **PASS** |
| Zero staging credentials staged or committed in Git | **PASS** |

---

## 2. Supabase Key Compatibility (`@supabase/supabase-js` v`2.106.2`)

Installed SDK: `@supabase/supabase-js@2.106.2` (`landing/node_modules/@supabase/supabase-js/package.json`).

- **`supabaseClient.js` (`supabase` & `supabaseAdmin`):** Compatible with `sb_publishable_...` and `sb_secret_...` keys via `@supabase/supabase-js@2.106.2`.
- **Per-Route `createClient()` Calls (`page.js`, `sitemap.js`, `blog/*`, `seo.js`, `analytics/track`, `subscribe`, `superadmin/*`):** Compatible with `sb_publishable_...` and `sb_secret_...` via `@supabase/supabase-js@2.106.2`.
- **Storage Signed URLs (`supabaseAdmin.storage.from(...).createSignedUrl(...)`):** Compatible when initialized with `sb_secret_...` via `@supabase/supabase-js@2.106.2`.
- **Direct REST API Calls (`clinicRegistry.js` & `api/leads/route.js`) — Compatibility Watchpoint:**
  - `clinicRegistry.js:338-339` and `api/leads/route.js:244-245` manually send **both** `apikey: supabaseServiceRoleKey` and `Authorization: Bearer ${supabaseServiceRoleKey}` to `/rest/v1/...`.
  - Depending on Supabase API Gateway / PostgREST behavior for `sb_secret_...` keys, passing a non-JWT `sb_secret_...` in `Authorization: Bearer` on raw `fetch` requests can trigger a `401` unless `Authorization` is omitted (relying on `apikey` alone) or a legacy `service_role` JWT is used. **Action:** Verify `/api/leads` and `clinicRegistry.js` during the first staging smoke test; do not modify keys silently.

---

## 3. Staging Launcher (`landing/scripts/start-staging.ps1`)

The PowerShell launcher:
- Parses `landing/.env.staging.local` safely (supports comments, blank lines, `export`, and quoted values).
- Clears all Supabase, Razorpay, SMTP, and tracking keys in the process environment before loading `.env.staging.local` so values from `.env.local` are never inherited.
- Aborts if `NEXT_PUBLIC_SUPABASE_URL` or `SUPABASE_URL` does not match `https://ivkxtuoaxbcerrckbwwt.supabase.co`.
- Aborts if `rzp_live_*` is detected and warns if `rzp_test_*` keys are still placeholders.
- Disables outgoing email unless staging SMTP credentials are explicitly configured.
- Never prints secret values.

---

## 4. Remaining External Requirements & Blockers

1. **Razorpay Test-Mode Credentials (Checkout Blocker):** `NEXT_PUBLIC_RAZORPAY_KEY_ID`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` in `landing/.env.staging.local` still contain `rzp_test_replace_...` placeholders. Real `rzp_test_*` credentials are required before testing live Razorpay checkout modals or webhooks against staging.
2. **Staging Database Migrations (DB Blocker for Dynamic Routes):** `sora-staging` has not yet had SQL migrations applied. `landing/supabase/phase2_consumer_commerce.sql` (and base tables `clinic_registry.sql`, `phase2_schema.sql`, `phase3_schema.sql`, `supabase_migrations.sql` if testing blogs/SEO/clinic CRM) must be applied to `sora-staging` before testing DB-backed routes.
3. **Optional Staging SMTP:** Outgoing email is intentionally disabled until staging sandbox SMTP credentials are configured.

---

## 5. Exact Command to Start Staging (After Approval)

From `d:\SORA`:

```powershell
powershell -ExecutionPolicy Bypass -File .\landing\scripts\start-staging.ps1
```
