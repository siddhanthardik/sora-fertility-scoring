# SORA — Phase 8C: Clinic & Commerce Database Readiness Audit

**Staging Supabase Project:** `sora-staging` (`https://ivkxtuoaxbcerrckbwwt.supabase.co`, ref `ivkxtuoaxbcerrckbwwt`)  
**Audit Date:** 2026-12-06  
**Audit Mode:** Strictly Read-Only (zero SQL writes, zero migrations applied, zero schema/RLS changes)

---

## 1. Executive Summary

- **Consumer Commerce (`phase2_consumer_commerce.sql`):** **100% READY** on `ivkxtuoaxbcerrckbwwt`. All 7 tables (`consumer_products`, `consumer_orders`, `consumer_order_items`, `consumer_payments`, `consumer_entitlements`, `consumer_access_tokens`, `consumer_webhook_events`) and the private `consumer-products` bucket already exist. Only optional test product seed data is missing (`0` rows).
- **Consumer Journey (`phase3_consumer_journey.sql`) & Memberships (`phase4_memberships.sql`):** **100% READY** on `ivkxtuoaxbcerrckbwwt`. All 6 consumer tables (`consumer_profiles`, `cycle_records`, `daily_journal_entries`, `medication_records`, `health_documents`, `consumer_appointments`), 3 membership tables (`membership_plans` with 2 rows, `user_memberships`, `membership_events`), and the `consumer-health-docs` bucket exist.
- **Clinic B2B, Assessments, Packages & Settings (`clinic_registry.sql`, `phase2_schema.sql`, `phase3_schema.sql`):** **NOT APPLIED** on `ivkxtuoaxbcerrckbwwt`. `clinic_registry`, `assessments`, `sora_settings`, `sora_packages`, and storage buckets `logos` / `reports` are missing.
- **CMS, SEO & Analytics Tables (`seo_settings`, `blog_posts`, `leads`, `subscribers`, `sora_events`):** **MISSING** on `ivkxtuoaxbcerrckbwwt` and have **no SQL migration file** in `landing/supabase/`.
- **API-to-SQL Schema Drift Found:** `clinicRegistry.js` and `/api/clinics/forgot-password` / `/api/clinics/reset-password` read/write `report_settings`, `reset_token`, and `reset_token_expires` on `public.clinic_registry`, which are **not** included in `clinic_registry.sql` or `phase2_schema.sql`.

---

## 2. Table-by-Table & Bucket Readiness (`ivkxtuoaxbcerrckbwwt`)

### A. Consumer Commerce (`landing/supabase/phase2_consumer_commerce.sql`)
| Object | Type | Status on Staging | Row Count | Notes |
| --- | --- | --- | --- | --- |
| `public.consumer_products` | Table | EXISTS | 0 | RLS enabled; public `SELECT` for `status = 'published'` |
| `public.consumer_orders` | Table | EXISTS | 0 | RLS enabled; service-role mediated |
| `public.consumer_order_items` | Table | EXISTS | 0 | RLS enabled; FK to `consumer_orders`, `consumer_products` |
| `public.consumer_payments` | Table | EXISTS | 0 | RLS enabled; service-role mediated |
| `public.consumer_entitlements` | Table | EXISTS | 0 | RLS enabled; service-role mediated |
| `public.consumer_access_tokens` | Table | EXISTS | 0 | RLS enabled; stores `token_hash` only |
| `public.consumer_webhook_events` | Table | EXISTS | 0 | RLS enabled; idempotency log |
| `consumer-products` | Bucket | EXISTS | — | `public = false` |

### B. Consumer Journey & Memberships (`phase3_consumer_journey.sql`, `phase4_memberships.sql`)
| Object | Type | Status on Staging | Row Count | Notes |
| --- | --- | --- | --- | --- |
| `public.consumer_profiles` | Table | EXISTS | 2 | Matches 2 confirmed `auth.users` |
| `public.cycle_records` | Table | EXISTS | 1 | `auth.uid() = user_id` RLS |
| `public.daily_journal_entries` | Table | EXISTS | 0 | `auth.uid() = user_id` RLS |
| `public.medication_records` | Table | EXISTS | 0 | `auth.uid() = user_id` RLS |
| `public.health_documents` | Table | EXISTS | 0 | `auth.uid() = user_id` RLS |
| `public.consumer_appointments` | Table | EXISTS | 0 | `auth.uid() = user_id` RLS |
| `public.membership_plans` | Table | EXISTS | 2 | `SORA Free Account`, `SORA+ Membership` |
| `public.user_memberships` | Table | EXISTS | 0 | Read-only consumer RLS |
| `public.membership_events` | Table | EXISTS | 0 | Audit log |
| `consumer-health-docs` | Bucket | EXISTS | — | `public = false` |

