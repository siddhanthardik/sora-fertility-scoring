# SORA Phase 4 — Staging Migration Preflight

**Target Supabase Project:** `sora-staging` (`ivkxtuoaxbcerrckbwwt`, `https://ivkxtuoaxbcerrckbwwt.supabase.co`)  
**Migration File:** [`landing/supabase/phase4_memberships.sql`](supabase/phase4_memberships.sql)  
**Branch:** `restructure/sora-consumer-platform`  
**Date:** 2026-12-04  

---

## Recommendation

**`APPROVED TO APPLY`** (for **`sora-staging` (`ivkxtuoaxbcerrckbwwt`)** only — do **not** apply to production).

---

## Pre-Flight Checklist

- [x] All new tables (`membership_plans`, `user_memberships`, `membership_events`) use UUID primary keys, proper foreign keys, and indexes.
- [x] `user_memberships_one_active_idx` enforces at most one active membership per user.
- [x] `RLS` is enabled on all 3 new tables; `PUBLIC`, `anon`, and `authenticated` have zero `INSERT`/`UPDATE`/`DELETE` privileges.
- [x] Consumers can only `SELECT` active plans (`is_active = true`) and their own `user_memberships`, `membership_events`, and `consumer_entitlements` (`auth.uid() = user_id`).
- [x] `consumer_entitlements.product_id` is safely altered to nullable without affecting Phase 2 commerce records.
- [x] Seeded `free` and `premium` plans contain zero fabricated prices.
- [x] Clinic CRM and superadmin tables remain completely untouched.

---

## Exact Manual SQL Migration Instructions (`sora-staging` Only)

1. Open the Supabase Dashboard for **`sora-staging`** (`ivkxtuoaxbcerrckbwwt`, `https://ivkxtuoaxbcerrckbwwt.supabase.co`).
2. Go to **SQL Editor** -> **New query**.
3. Copy the entire contents of `landing/supabase/phase4_memberships.sql` and click **Run**.
4. Verify in **Table Editor**:
   - `membership_plans` exists (with `free` and `premium` rows) and **RLS enabled**.
   - `user_memberships` and `membership_events` exist with **RLS enabled**.
   - `consumer_entitlements` has nullable `product_id` and new `membership_id`, `plan_id`, `feature_key` columns.
