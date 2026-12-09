# SORA — Phase 8C.1: Safe Staging Migration Plan

**Target Staging Supabase Project:** `sora-staging` (`https://ivkxtuoaxbcerrckbwwt.supabase.co`, ref `ivkxtuoaxbcerrckbwwt`)  
**Prepared:** 2026-12-06  
**Status:** Preparation Only — **No SQL Executed** (awaiting explicit approval)

---

## 1. API-to-Schema Drift Resolved

Inspection of `src/app/lib/clinicRegistry.js`, `/api/clinics/forgot-password`, `/api/clinics/reset-password`, `/api/clinics/register`, `/api/clinics/login`, `/api/clinic/settings`, `/api/clinic/widget`, and `/api/clinic/leads` revealed the following columns referenced by application code that were missing from `clinic_registry.sql` / `phase2_schema.sql`:

| Table | Missing Column in Original SQL | Data Type & Default | Referencing Code | Included in Proposed Migration |
| --- | --- | --- | --- | --- |
| `public.clinic_registry` | `reset_token` | `TEXT NULL` (partial index where `NOT NULL`) | `/api/clinics/forgot-password`, `/api/clinics/reset-password` | `01_clinic_registry_and_auth.sql` |
| `public.clinic_registry` | `reset_token_expires` | `TIMESTAMPTZ NULL` | `/api/clinics/forgot-password`, `/api/clinics/reset-password` | `01_clinic_registry_and_auth.sql` |
| `public.clinic_registry` | `report_settings` | `JSONB NOT NULL DEFAULT '{"allowPremium": true, "whiteLabel": false, "customLogoUrl": null, "forceReportType": "user_choice"}'::jsonb` | `src/app/lib/clinicRegistry.js` (`toDbClinic`, `fromDbClinic`) | `03_packages_and_clinic_configuration.sql` |

Additionally, `01_clinic_registry_and_auth.sql` adds a case-insensitive unique index on `lower(owner_email)` (`clinic_registry_owner_email_lower_uidx`) to match `.eq("owner_email", email.toLowerCase())` lookups in `/api/clinics/register` and `/api/clinics/login`.

---

## 2. Independent Migration Groups (`landing/supabase/staging-prep/`)

