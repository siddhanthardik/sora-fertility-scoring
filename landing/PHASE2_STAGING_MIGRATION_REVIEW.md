# SORA — Phase 2 Staging Database Migration Review

**Branch:** `restructure/sora-consumer-platform`  
**Target Staging Project:** `sora-staging` (`ivkxtuoaxbcerrckbwwt`)  
**Target URL:** `https://ivkxtuoaxbcerrckbwwt.supabase.co`  
**Status:** Review Only (No SQL executed)  
**Date:** 2026-12-03  

---

## A. Exact Migration File Required for Phase 2 Commerce

- **`landing/supabase/phase2_consumer_commerce.sql`** (175 lines, self-contained, idempotent).

## B. Files That Must NOT Be Applied for Phase 2 Commerce Isolation

Do **not** apply these unless you explicitly intend to test legacy clinic CRM, blog, or analytics features on `sora-staging`:
- `landing/supabase/clinic_registry.sql` (clinic CRM registry)
- `landing/supabase/phase2_schema.sql` (legacy clinic `assessments`, `clinic_registry` columns, `logos`/`reports` buckets)
- `landing/supabase/phase3_schema.sql` (clinic `sora_packages` and `sora_settings`)
- `landing/supabase_migrations.sql` (clinic `leads`, `blog_posts`, `seo_settings`, `sora_events`)

*Note: Phase 2 digital commerce has **zero** dependencies on any of those four files.*

---

## C. Dependency Diagram

```text
PostgreSQL built-in (gen_random_uuid())     Supabase Storage (storage.buckets)
                 │                                       │
                 ▼                                       ▼
        consumer_products                      bucket: consumer-products
         ▲             ▲                             (public = false)
         │             │
consumer_order_items   consumer_entitlements
         │             ▲
         ▼             │
        consumer_orders ◄── consumer_payments
               ▲
               │
        consumer_access_tokens

consumer_webhook_events (standalone idempotency log)
```

- **External SORA Table Dependencies:** None (`0` foreign keys to `clinic_registry`, `assessments`, `leads`, `sora_packages`, `blog_posts`, or `seo_settings`).
- **Supabase Auth Dependencies:** None (`user_id UUID NULL` has no FK to `auth.users` until Phase 3).
- **Required Extensions:** None beyond PostgreSQL 13+ built-in `gen_random_uuid()`.

---

## D. Objects Created or Modified by `phase2_consumer_commerce.sql`

### Tables (`CREATE TABLE IF NOT EXISTS`)
1. `public.consumer_products`
2. `public.consumer_orders`
3. `public.consumer_order_items`
4. `public.consumer_payments`
5. `public.consumer_entitlements` (includes `UNIQUE (order_id, product_id)`)
6. `public.consumer_access_tokens`
7. `public.consumer_webhook_events`

### Row Level Security (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`)
- Enabled on all 7 `public.consumer_*` tables.

### Indexes (`CREATE INDEX IF NOT EXISTS`)
1. `consumer_products_status_idx` (`consumer_products.status`)
2. `consumer_products_category_idx` (`consumer_products.category`)
3. `consumer_orders_email_idx` (`lower(consumer_orders.customer_email)`)
4. `consumer_orders_user_id_idx` (`consumer_orders.user_id`)
5. `consumer_orders_status_idx` (`consumer_orders.status`)
6. `consumer_order_items_order_id_idx` (`consumer_order_items.order_id`)
7. `consumer_payments_order_id_idx` (`consumer_payments.order_id`)
8. `consumer_entitlements_email_idx` (`lower(consumer_entitlements.customer_email)`)
9. `consumer_entitlements_user_id_idx` (`consumer_entitlements.user_id`)
10. `consumer_access_tokens_order_id_idx` (`consumer_access_tokens.order_id`)

### Functions, Triggers, Grants, Extensions
- **Functions:** None (`0`)
- **Triggers:** None (`0`)
- **GRANT / REVOKE:** None (`0`)
- **CREATE EXTENSION:** None (`0`)

### RLS Policies (`CREATE POLICY`)
- `"Public can view published consumer products"` on `public.consumer_products` (`FOR SELECT USING (status = 'published')`).

### Storage Objects
- `storage.buckets`: Inserts `('consumer-products', 'consumer-products', false)` with `ON CONFLICT (id) DO NOTHING`.
- `storage.objects` policies: None (intentional; keeps all files private and accessible only via server-side signed URLs).

