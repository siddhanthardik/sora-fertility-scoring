# SORA — Database Schema & SQL Migration Audit

**Date:** 2026-12-07  
**Target Environment:** `sora-staging` (`ivkxtuoaxbcerrckbwwt.supabase.co`)  
**Branch:** `restructure/sora-consumer-platform`  
**Audit Mode:** **READ-ONLY** (no SQL executed, no tables/policies/buckets/records modified)

---

## Executive Recommendation

### **NO MIGRATION REQUIRED**

All 25 `public` tables and all 5 Supabase Storage buckets required across Consumer Accounts, Private Fertility Journey, Digital Commerce (Phase 2 + Phase 13), Consumer Memberships (Phase 4), Clinics & Leads, and Superadmin are already present in staging and aligned with the repository SQL definitions. No schema migration is required to proceed to Phase 14.

---

## 1. Existing Database Structure (`sora-staging`)

Read-only introspection of the staging PostgREST OpenAPI schema and `supabase.storage.listBuckets()` confirmed **25 tables** in `public` and **5 storage buckets**:

### 1.1 Consumer Accounts & Private Fertility Journey (Phase 3)
| Table | Columns | PK / FK | Staging Rows | `anon` Access |
| --- | --- | --- | --- | --- |
| `consumer_profiles` | 8 (`user_id`, `display_name`, `timezone`, `locale`, `consent_accepted_at`, `deletion_requested_at`, `created_at`, `updated_at`) | PK `user_id` (FK `auth.users.id`) | 2 | Blocked (`REVOKE` + RLS) |
| `cycle_records` | 8 (`id`, `user_id`, `period_start`, `period_end`, `flow_intensity`, `notes`, `created_at`, `updated_at`) | PK `id` | 2 | Blocked (`REVOKE` + RLS) |
| `daily_journal_entries` | 9 (`id`, `user_id`, `entry_date`, `symptoms`, `mood`, `energy_level`, `notes`, `created_at`, `updated_at`) | PK `id` | 1 | Blocked (`REVOKE` + RLS) |
| `medication_records` | 13 (`id`, `user_id`, `medication_name`, `dosage_text`, `schedule_notes`, `start_date`, `end_date`, `reminder_enabled`, `reminder_time`, `status`, `notes`, `created_at`, `updated_at`) | PK `id` | 1 | Blocked (`REVOKE` + RLS) |
| `health_documents` | 12 (`id`, `user_id`, `storage_bucket`, `storage_object_path`, `file_name`, `mime_type`, `file_size_bytes`, `document_type`, `document_date`, `notes`, `created_at`, `updated_at`) | PK `id` | 0 | Blocked (`REVOKE` + RLS) |
| `consumer_appointments` | 9 (`id`, `user_id`, `appointment_at`, `doctor_or_clinic`, `location_or_link`, `notes`, `status`, `created_at`, `updated_at`) | PK `id` | 0 | Blocked (`REVOKE` + RLS) |

### 1.2 Digital Products, Orders, Payments, Entitlements & Downloads (Phase 2 + Phase 13)
| Table | Columns | PK / FK | Staging Rows | `anon` Access |
| --- | --- | --- | --- | --- |
| `consumer_products` | 18 (`id`, `slug`, `title`, `short_description`, `description`, `category`, `product_type`, `price_paise`, `currency`, `status`, `cover_image_url`, `what_you_receive`, `intended_audience`, `storage_bucket`, `storage_object_path`, `metadata`, `created_at`, `updated_at`) | PK `id` | 0 | `SELECT` where `status = 'published'` (0 visible rows) |
| `consumer_orders` | 13 (`id`, `order_ref`, `user_id`, `customer_email`, `customer_name`, `status`, `currency`, `subtotal_paise`, `total_paise`, `provider`, `razorpay_order_id`, `created_at`, `updated_at`) | PK `id` | 0 | Blocked (RLS enabled, no anon policy) |
| `consumer_order_items` | 9 (`id`, `order_id`, `product_id`, `product_slug`, `product_title`, `unit_price_paise`, `quantity`, `currency`, `created_at`) | PK `id`, FK `order_id`, `product_id` | 0 | Blocked (RLS enabled, no anon policy) |
| `consumer_payments` | 12 (`id`, `order_id`, `provider`, `razorpay_order_id`, `razorpay_payment_id`, `amount_paise`, `currency`, `status`, `verified_via`, `raw_summary`, `created_at`, `updated_at`) | PK `id`, FK `order_id` | 0 | Blocked (RLS enabled, no anon policy) |
| `consumer_entitlements` | 17 (`id`, `user_id`, `customer_email`, `order_id`, `product_id`, `access_type`, `plan_code`, `billing_interval`, `status`, `starts_at`, `expires_at`, `revoked_at`, `created_at`, `updated_at`, `membership_id`, `plan_id`, `feature_key`) | PK `id`, FK `order_id`, `product_id`, `membership_id`, `plan_id` | 8 | Blocked (`authenticated` read-own only) |
| `consumer_access_tokens` | 8 (`id`, `order_id`, `customer_email`, `token_hash`, `expires_at`, `last_accessed_at`, `revoked_at`, `created_at`) | PK `id`, FK `order_id` | 0 | Blocked (RLS enabled, no anon policy) |
| `consumer_webhook_events` | 8 (`id`, `provider`, `provider_event_id`, `event_type`, `razorpay_order_id`, `razorpay_payment_id`, `processing_status`, `processed_at`) | PK `id` | 0 | Blocked (RLS enabled, no anon policy) |

