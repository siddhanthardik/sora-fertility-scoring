# SORA — Phase 8C.2: Staging SQL Execution Checklist

**Target Project:** `sora-staging` (`https://ivkxtuoaxbcerrckbwwt.supabase.co`, ref `ivkxtuoaxbcerrckbwwt`)  
**Review Date:** 2026-12-06  
**Status:** Reviewed & Ready for Explicit Approval — **Do Not Execute Without Approval**

---

## 1. Pre-Migration Safety Review Findings

### SQL Correctness & Idempotency
- **Passed:** All 6 files (`01`–`06`) use `CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`, `ON CONFLICT DO NOTHING`, and `DROP POLICY IF EXISTS` + `CREATE POLICY`.
- **No Destructive Statements:** Zero `DROP TABLE`, `TRUNCATE`, or `DELETE` statements.
- **Function Hardening Applied:** Added `SET search_path = public` to `public.set_clinic_registry_updated_at()` in `01_clinic_registry_and_auth.sql` (matching `increment_clinic_assessment(text)` which already uses `SECURITY DEFINER SET search_path = public`).

### Security & Exposure Review
- **RLS Coverage:** Enabled on all 9 proposed tables (`clinic_registry`, `assessments`, `sora_settings`, `sora_packages`, `seo_settings`, `blog_posts`, `leads`, `subscribers`, `sora_events`) and `storage.objects` policies.
- **Patient PHI & Credentials:** `clinic_registry`, `assessments`, `sora_settings`, `leads`, `subscribers`, `sora_events`, and the `reports` bucket have **zero** `anon` or `authenticated` policies.
- **API Credential Hygiene:** Confirmed `fromDbClinic()`, `/api/clinics/login`, `/api/clinic/settings`, and `/api/clinic/widget` never serialize `password_hash`, `reset_token`, or `reset_token_expires` in JSON responses.
- **Service-Role Isolation:** Verified `SUPABASE_SERVICE_ROLE_KEY` is used exclusively in server-side routes/modules (`src/app/api/*`, `src/app/lib/*`, `src/lib/seo.js`, SSR pages), never in `"use client"` components.

### Existing Staging Data Isolation (Confirmed Untouched)
None of the 6 scripts reference or alter: `consumer_profiles`, `cycle_records`, `daily_journal_entries`, `medication_records`, `health_documents`, `consumer_appointments`, `membership_plans`, `user_memberships`, `membership_events`, `consumer_products`, `consumer_orders`, `consumer_order_items`, `consumer_payments`, `consumer_entitlements`, `consumer_access_tokens`, `consumer_webhook_events`, `consumer-products` bucket, or `consumer-health-docs` bucket.

---

## 2. Pre-Migration Checks (Before Running Batch 1)

1. Confirm target Supabase project ref is **`ivkxtuoaxbcerrckbwwt`** (`sora-staging`) — never production.
2. Confirm `consumer_profiles` (`2` rows), `cycle_records` (`1` row), and `membership_plans` (`2` rows) row counts before execution.
3. Confirm `landing/.env.local` points to `https://ivkxtuoaxbcerrckbwwt.supabase.co`.

---

## 3. Exact Execution Order

### Batch 1 — Clinic Registry, Assessments, Settings, Packages & Storage (Migrations A–D)
Execute in this exact order:
1. [01_clinic_registry_and_auth.sql](file:///d:/SORA/landing/supabase/staging-prep/01_clinic_registry_and_auth.sql)
2. [02_assessments_and_sora_settings.sql](file:///d:/SORA/landing/supabase/staging-prep/02_assessments_and_sora_settings.sql) *(depends on `01` for `assessments.clinic_id` FK)*
3. [03_packages_and_clinic_configuration.sql](file:///d:/SORA/landing/supabase/staging-prep/03_packages_and_clinic_configuration.sql) *(depends on `01` for `ALTER TABLE public.clinic_registry`)*
4. [04_storage_buckets_and_policies.sql](file:///d:/SORA/landing/supabase/staging-prep/04_storage_buckets_and_policies.sql)

### Batch 2 — CMS, SEO, Leads, Subscribers & Analytics (Migrations E–F)
Execute after Batch 1 verification passes:
5. [05_cms_blog_and_seo.sql](file:///d:/SORA/landing/supabase/staging-prep/05_cms_blog_and_seo.sql)
6. [06_leads_subscribers_and_analytics.sql](file:///d:/SORA/landing/supabase/staging-prep/06_leads_subscribers_and_analytics.sql)

---

## 4. Post-Migration Verification Queries (Read-Only)

```sql
-- 1. Verify all 9 tables exist with RLS enabled
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN (
    'clinic_registry', 'assessments', 'sora_settings', 'sora_packages',
    'seo_settings', 'blog_posts', 'leads', 'subscribers', 'sora_events'
  )
ORDER BY tablename;

-- 2. Verify clinic_registry includes API-parity columns
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'clinic_registry'
  AND column_name IN ('password_hash', 'widget_token', 'reset_token', 'reset_token_expires', 'feature_toggles', 'widget_config', 'report_settings')
ORDER BY column_name;

-- 3. Verify seeded sora_packages & sora_settings
SELECT id, name, price_inr, assessment_limit FROM public.sora_packages ORDER BY price_inr;
SELECT key, value FROM public.sora_settings;

-- 4. Verify storage buckets
SELECT id, name, public FROM storage.buckets
WHERE id IN ('logos', 'reports', 'blog_images', 'consumer-products', 'consumer-health-docs')
ORDER BY id;

-- 5. Verify existing consumer & membership tables remain intact
SELECT
  (SELECT count(*) FROM public.consumer_profiles) AS consumer_profiles,
  (SELECT count(*) FROM public.cycle_records) AS cycle_records,
  (SELECT count(*) FROM public.membership_plans) AS membership_plans;
```

---

## 5. Rollback Procedure & Limitations

- **Database Objects:** Reverse-order cleanup if ever needed on staging:
  - Batch 2: `DROP TABLE IF EXISTS public.sora_events, public.subscribers, public.leads, public.blog_posts, public.seo_settings;`
  - Batch 1: `DROP TABLE IF EXISTS public.assessments, public.sora_packages, public.sora_settings, public.clinic_registry;` and `DROP FUNCTION IF EXISTS public.increment_clinic_assessment(TEXT), public.set_clinic_registry_updated_at();`
- **Limitations:**
  - Storage buckets (`logos`, `reports`, `blog_images`) cannot be deleted while files remain inside them; empty bucket objects via Storage API before removing bucket rows.
  - Any clinic/assessment rows created during staging testing will be lost if `DROP TABLE` is executed.

---

## 6. Remaining Blockers Before Full End-to-End Acceptance

1. Explicit user approval to execute **Batch 1 (A–D)** and **Batch 2 (E–F)** on `ivkxtuoaxbcerrckbwwt`.
2. Staging clinic test account (seeded or registered via `/clinic/register` after Batch 1) to verify `/clinic`, `/clinic/widget`, `/clinic/billing`, `/clinic/settings`, and `/clinic/reset-password`.
3. Staging consumer test account credentials (to verify the 9 `/my-journey*` routes on `ivkxtuoaxbcerrckbwwt`).
