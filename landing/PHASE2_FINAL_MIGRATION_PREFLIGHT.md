# SORA — Final Phase 2 Migration Pre-Flight Report

**Target Project:** `sora-staging` (`ivkxtuoaxbcerrckbwwt`)  
**Branch:** `restructure/sora-consumer-platform`  
**Source File Inspected:** `landing/supabase/phase2_consumer_commerce.sql` (unmodified)  
**Date:** 2026-12-03  
**Final Recommendation:** **APPROVED TO APPLY** *(on empty `sora-staging`)*

---

## 1. Check 1 — PostgreSQL Permissions (`GRANT` / `REVOKE`)

- **Current State:** `phase2_consumer_commerce.sql` contains **no** explicit `GRANT` or `REVOKE` statements. On a standard Supabase project, `public` schema default privileges grant `ALL` on new tables to `anon`, `authenticated`, and `service_role`, relying on RLS for row/operation filtering.
- **Finding:** While RLS blocks unauthorized access on Supabase, explicit SQL-level `REVOKE`/`GRANT` statements provide stronger defense-in-depth (preventing accidental exposure if default schema privileges differ or if RLS is ever altered).
- **Recommended Optional Hardening SQL (if desired in a follow-up):**

```sql
REVOKE ALL ON public.consumer_products FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.consumer_products TO anon, authenticated;
GRANT ALL ON public.consumer_products TO service_role;

REVOKE ALL ON public.consumer_orders, public.consumer_order_items,
  public.consumer_payments, public.consumer_entitlements,
  public.consumer_access_tokens, public.consumer_webhook_events
  FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.consumer_orders, public.consumer_order_items,
  public.consumer_payments, public.consumer_entitlements,
  public.consumer_access_tokens, public.consumer_webhook_events
  TO service_role;
```

---

## 2. Check 2 — RLS Policies & Access-Control Matrix

- RLS is enabled (`ENABLE ROW LEVEL SECURITY`) on all 7 `public.consumer_*` tables (lines 151–157).
- `consumer_products` has 1 policy: `"Public can view published consumer products"` (`FOR SELECT USING (status = 'published')`). `draft` and `archived` products are hidden from `anon` and `authenticated`.
- The remaining 6 tables have **zero** `anon`/`authenticated` policies -> default-deny for all browser/client queries.

### Final Access-Control Matrix

| Table / Bucket | `anon` | `authenticated` | `service_role` |
|---|---|---|---|
| `consumer_products` | `SELECT` (`status = 'published'` only) | `SELECT` (`status = 'published'` only) | Full access (`bypassrls`) |
| `consumer_orders` | Denied | Denied *(Phase 3 will add `auth.uid() = user_id`)* | Full access |
| `consumer_order_items` | Denied | Denied | Full access |
| `consumer_payments` | Denied | Denied | Full access |
| `consumer_entitlements` | Denied | Denied | Full access |
| `consumer_access_tokens` | Denied | Denied | Full access |
| `consumer_webhook_events` | Denied | Denied | Full access |
| `storage.buckets` (`consumer-products`) | Denied (`public = false`) | Denied (no `storage.objects` policy) | Signed URLs (`300s`) |

---

## 3. Check 3 — Storage Security

- Bucket ID: `consumer-products`, `public` is explicitly `false` (lines 171–173).
- No public `storage.objects` policy is created; downloads are mediated exclusively by `GET /api/commerce/fulfillment/[orderRef]` generating 300-second signed URLs via `supabaseAdmin`.
- **Edge Case (`ON CONFLICT (id) DO NOTHING`):** If a bucket named `consumer-products` already existed with `public = true`, `ON CONFLICT (id) DO NOTHING` would leave `public = true` unchanged.
- **Staging Verification & Correction Procedure:**
  1. Run `SELECT id, name, public FROM storage.buckets WHERE id = 'consumer-products';`
  2. Confirm `public = false`. If `public = true`, run `UPDATE storage.buckets SET public = false WHERE id = 'consumer-products';`.

---

## 4. Check 4 — Safe Staging Rollback Procedure

- **Failure Risk in Naive Rollback:** Deleting from `storage.buckets` **fails** with a foreign-key constraint error if any objects exist in `storage.objects` for `consumer-products`.
- **Safe Staging-Only Rollback Sequence:**
  > **WARNING:** Steps 1 and 3 permanently delete all uploaded files, orders, payments, entitlements, access tokens, webhook logs, and product records in `sora-staging`. Never run on production.

```sql
-- 1. Permanently delete all staged digital product files in the bucket first
DELETE FROM storage.objects WHERE bucket_id = 'consumer-products';

-- 2. Remove the private bucket
DELETE FROM storage.buckets WHERE id = 'consumer-products';

-- 3. Drop tables in reverse dependency order (permanently deletes all commerce data)
DROP TABLE IF EXISTS public.consumer_webhook_events;
DROP TABLE IF EXISTS public.consumer_access_tokens;
DROP TABLE IF EXISTS public.consumer_entitlements;
DROP TABLE IF EXISTS public.consumer_payments;
DROP TABLE IF EXISTS public.consumer_order_items;
DROP TABLE IF EXISTS public.consumer_orders;
DROP TABLE IF EXISTS public.consumer_products;

-- 4. Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
```

---

## 5. Check 5 — Idempotency Clarification

- `CREATE TABLE IF NOT EXISTS` and `CREATE INDEX IF NOT EXISTS` prevent errors when re-running the script, **but they do not alter or migrate columns/constraints** if a table already exists with an older or different schema.
- Because `sora-staging` is a brand-new empty project, this limitation does not affect initial application. Future schema evolutions must use explicit `ALTER TABLE` migrations.

---

## 6. Final Recommendation

**APPROVED TO APPLY** to `sora-staging` (`ivkxtuoaxbcerrckbwwt`) via the Supabase Dashboard SQL Editor, followed by the storage `public = false` verification query.
