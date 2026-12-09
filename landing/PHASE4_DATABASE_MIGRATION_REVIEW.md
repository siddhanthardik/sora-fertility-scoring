# SORA — Phase 4 Database Migration Review

**Migration File:** `landing/supabase/phase4_memberships.sql`  
**Target Staging Project:** `sora-staging` (`ivkxtuoaxbcerrckbwwt`)  
**Status:** Pending Manual Execution (Not yet applied)  
**Date:** 2026-12-04  

---

## 1. Tables & Schema Extensions

1. **`public.membership_plans`:** `id` (UUID PK), `slug` (UNIQUE NOT NULL), `name`, `tier_code`, `description`, `is_active`, `benefits` (JSONB), `access_rules` (JSONB), `display_order`, `created_at`, `updated_at`.
2. **`public.user_memberships`:** `id` (UUID PK), `user_id` (`auth.users(id) ON DELETE CASCADE`), `plan_id` (`membership_plans(id) ON DELETE RESTRICT`), `status` (`active | expired | revoked | pending`), `source` (`default_free | admin_grant | future_webhook`), `starts_at`, `expires_at` (`CHECK expires_at IS NULL OR expires_at > starts_at`), `revoked_at`, `notes`, `granted_by`, `created_at`, `updated_at`, plus partial unique index `user_memberships_one_active_idx` enforcing at most one `active` membership per user.
3. **`public.membership_events`:** `id` (UUID PK), `user_id` (`auth.users(id) ON DELETE CASCADE`), `membership_id` (`user_memberships(id) ON DELETE SET NULL`), `plan_id` (`membership_plans(id) ON DELETE SET NULL`), `event_type`, `actor_type` (`system | superadmin | webhook`), `actor_id`, `details` (JSONB), `created_at`.
4. **`public.consumer_entitlements` (Phase 2 Reuse):** Safely drops `NOT NULL` on `product_id`, adds nullable `membership_id`, `plan_id`, and `feature_key`, preserving all Phase 2 one-time digital product entitlements (`access_type = 'one_time'`).

---

## 2. RLS & Privilege Security

- `ENABLE ROW LEVEL SECURITY` on `membership_plans`, `user_memberships`, and `membership_events`.
- `REVOKE ALL ... FROM PUBLIC, anon, authenticated;`
- `GRANT SELECT ON public.membership_plans TO anon, authenticated;` with policy `USING (is_active = true)`.
- `GRANT SELECT ON public.user_memberships, public.membership_events, public.consumer_entitlements TO authenticated;` with policy `USING (auth.uid() = user_id)`.
- Zero `INSERT`, `UPDATE`, or `DELETE` grants for `anon` or `authenticated` — only `service_role` (behind `requireSuperadmin()` or future verified webhooks) can mutate memberships or entitlements.

---

## 3. Compatibility, Idempotency & Rollback

- Fully compatible with `phase2_consumer_commerce.sql` and `phase3_consumer_journey.sql`; clinic CRM tables (`clinic_registry`, `assessments`, `leads`, `sora_packages`) are untouched.
- Idempotent (`IF NOT EXISTS`, `DO $$ ... END $$` column guards, `DROP POLICY IF EXISTS`, `ON CONFLICT (slug) DO NOTHING`).
- Staging rollback drops `membership_events`, `user_memberships`, `membership_plans`, and the added nullable columns on `consumer_entitlements`.