### C. Clinic B2B, Assessments, Packages & Settings (`clinic_registry.sql`, `phase2_schema.sql`, `phase3_schema.sql`)
| Object | Source SQL | Status on Staging | Impact |
| --- | --- | --- | --- |
| `public.clinic_registry` | `clinic_registry.sql` + `phase2_schema.sql` | **MISSING** | `/clinic/*` login/register/settings/widget and `/superadmin` clinic CRUD fall back or fail |
| `public.assessments` | `phase2_schema.sql` | **MISSING** | `/clinic` leads dashboard and `/api/assess` clinic persistence unavailable |
| `public.sora_settings` | `phase3_schema.sql` | **MISSING** | `/api/superadmin/plan-limits` global `widgetHostUrl` missing |
| `public.sora_packages` | `phase3_schema.sql` | **MISSING** | `/clinic/billing` and `/api/packages` return empty/fallback |
| `logos` | `phase2_schema.sql` | **MISSING** | Clinic white-label logo upload unavailable |
| `reports` | `phase2_schema.sql` | **MISSING** | Private assessment PDF storage bucket missing |

### D. Unmigrated CMS / Leads / Analytics Tables Referenced by APIs
| Object | Referencing Code | Status on Staging | Notes |
| --- | --- | --- | --- |
| `public.seo_settings` | `/api/superadmin/seo`, `lib/seo.js` | **MISSING** | No SQL file in `landing/supabase/` |
| `public.blog_posts` | `/api/superadmin/blogs`, `/blog`, `/blog/[slug]` | **MISSING** | No SQL file in `landing/supabase/` |
| `public.leads` | `/api/leads`, `/api/superadmin/leads` | **MISSING** | No SQL file in `landing/supabase/` |
| `public.subscribers` | `/api/subscribe`, `/api/superadmin/subscribers` | **MISSING** | No SQL file in `landing/supabase/` |
| `public.sora_events` | `/api/analytics/track`, `/api/superadmin/analytics` | **MISSING** | No SQL file in `landing/supabase/` |
| `blog_images` | `/api/superadmin/upload` | **MISSING** | Storage bucket not present |

---

## 3. API-to-Schema Alignment Findings

1. **`public.clinic_registry` missing columns in SQL files:**
   - `src/app/lib/clinicRegistry.js` reads/writes `report_settings` (`jsonb`).
   - `src/app/api/clinics/forgot-password/route.js` and `src/app/api/clinics/reset-password/route.js` read/write `reset_token` (`text`) and `reset_token_expires` (`timestamptz`).
   - Neither `clinic_registry.sql` nor `phase2_schema.sql` creates these 3 columns. They must be added via `ALTER TABLE public.clinic_registry ADD COLUMN IF NOT EXISTS ...`.
2. **Naming note:** `clinic_registry` is the actual table name used by all code (not `clinics`), and `sora_settings` / `sora_packages` are the actual table names (not `app_settings` / `packages`).

---

## 4. Risks & Security Assessment

- **Conflict with Existing Consumer/Membership Data:** **None.** `clinic_registry`, `assessments`, `sora_settings`, and `sora_packages` are completely isolated from `consumer_profiles`, `cycle_records`, `membership_plans`, and `user_memberships` (zero overlapping tables or foreign keys).
- **RLS Safety:**
  - `clinic_registry` and `assessments` have `ENABLE ROW LEVEL SECURITY` with no `anon` or `authenticated` policies; all access is server-side via `SUPABASE_SERVICE_ROLE_KEY` after verifying `httpOnly` `clinic_session` or `sora_superadmin` cookies.
  - `sora_packages` has public `SELECT` (`USING (true)`), which is safe for public pricing tiers; writes require `SUPABASE_SERVICE_ROLE_KEY` via Superadmin routes.
  - `sora_settings` should have RLS enabled with **no** public `SELECT` policy (server-side service role only).
