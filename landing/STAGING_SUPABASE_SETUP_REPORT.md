# SORA — Staging Supabase Connection Preparation Report

**Branch:** `restructure/sora-consumer-platform`  
**Staging Project Name:** `sora-staging`  
**Staging Project ID:** `ivkxtuoaxbcerrckbwwt`  
**Staging Project URL:** `https://ivkxtuoaxbcerrckbwwt.supabase.co`  
**Date:** 2026-12-03  

---

## 1. Existing Supabase Architecture

### Client Initialization
1. **Shared Client Module (`landing/src/app/lib/supabaseClient.js`):**
   - **`supabase` (Anon / Public Client):** Initialized with `NEXT_PUBLIC_SUPABASE_URL || SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Currently not imported in client-side browser bundles (consumer auth is deferred to Phase 3).
   - **`supabaseAdmin` (Admin / Service-Role Client):** Initialized server-side with `SUPABASE_SERVICE_ROLE_KEY` (`autoRefreshToken: false`, `persistSession: false`), bypassing Row Level Security (RLS). Used by `/api/assess`, `/api/clinic/*`, `/api/clinics/*`, `/api/book-appointment`, `/api/cron/reset-usage`, `/api/billing/razorpay/*`, `/api/superadmin/leads`, `settingsRegistry.js`, and Phase 2 `src/lib/commerce/*`.
2. **Direct REST Fetch Client (`clinicRegistry.js` & `api/leads/route.js`):**
   - Queries `${SUPABASE_URL}/rest/v1/...` directly using `SUPABASE_SERVICE_ROLE_KEY` in `apikey` and `Authorization: Bearer ...` headers.
3. **Per-Route `createClient(...)` Calls:**
   - Used in `src/app/page.js`, `src/app/sitemap.js`, `src/app/blog/page.js`, `src/app/blog/[slug]/page.js`, `src/lib/seo.js`, `src/app/api/analytics/track/route.js`, `src/app/api/subscribe/route.js`, and `src/app/api/superadmin/*` (`analytics`, `blogs`, `seo`, `subscribers`, `upload`) with `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY || NEXT_PUBLIC_SUPABASE_ANON_KEY`.

### Authentication Configuration
- **Supabase Auth (`supabase.auth`):** Not currently active.
- **Clinic Auth:** Custom `bcryptjs` password verification + HMAC-signed `sora_clinic_session` cookie against `clinic_registry`.
- **Superadmin Auth:** Password/session cookie verified against `SORA_SUPERADMIN_PASSWORD` and `SORA_SUPERADMIN_SESSION_SECRET`.
- **Consumer Auth:** Planned for Phase 3 (`consumer_orders.user_id` and `consumer_entitlements.user_id` are nullable placeholders).

### Storage Configuration
- `logos` (public bucket): Clinic/admin uploads via `api/superadmin/upload/route.js`.
- `reports` (private bucket): Clinic assessment PDFs via `api/assess/route.js` (signed URLs).
- `consumer-products` (private bucket, defined in `supabase/phase2_consumer_commerce.sql`): Paid digital guides via `api/commerce/fulfillment/[orderRef]/route.js` (300s signed URLs).

---

## 2. Required Staging Environment Variables

> **Note:** All 4 primary Supabase variables must be set to the `sora-staging` project values so that neither `supabaseClient.js`, `clinicRegistry.js`, nor per-route `createClient()` calls fall back to production or mismatched projects.

| Variable name | Purpose | Browser or server | Separate staging value needed? |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Staging Supabase project URL (`https://ivkxtuoaxbcerrckbwwt.supabase.co`) used by SSR pages, `seo.js`, `blog`, `sitemap.js`, and `supabaseClient.js` | Browser-safe (currently server-used) | **Yes** — set to `https://ivkxtuoaxbcerrckbwwt.supabase.co` |
| `SUPABASE_URL` | Staging Supabase project URL used by `clinicRegistry.js`, `api/leads/route.js`, and fallback in `supabaseClient.js` | Server only | **Yes** — set to `https://ivkxtuoaxbcerrckbwwt.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public anon key for `sora-staging` (`supabase` client & fallback reads) | Browser-safe (subject to RLS) | **Yes** — use `sora-staging` anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Admin service-role key for `sora-staging` (`supabaseAdmin`, REST calls, storage signed URLs) | **Server only** (never expose to browser) | **Yes** — use `sora-staging` service-role key |
| `SUPABASE_CLINICS_TABLE` | Optional table override in `clinicRegistry.js` (defaults to `clinic_registry`) | Server only | No (keep default `clinic_registry`) |

### Can the current app run safely against staging?
**Yes**, provided **both** `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_URL` (plus both staging keys) are overridden in the process environment when launching locally, and Razorpay/SMTP keys remain test-mode/non-production. Because `landing/.env.local` is untouched, production/existing local configuration remains intact.

---

## 3. Safe Staging Configuration & Launch Method

### `.gitignore` Verification
- `landing/.gitignore` (line 34) ignores `.env*`, which automatically excludes `.env.local`, `.env.staging.local`, and any other `.env.*` file from Git commits.

### Recommended Isolation Approach (Do Not Overwrite `.env.local`)
In Next.js, `.env.local` takes precedence over `.env`, **but process environment variables take precedence over `.env.local`**. Therefore, the safest way to run against `sora-staging` without modifying `.env.local` is:

1. Create an ignored file `landing/.env.staging.local` (never committed):

```env
NEXT_PUBLIC_SUPABASE_URL=https://ivkxtuoaxbcerrckbwwt.supabase.co
SUPABASE_URL=https://ivkxtuoaxbcerrckbwwt.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<paste-sora-staging-anon-key>
SUPABASE_SERVICE_ROLE_KEY=<paste-sora-staging-service-role-key>
```

2. Launch Next.js from PowerShell in `d:\SORA` by loading `landing/.env.staging.local` into the **current PowerShell process only** before running `npm --prefix landing run dev` (or `build` / `start`):

```powershell
Get-Content landing\.env.staging.local | ForEach-Object {
  if ($_ -match '^\s*([A-Za-z0-9_]+)=(.*)$') {
    [Environment]::SetEnvironmentVariable($matches[1], $matches[2].Trim(), 'Process')
  }
}
npm --prefix landing run dev
```

This guarantees:
- `.env.local` is never modified or overwritten.
- `sora-staging` credentials exist only in the temporary terminal process.
- Service-role keys are never placed in `NEXT_PUBLIC_*` variables.

---

## 4. Production Isolation Safeguards & Additional Setup

1. **Never** place `SUPABASE_SERVICE_ROLE_KEY` in any `NEXT_PUBLIC_*` variable.
2. **Never** run `landing/supabase/*.sql` against production during staging tests.
3. Before testing dynamic pages (`/blog`, `/clinic/*`, `/products`, `/checkout`, `/api/assess`) against `sora-staging`, the base clinic/blog/SEO schema (`clinic_registry.sql`, `phase2_schema.sql`, `phase3_schema.sql`, `supabase_migrations.sql`) and `phase2_consumer_commerce.sql` will need to be applied **only to `sora-staging`** (when ready and explicitly approved).
4. Ensure `NEXT_PUBLIC_RAZORPAY_KEY_ID`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` are **test-mode** Razorpay keys when running against staging.