### 1.3 Consumer Memberships (Phase 4)
| Table | Columns | PK / FK | Staging Rows | `anon` Access |
| --- | --- | --- | --- | --- |
| `membership_plans` | 11 (`id`, `slug`, `name`, `tier_code`, `description`, `is_active`, `benefits`, `access_rules`, `display_order`, `created_at`, `updated_at`) | PK `id` | 2 | `SELECT` where `is_active = true` (2 rows) |
| `user_memberships` | 12 (`id`, `user_id`, `plan_id`, `status`, `source`, `starts_at`, `expires_at`, `revoked_at`, `notes`, `granted_by`, `created_at`, `updated_at`) | PK `id`, FK `plan_id` | 1 | Blocked (`REVOKE` + `authenticated` read-own) |
| `membership_events` | 9 (`id`, `user_id`, `membership_id`, `plan_id`, `event_type`, `actor_type`, `actor_id`, `details`, `created_at`) | PK `id`, FK `membership_id`, `plan_id` | 1 | Blocked (`REVOKE` + `authenticated` read-own) |

### 1.4 Clinics, Assessments, Leads & Superadmin
| Table | Columns | PK / FK | Staging Rows | `anon` Access |
| --- | --- | --- | --- | --- |
| `clinic_registry` | 19 (includes `feature_toggles`, `widget_config`, `report_settings`) | PK `clinic_id` | 5 | 0 visible rows (RLS enabled, no anon policy) |
| `assessments` | 14 | PK `id`, FK `clinic_id` | 0 | 0 visible rows (RLS enabled, no anon policy) |
| `leads` | 17 | PK `id` | 1 | 0 visible rows (RLS enabled, no anon policy) |
| `sora_packages` | 8 | PK `id` | 3 | `SELECT` public catalog (3 rows) |
| `sora_settings` | 3 (`key`, `value`, `updated_at`) | PK `key` | 1 | 0 visible rows (RLS enabled, no anon policy) |
| `seo_settings` | 20 | PK `id` | 0 | `SELECT` public SEO metadata (0 rows) |
| `blog_posts` | 17 | PK `id` | 3 | `SELECT` where `published = true` (3 rows) |
| `subscribers` | 6 | PK `id` | 0 | 0 visible rows (RLS enabled, no anon policy) |
| `sora_events` | 7 | PK `id` | 1575 | 0 visible rows (RLS enabled, no anon policy) |

### 1.5 Storage Buckets
| Bucket ID | `public` | Purpose |
| --- | --- | --- |
| `consumer-products` | `false` | Private downloadable digital product files (PDF/ZIP), accessed via expiring signed URLs |
| `consumer-health-docs` | `false` | Private consumer health vault documents (`auth.uid()` folder-scoped policies) |
| `reports` | `false` | Private clinic assessment PDF reports (`service_role` only) |
| `logos` | `true` | Public clinic white-label logos |
| `blog_images` | `true` | Public blog & digital product cover images |

---

## 2. Existing Migration History (Applied vs. Unapplied)

The repository manages SQL scripts manually under `landing/supabase/` rather than via `supabase/migrations/` CLI timestamps:

| SQL File | Scope | Status in Staging | Evidence |
| --- | --- | --- | --- |
| `supabase/staging-prep/01_clinic_registry_and_auth.sql` | `clinic_registry`, indexes, `set_clinic_registry_updated_at` trigger, `increment_clinic_assessment` RPC | **APPLIED** | `clinic_registry` present with auth columns |
| `supabase/staging-prep/02_assessments_and_sora_settings.sql` | `assessments`, `sora_settings` + default `widgetHostUrl` | **APPLIED** | Both tables present; `sora_settings` has 1 row |
| `supabase/staging-prep/03_packages_and_clinic_configuration.sql` | `clinic_registry` JSONB config columns + `sora_packages` + 3 plans | **APPLIED** | `feature_toggles`, `widget_config`, `report_settings` on `clinic_registry`; `sora_packages` has 3 rows |
| `supabase/staging-prep/04_storage_buckets_and_policies.sql` | `logos` (public) & `reports` (private) buckets | **APPLIED** | Both buckets present with expected `public` flags |
| `supabase/staging-prep/05_cms_blog_and_seo.sql` | `seo_settings`, `blog_posts`, `blog_images` bucket | **APPLIED** | Tables and bucket present; 3 blog posts seeded |
| `supabase/staging-prep/06_leads_subscribers_and_analytics.sql` | `leads`, `subscribers`, `sora_events` | **APPLIED** | All 3 tables present |
| `supabase/phase2_consumer_commerce.sql` | 7 `consumer_*` commerce tables + `consumer-products` bucket | **APPLIED** | All 7 tables & private bucket present |
| `supabase/phase3_consumer_journey.sql` | 6 consumer journey tables + `consumer_orders`/`consumer_entitlements` `user_id` FKs + `consumer-health-docs` | **APPLIED** | All 6 tables & private bucket present |
| `supabase/phase4_memberships.sql` | `membership_plans`, `user_memberships`, `membership_events`, `consumer_entitlements` membership extensions | **APPLIED** | All 3 tables + `membership_id`, `plan_id`, `feature_key` columns present |
| `supabase/clinic_registry.sql`, `phase2_schema.sql`, `phase3_schema.sql` | Legacy early B2B scripts | **SUPERSEDED** | Replaced by `staging-prep/01`–`03` |

---

## 3. Phase 13 Application Fields & Compatibility Check

Phase 13 (Digital Commerce Administration) did **not** introduce any unrepresented columns:
- Core fields (`slug`, `title`, `short_description`, `description`, `category`, `product_type`, `price_paise`, `currency`, `status`, `cover_image_url`, `what_you_receive`, `intended_audience`, `storage_bucket`, `storage_object_path`) map 1:1 to `public.consumer_products` columns.
- Extended admin/storefront fields (`compare_at_paise`, `subtitle`, `benefits`, `preview_content`, `seo_title`, `seo_description`, `tags`, `publication_state`, `file_info`, `file_versions`) are stored cleanly in `public.consumer_products.metadata` (`JSONB`).
- The `"unpublished"` UI state maps to `status = 'draft'` + `metadata.publication_state = 'unpublished'`, remaining 100% compatible with the existing `CHECK (status IN ('draft', 'published', 'archived'))` constraint and public storefront `status = 'published'` filter.
- Digital-product entitlements are filtered with `product_id IS NOT NULL`, preserving strict isolation from Phase 4 membership rows in `consumer_entitlements` (8 existing rows).

---

## 4. Constraints, Indexes, and RLS Security Findings

### 4.1 Integrity & Idempotency Constraints (Verified in SQL Definitions)
- **No duplicate orders/payments:** `consumer_orders.order_ref` (`UNIQUE`), `consumer_orders.razorpay_order_id` (`UNIQUE`), `consumer_payments.razorpay_payment_id` (`UNIQUE`).
- **No duplicate entitlements:** `consumer_entitlements` has `UNIQUE (order_id, product_id)` and `user_memberships` has partial unique index `user_memberships_one_active_idx` (`WHERE status = 'active'`).
- **Idempotent webhooks & hashed tokens:** `consumer_webhook_events.provider_event_id` (`UNIQUE`), `consumer_access_tokens.token_hash` (`UNIQUE`).
- **Compatibility with Phase 2 & Phase 12:** Fully compatible. `service_role` mediates all admin, order, payment, and webhook writes; `anon` cannot read private commerce, patient, or clinic tables.

### 4.2 Non-Blocking Observations (Optional Future Hardening Only)
1. **Explicit `REVOKE ALL FROM PUBLIC, anon` on B2B/Admin tables:** `assessments`, `clinic_registry`, `leads`, `sora_settings`, `sora_events`, `subscribers`, and Phase 2 commerce tables rely on RLS enabled with no `anon` policy (returning 0 rows to `anon`), whereas Phase 3 and Phase 4 tables also execute `REVOKE ALL ... FROM PUBLIC, anon` (returning `401/403`). No data leaks today, so this is optional.
2. **Scale-time indexes:** `consumer_orders(created_at DESC)` and `consumer_webhook_events(razorpay_order_id)` do not yet have dedicated indexes. With `0` staging rows today, queries are instant; indexes can be added later if order volume grows.
3. **Native `'unpublished'` status enum value:** Currently represented safely via `status = 'draft'` + `metadata.publication_state = 'unpublished'`. No migration needed unless SQL-level reporting later requires a distinct `'unpublished'` value in the `CHECK` constraint.

---

## 5. Proposed SQL, Risk Assessment & Rollback Strategy

- **Proposed Required SQL:** **None.**
- **Risk Assessment:** Executing unnecessary DDL prior to Phase 14 introduces avoidable migration risk with zero functional benefit.
- **Rollback Strategy:** Not applicable (no database changes proposed or executed).

---

## Final Determination

**NO MIGRATION REQUIRED.** The staging database schema, constraints, indexes, RLS policies, and storage buckets are complete and ready for Phase 14.