- **Storage Buckets:** `reports` and `consumer-products` must remain `public = false`; `logos` is `public = true` for clinic branding.

---

## 5. Exact SQL Proposed for Staging (`ivkxtuoaxbcerrckbwwt`)

> **Do not run without explicit approval.** Execute in the exact dependency order below:

### Step 1 — Run `landing/supabase/clinic_registry.sql`
Creates `public.clinic_registry`, indexes, RLS, `set_clinic_registry_updated_at()`, and `increment_clinic_assessment(text)`.

### Step 2 — Run `landing/supabase/phase2_schema.sql`
Alters `public.clinic_registry` (`password_hash`, `widget_token`, `feature_toggles`, `widget_config`), creates `public.assessments` (FK -> `clinic_registry.clinic_id`), enables RLS, and creates `logos` (public) & `reports` (private) buckets.

### Step 3 — Patch `public.clinic_registry` for API parity
```sql
ALTER TABLE public.clinic_registry
  ADD COLUMN IF NOT EXISTS report_settings jsonb NOT NULL DEFAULT '{"allowPremium": true, "whiteLabel": false, "customLogoUrl": null, "forceReportType": "user_choice"}'::jsonb,
  ADD COLUMN IF NOT EXISTS reset_token text,
  ADD COLUMN IF NOT EXISTS reset_token_expires timestamptz;

CREATE INDEX IF NOT EXISTS clinic_registry_reset_token_idx
  ON public.clinic_registry (reset_token)
  WHERE reset_token IS NOT NULL;
```

### Step 4 — Run `landing/supabase/phase3_schema.sql`
Creates `public.sora_settings` (with `widgetHostUrl` seed) and `public.sora_packages` (with `starter`, `growth`, `enterprise` seeds). Also recommended to enable RLS on `sora_settings`:
```sql
ALTER TABLE public.sora_settings ENABLE ROW LEVEL SECURITY;
```

### Step 5 — Refresh PostgREST Schema Cache
```sql
NOTIFY pgrst, 'reload schema';
```

*(Note: `phase2_consumer_commerce.sql` is **already applied** on `ivkxtuoaxbcerrckbwwt` and does not need to be re-run.)*

---

## 6. Required Test Data (After Schema Approval)

1. **Clinic Portal Testing (`/clinic`, `/clinic/widget`, `/clinic/billing`, `/clinic/settings`, `/widget`):**
   - Seed 1 staging test clinic in `public.clinic_registry` (or register via `/clinic/register` once `clinic_registry` exists) with a `bcrypt` `password_hash`, `widget_token`, `allowed_domains: ["localhost"]`, and `status: 'active'`.
   - Optionally seed 1–2 test rows in `public.assessments` linked to that test `clinic_id` so `/clinic` Leads Dashboard renders populated rows.
2. **Digital Commerce Testing (`/products`, `/products/[slug]`, `/checkout`):**
   - Optionally seed 1 published test product in `public.consumer_products` (`status = 'published'`) if testing `/products/[slug]` and `/checkout` without activating live Razorpay payments.
3. **Consumer My Journey Testing (`/my-journey/*`):**
   - Provision or confirm credentials for a staging consumer test account in `auth.users` on `ivkxtuoaxbcerrckbwwt`.

---

## 7. Recommended Execution Sequence (Pending Approval)

1. **Approve & Apply** Steps 1–5 SQL above on `sora-staging` (`ivkxtuoaxbcerrckbwwt`).
2. **Verify** via read-only `SELECT` checks that `clinic_registry` (including `report_settings`, `reset_token`, `reset_token_expires`), `assessments`, `sora_settings`, `sora_packages`, and buckets `logos`/`reports` exist.
3. **Seed/Register** one staging clinic test account (and verify `/clinic`, `/clinic/widget`, `/clinic/billing`, `/clinic/settings`, `/clinic/reset-password`, and `/widget` in browser).
4. **Verify** `/my-journey/*` (9 routes) in browser once staging consumer test credentials are provided/confirmed.
5. **Run** final `node --test tests/*.mjs` and `npm run build`.
