# SORA Phase 4 — Final Staging Migration Preflight

**Project:** `D:\SORA`  
**Branch:** `restructure/sora-consumer-platform`  
**Target Staging Supabase Project:** `sora-staging` (`ivkxtuoaxbcerrckbwwt`, `https://ivkxtuoaxbcerrckbwwt.supabase.co`)  
**Migration Reviewed:** [`landing/supabase/phase4_memberships.sql`](supabase/phase4_memberships.sql)  
**Supporting Docs Reviewed:** [`landing/PHASE4_DATABASE_MIGRATION_REVIEW.md`](PHASE4_DATABASE_MIGRATION_REVIEW.md), [`landing/PHASE4_STAGING_MIGRATION_PREFLIGHT.md`](PHASE4_STAGING_MIGRATION_PREFLIGHT.md), [`landing/PHASE4_IMPLEMENTATION_REPORT.md`](PHASE4_IMPLEMENTATION_REPORT.md)  
**Date:** 2026-12-04  

---

## Final Verdict

**`APPROVED TO APPLY`** (to **`sora-staging` (`ivkxtuoaxbcerrckbwwt`)** only — do **not** apply to production).

**Required Corrections Before Migration:** **None (0).**

---

## 1. 10-Point Independent Security & Compatibility Verification

### 1. New Tables, Indexes, Constraints & RLS Policies
- `public.membership_plans`: UUID PK (`gen_random_uuid()`), `slug TEXT UNIQUE NOT NULL`, `is_active`, `benefits JSONB`, `access_rules JSONB`, `display_order`, index `membership_plans_active_order_idx`. RLS enabled; `SELECT` only for `anon`/`authenticated` where `is_active = true`.
- `public.user_memberships`: UUID PK, `user_id` FK `auth.users(id) ON DELETE CASCADE`, `plan_id` FK `membership_plans(id) ON DELETE RESTRICT`, `status IN ('active', 'expired', 'revoked', 'pending')`, `source IN ('default_free', 'admin_grant', 'future_webhook')`, `CHECK (expires_at IS NULL OR expires_at > starts_at)`, index `user_memberships_user_status_idx`, partial unique index `user_memberships_one_active_idx (user_id) WHERE status = 'active'`. RLS enabled; `SELECT` only for `authenticated` where `auth.uid() = user_id`.
- `public.membership_events`: UUID PK, `user_id` FK `auth.users(id) ON DELETE CASCADE`, `membership_id` FK `user_memberships(id) ON DELETE SET NULL`, `plan_id` FK `membership_plans(id) ON DELETE SET NULL`, `event_type` & `actor_type` CHECK constraints, index `membership_events_user_created_idx`. RLS enabled; `SELECT` only for `authenticated` where `auth.uid() = user_id`.

### 2. Seeded Free and Premium Plans
- Seeds `free` (`SORA Free Account`) and `premium` (`SORA+ Membership`) using `ON CONFLICT (slug) DO NOTHING`.
- Contains zero fabricated prices, user counts, or unimplemented feature promises.

### 3. Users Cannot Grant Themselves Memberships or Entitlements
- `REVOKE ALL ON public.membership_plans, public.user_memberships, public.membership_events FROM PUBLIC, anon, authenticated;`
- Only `GRANT SELECT` is issued to `authenticated` (and `anon` on `membership_plans`). Zero `INSERT`, `UPDATE`, or `DELETE` privileges or RLS policies exist for `anon` or `authenticated` on `user_memberships`, `membership_events`, or `consumer_entitlements`.
- No consumer API route accepts membership grants, plan changes, or entitlement writes.

### 4. Owner-Restricted Access
- `user_memberships`, `membership_events`, and `consumer_entitlements` all enforce `FOR SELECT TO authenticated USING (auth.uid() = user_id)`.
- Application code reads these tables via `createConsumerAuthedClient(accessToken)` (anon key + user JWT) and scopes `.eq("user_id", userId)`.

### 5. `consumer_entitlements` Compatibility with Phase 2 & Phase 3
- Safely alters `product_id` to nullable (`DROP NOT NULL`) and adds nullable `membership_id`, `plan_id`, and `feature_key` guarded by `IF EXISTS` / `IF NOT EXISTS`.
- Preserves Phase 2 `UNIQUE (order_id, product_id)` (`NULL != NULL` in PostgreSQL allows multiple membership entitlement rows with `order_id IS NULL, product_id IS NULL`) and all existing Phase 2 one-time digital product rows.
- `user_id` remains compatible with Phase 3's `auth.users(id) ON DELETE SET NULL` FK.

### 6. Idempotency & Data Preservation on Rerun
- Safe to rerun: uses `CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`, guarded `DO $$ ... END $$` `ALTER TABLE` blocks, `DROP POLICY IF EXISTS` + `CREATE POLICY`, and `ON CONFLICT (slug) DO NOTHING` (never overwrites admin-edited plans or existing `user_memberships` / `membership_events` / `consumer_entitlements`).

### 7. Superadmin Authorization on Admin Grant/Revoke Operations
- All routes under `/api/superadmin/memberships/*` call `authorizeMembershipAdmin(request, { checkOrigin: true })`, which enforces HMAC-SHA256 verified `sora_superadmin` cookie (`requireSuperadmin()` -> `401`) and `requireSameOrigin(request)` (`403`).

### 8. Expired & Revoked Memberships Cannot Retain Premium Access
- `evaluateMembershipAccess()` in `landing/src/lib/membership/service.js` explicitly denies access when `status === "revoked"`, `revoked_at` is set, `status === "expired"`, or `expires_at <= now` — on both `user_memberships` and `consumer_entitlements`.
- `adminRevokeMembership()` revokes both the `user_memberships` row and all associated `consumer_entitlements` rows and logs a `revoked` event.

### 9. Safe & Complete Rollback Instructions (`sora-staging` Only)
```sql
DROP POLICY IF EXISTS "Users can view own entitlements" ON public.consumer_entitlements;
DROP INDEX IF EXISTS public.consumer_entitlements_membership_idx;
DELETE FROM public.consumer_entitlements
  WHERE access_type = 'membership' AND product_id IS NULL;
ALTER TABLE public.consumer_entitlements
  DROP COLUMN IF EXISTS feature_key,
  DROP COLUMN IF EXISTS plan_id,
  DROP COLUMN IF EXISTS membership_id;
ALTER TABLE public.consumer_entitlements
  ALTER COLUMN product_id SET NOT NULL;
DROP TABLE IF EXISTS public.membership_events, public.user_memberships, public.membership_plans;
NOTIFY pgrst, 'reload schema';
```
*(Preserves all Phase 2 `one_time` entitlements while cleanly removing Phase 4 objects.)*

### 10. Isolation from Production & Clinic CRM
- Zero references to production Supabase projects, `clinic_registry`, `assessments`, `leads`, `sora_packages`, or clinic storage buckets (`logos`, `reports`).

---

## 2. Exact Manual Staging Migration Steps

1. Open the Supabase Dashboard for **`sora-staging`** (`ivkxtuoaxbcerrckbwwt`, `https://ivkxtuoaxbcerrckbwwt.supabase.co`).
2. Navigate to **SQL Editor -> New query**.
3. Paste the full contents of `landing/supabase/phase4_memberships.sql` and click **Run**.
4. Verify in **Table Editor** that `membership_plans` (with `free` and `premium`), `user_memberships`, and `membership_events` exist with **RLS enabled**.