1. **Group A — [01_clinic_registry_and_auth.sql](file:///d:/SORA/landing/supabase/staging-prep/01_clinic_registry_and_auth.sql):** `public.clinic_registry` core table, auth columns (`password_hash`, `widget_token`, `reset_token`, `reset_token_expires`), indexes, RLS, `set_clinic_registry_updated_at()`, `increment_clinic_assessment(text)`.
2. **Group B — [02_assessments_and_sora_settings.sql](file:///d:/SORA/landing/supabase/staging-prep/02_assessments_and_sora_settings.sql):** `public.assessments` (FK -> `clinic_registry(clinic_id)`), `public.sora_settings` with RLS and `widgetHostUrl` seed (`ON CONFLICT DO NOTHING`).
3. **Group C — [03_packages_and_clinic_configuration.sql](file:///d:/SORA/landing/supabase/staging-prep/03_packages_and_clinic_configuration.sql):** `clinic_registry` configuration columns (`feature_toggles`, `widget_config`, `report_settings`) and `public.sora_packages` with `starter` / `growth` / `enterprise` seeds (`ON CONFLICT DO NOTHING`).
4. **Group D — [04_storage_buckets_and_policies.sql](file:///d:/SORA/landing/supabase/staging-prep/04_storage_buckets_and_policies.sql):** `logos` (`public = true`) and `reports` (`public = false`) storage buckets + public `SELECT` policy for `logos` only.
5. **Group E — [05_cms_blog_and_seo.sql](file:///d:/SORA/landing/supabase/staging-prep/05_cms_blog_and_seo.sql):** `public.seo_settings`, `public.blog_posts`, and `blog_images` (`public = true`) storage bucket.
6. **Group F — [06_leads_subscribers_and_analytics.sql](file:///d:/SORA/landing/supabase/staging-prep/06_leads_subscribers_and_analytics.sql):** `public.leads`, `public.subscribers`, and `public.sora_events` with RLS enabled and server-side-only access.

---

## 3. Application API Compatibility Matrix

| Table / Bucket | Migration | Consuming Routes & Modules | Access Pattern | Staging Status Before Plan |
| --- | --- | --- | --- | --- |
| `public.clinic_registry` | Group A + C | `clinicRegistry.js`, `/api/clinics/*`, `/api/clinic/*`, `/api/assess`, `/api/billing/razorpay/*`, `/api/superadmin/clinics*` | Service-role only | Missing |
| `public.assessments` | Group B | `/api/assess`, `/api/cron/reset-usage` | Service-role only | Missing |
| `public.sora_settings` | Group B | `/api/superadmin/plan-limits` | Service-role only | Missing |
| `public.sora_packages` | Group C | `/api/packages`, `/api/superadmin/packages*` | Public `SELECT`; service-role writes | Missing |
| `logos` bucket | Group D | Clinic white-label logo URLs | Public `SELECT`; service-role writes | Missing |
| `reports` bucket | Group D | Private assessment PDFs | Service-role / signed URLs only | Missing |
| `public.seo_settings` | Group E | `lib/seo.js`, `/api/superadmin/seo` | Public `SELECT`; service-role writes | Missing |
| `public.blog_posts` | Group E | `/blog`, `/blog/[slug]`, `/api/superadmin/blogs` | Public `SELECT` where `published = true`; service-role writes | Missing |
| `blog_images` bucket | Group E | `/api/superadmin/upload` | Public `SELECT`; service-role writes | Missing |
| `public.leads` | Group F | `/api/book-appointment`, `/api/clinic/leads`, `/api/superadmin/leads` | Service-role only | Missing |
| `public.subscribers` | Group F | `/api/subscribe`, `/api/superadmin/subscribers` | Service-role only | Missing |
| `public.sora_events` | Group F | `/api/analytics/track`, `/api/superadmin/analytics` | Service-role only | Missing |
| `consumer_*` (16 tables + 2 buckets) | Already applied | `/api/commerce/*`, `/api/my-journey/*`, `/api/membership/*`, `/api/superadmin/memberships/*` | **Untouched** | Ready |

---

## 4. Security & RLS Review

| Object | RLS Enabled | Public (`anon` / `authenticated`) Access | Service-Role Required | Patient PHI Protection |
| --- | --- | --- | --- | --- |
| `public.clinic_registry` | Yes | **None** | Yes (writes & reads) | Protects `password_hash`, `reset_token`, `widget_token`, emails |
| `public.assessments` | Yes | **None** | Yes | Patient scores, BMI, emails, phones, payloads fully private |
| `public.sora_settings` | Yes | **None** | Yes | Internal platform configuration only |
| `public.sora_packages` | Yes | `SELECT` only (`USING (true)`) | Yes (writes) | Non-sensitive public pricing tiers only |
| `public.seo_settings` | Yes | `SELECT` only (`USING (true)`) | Yes (writes) | Public page SEO metadata only |
| `public.blog_posts` | Yes | `SELECT` where `published = true` | Yes (writes & drafts) | Drafts remain hidden from public |
| `public.leads` | Yes | **None** | Yes | Patient names, emails, phones, triage, notes private |
| `public.subscribers` | Yes | **None** | Yes | Subscriber emails private |
| `public.sora_events` | Yes | **None** | Yes | Event logs private |
| `logos` & `blog_images` buckets | `storage.objects` RLS | `SELECT` (`bucket_id IN ('logos','blog_images')`) | Yes (upload/delete) | No patient files |
| `reports` bucket | `storage.objects` RLS | **None** | Yes (upload/signed download/delete) | Patient PDFs private |

---

## 5. Dependencies, Idempotency, Seed Data & Rollback Limitations

- **Execution Dependency Order:**
  1. `01_clinic_registry_and_auth.sql` (no dependencies)
  2. `02_assessments_and_sora_settings.sql` (depends on `01` for `assessments.clinic_id` FK)
  3. `03_packages_and_clinic_configuration.sql` (depends on `01` for `ALTER TABLE public.clinic_registry`)
  4. `04_storage_buckets_and_policies.sql` (independent; recommended after `01`–`03`)
  5. `05_cms_blog_and_seo.sql` (independent)
  6. `06_leads_subscribers_and_analytics.sql` (independent; `leads.clinic_id` stored as `TEXT`)
- **Idempotency & Data Safety:** All scripts use `CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`, `ON CONFLICT DO NOTHING`, and `DROP POLICY IF EXISTS` + `CREATE POLICY`. Zero `DROP TABLE`, `TRUNCATE`, or `DELETE` statements exist, and none of the 16 existing consumer/membership tables are touched.
- **Seed Data Needed for Staging Verification (after approval):**
  - 1 test clinic in `public.clinic_registry` (or registered via `/clinic/register`) with `allowed_domains: ["localhost"]` and `status = 'active'`.
  - 1–2 test `leads` rows linked to that test `clinic_id` for `/clinic` Leads Dashboard verification.
  - Optional: 1 published `consumer_products` row for `/products/[slug]` & `/checkout` UI testing (without activating Razorpay).
- **Rollback Limitations:**
  - `ON CONFLICT DO NOTHING` inserts (`sora_settings`, `sora_packages`, `storage.buckets`) are non-destructive; rolling back newly created tables requires explicit manual `DROP TABLE` in reverse dependency order (`06`, `05`, `04`, `03`, `02`, `01`), and storage buckets cannot be dropped via SQL if objects exist inside them until emptied first.
