# SORA — Phase 8C.3: Missing Tables & Schema Verification Report

**Target Staging Supabase Project:** `sora-staging` (`https://ivkxtuoaxbcerrckbwwt.supabase.co`, ref `ivkxtuoaxbcerrckbwwt`)  
**Audit Date:** 2026-12-06  
**Audit Mode:** Strictly Read-Only (zero SQL writes, zero schema/policy changes)

---

## 1. Root Cause: Why `public.feature_toggles` and `public.widget_config` Do Not Exist as Tables

- **They are JSONB columns on `public.clinic_registry`, NOT standalone tables.**
- Both [phase2_schema.sql](file:///d:/SORA/landing/supabase/phase2_schema.sql) and [03_packages_and_clinic_configuration.sql](file:///d:/SORA/landing/supabase/staging-prep/03_packages_and_clinic_configuration.sql) define `feature_toggles` and `widget_config` via:
  ```sql
  ALTER TABLE public.clinic_registry
    ADD COLUMN IF NOT EXISTS feature_toggles JSONB NOT NULL DEFAULT '{"whiteLabeling": false, "customWebhooks": false, "csvExport": false}'::jsonb,
    ADD COLUMN IF NOT EXISTS widget_config JSONB NOT NULL DEFAULT '{"primaryColor": "#000000", "buttonText": "Start Assessment"}'::jsonb,
    ADD COLUMN IF NOT EXISTS report_settings JSONB NOT NULL DEFAULT '{"allowPremium": true, "whiteLabel": false, "customLogoUrl": null, "forceReportType": "user_choice"}'::jsonb;
  ```
- **Migration 03 did NOT partially execute:** `sora_packages` (`3` seeded rows: `starter`, `growth`, `enterprise`) and all 3 `clinic_registry` JSONB columns (`feature_toggles`, `widget_config`, `report_settings`) exist on `ivkxtuoaxbcerrckbwwt`.

---

## 2. Proposed SQL for Missing Objects

- **None required.** No missing tables or columns exist for clinic configuration (`feature_toggles` and `widget_config` are already present on `public.clinic_registry`). Creating separate `public.feature_toggles` or `public.widget_config` tables would be unused by the application and should **not** be done.

---

## 3. API Compatibility Findings

Search across `landing/src/` for `feature_toggles` and `widget_config` confirmed **100% compatibility** with `public.clinic_registry`:
- [src/app/api/clinics/register/route.js](file:///d:/SORA/landing/src/app/api/clinics/register/route.js) inserts `feature_toggles` and `widget_config` directly into `public.clinic_registry`.
- [src/app/api/clinic/widget/route.js](file:///d:/SORA/landing/src/app/api/clinic/widget/route.js) selects and updates `widget_token, widget_config, allowed_domains` on `public.clinic_registry`.
- [src/app/clinic/widget/page.js](file:///d:/SORA/landing/src/app/clinic/widget/page.js) reads/saves `widget_config` through `/api/clinic/widget`.
- Zero files in `landing/src/` call `.from("feature_toggles")` or `.from("widget_config")`.

---

## 4. Verified Staging Database State (`ivkxtuoaxbcerrckbwwt`)

Read-only inspection confirmed:
- **`public.clinic_registry`:** Exists (`0` rows); **all 19 columns verified**: `clinic_id`, `name`, `owner_name`, `owner_email`, `notification_email`, `allowed_domains`, `status`, `verification_status`, `plan`, `usage`, `password_hash`, `widget_token`, `reset_token`, `reset_token_expires`, `feature_toggles`, `widget_config`, `report_settings`, `created_at`, `updated_at`.
- **`public.sora_settings`:** Exists (`1` row: `widgetHostUrl`); columns `[key, value, updated_at]`.
- **`public.sora_packages`:** Exists (`3` rows: `starter`, `growth`, `enterprise`); columns `[id, name, price_inr, assessment_limit, features, is_active, created_at, updated_at]`.
- **Remaining Batch 1 & 2 Tables:** `assessments`, `seo_settings`, `blog_posts`, `leads`, `subscribers`, `sora_events` all exist (`0` rows each).
- **Storage Buckets:** `consumer-products` (`public=false`), `consumer-health-docs` (`public=false`), `logos` (`public=true`), `reports` (`public=false`), `blog_images` (`public=true`) all exist.

---

## 5. SEO Settings Security Assessment (`public.seo_settings`)

- **All 20 columns verified:** `id`, `page_route`, `meta_title`, `meta_description`, `meta_keywords`, `og_title`, `og_description`, `og_image`, `twitter_card`, `twitter_title`, `twitter_description`, `twitter_image`, `canonical_url`, `noindex`, `nofollow`, `structured_data`, `ai_summary`, `target_entities`, `created_at`, `updated_at`.
- **Consuming Code ([src/lib/seo.js](file:///d:/SORA/landing/src/lib/seo.js)):** Reads these fields solely to render public HTML `<meta>`, OpenGraph, Twitter Card, and `<script type="application/ld+json">` tags.
- **Assessment:** **SAFE.** No secrets, credentials, PII, or internal-only configuration are stored in `seo_settings`. Keeping `FOR SELECT USING (true)` on `public.seo_settings` (with writes restricted to server-side Superadmin service-role routes) is safe and intentional.

---

## 6. Exact Next Execution Steps (Pending Your Approval)

1. **No schema fixes needed** for `feature_toggles` / `widget_config` or `seo_settings`.
2. **Proceed to staging test-account verification** (when separately approved):
   - Register or seed a staging test clinic in `public.clinic_registry` to verify `/clinic`, `/clinic/widget`, `/clinic/billing`, `/clinic/settings`, and `/clinic/reset-password` in the browser.
   - Verify the 9 `/my-journey*` routes using staging consumer test credentials.