---

## E. Security Findings

- **Default-Deny on Sensitive Tables:** `consumer_orders`, `consumer_order_items`, `consumer_payments`, `consumer_entitlements`, `consumer_access_tokens`, and `consumer_webhook_events` have RLS enabled and **zero** `anon`/`authenticated` policies, blocking all direct client-side access.
- **Catalog Protection:** Only `status = 'published'` rows in `consumer_products` are readable publicly.
- **Storage Isolation:** `consumer-products` bucket is private (`public = false`) with no public `storage.objects` policy; `GET /api/commerce/fulfillment/[orderRef]` validates an unexpired SHA-256 token hash + active `paid` entitlement before generating a 300-second signed URL via `supabaseAdmin`.
- **Cross-Customer Isolation:** `getVerifiedOrderSummary()` checks `order.id === tokenRow.order_id`, preventing order-reference guessing.
- **Webhook Idempotency:** `consumer_webhook_events.provider_event_id` is `UNIQUE`, preventing duplicate entitlement creation on replayed webhooks.
- **Critical Blockers:** **None.** (Minor note: `updated_at` is maintained explicitly by application code in `store.js` rather than a DB trigger.)

---

## F. Potential Failure Points & Migration Safety

- **Empty Staging Project:** Safe to run on an empty Supabase project; no prerequisite tables required.
- **Re-runnability:** Fully idempotent (`IF NOT EXISTS`, `DROP POLICY IF EXISTS`, `ON CONFLICT DO NOTHING`).
- **Data Destruction Risk:** None (no `DROP TABLE`, `TRUNCATE`, or `DELETE`).
- **Naming Conflicts:** None (`consumer_*` prefix does not collide with any existing clinic or blog table).
- **Should It Be Split?** No — 175 lines is small, cohesive, and safe to execute as a single script.

---

## G. Recommended Migration Execution Order (Staging Only)

1. Verify you are logged into **only** `sora-staging` (`ivkxtuoaxbcerrckbwwt`) in the Supabase Dashboard.
2. Run `landing/supabase/phase2_consumer_commerce.sql` in the SQL Editor.
3. Run the post-migration verification queries (Section I).
4. *(Optional, only if testing `/blog`, SEO, or `/clinic/*` on staging)* Apply `clinic_registry.sql`, `phase2_schema.sql`, `phase3_schema.sql`, and `supabase_migrations.sql` separately.

---

## H. Exact Supabase Dashboard Instructions (`sora-staging` Only)

1. Open the Supabase Dashboard and select project **`sora-staging`** (verify Project ID in the URL is **`ivkxtuoaxbcerrckbwwt`**).
2. Navigate to **SQL Editor** -> **New query**.
3. Copy the entire contents of `landing/supabase/phase2_consumer_commerce.sql` into the editor.
4. Click **Run** and confirm `Success. No rows returned` (or schema reload confirmation).
5. Navigate to **Storage** -> **Buckets** and confirm **`consumer-products`** appears with **Public: No**.

---

## I. Post-Migration Verification SQL Queries

Run these read-only queries in the `sora-staging` SQL Editor after applying the migration:

```sql
-- 1. Verify all 7 tables exist and have RLS enabled
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename LIKE 'consumer_%'
ORDER BY tablename;

-- 2. Verify RLS policies (only published consumer_products SELECT should exist)
SELECT tablename, policyname, cmd, qual
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename LIKE 'consumer_%';

-- 3. Verify private storage bucket exists
SELECT id, name, public
FROM storage.buckets
WHERE id = 'consumer-products';
```

---

## J. Rollback and Recovery Instructions

If you need to completely remove the Phase 2 consumer commerce schema from `sora-staging` (only on staging, where no production data exists):

```sql
DROP TABLE IF EXISTS public.consumer_webhook_events CASCADE;
DROP TABLE IF EXISTS public.consumer_access_tokens CASCADE;
DROP TABLE IF EXISTS public.consumer_entitlements CASCADE;
DROP TABLE IF EXISTS public.consumer_payments CASCADE;
DROP TABLE IF EXISTS public.consumer_order_items CASCADE;
DROP TABLE IF EXISTS public.consumer_orders CASCADE;
DROP TABLE IF EXISTS public.consumer_products CASCADE;
DELETE FROM storage.buckets WHERE id = 'consumer-products';
NOTIFY pgrst, 'reload schema';
```
