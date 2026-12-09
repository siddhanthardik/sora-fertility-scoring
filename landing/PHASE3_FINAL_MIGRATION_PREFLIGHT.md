# SORA Phase 3 — Final Staging Migration Preflight

**Project:** `D:\SORA`  
**Branch:** `restructure/sora-consumer-platform`  
**Target Supabase Project:** `sora-staging` (`ivkxtuoaxbcerrckbwwt`, `https://ivkxtuoaxbcerrckbwwt.supabase.co`)  
**Migration Reviewed:** [`landing/supabase/phase3_consumer_journey.sql`](supabase/phase3_consumer_journey.sql)  
**Supporting Docs Reviewed:** [`landing/PHASE3_DATABASE_MIGRATION_REVIEW.md`](PHASE3_DATABASE_MIGRATION_REVIEW.md), [`landing/PHASE3_IMPLEMENTATION_REPORT.md`](PHASE3_IMPLEMENTATION_REPORT.md)  
**Date:** 2026-12-03  

---

## Final Recommendation

**`APPROVED TO APPLY`** (for **`sora-staging` (`ivkxtuoaxbcerrckbwwt`)** only — do **not** apply to production).

---

## 1. Critical Security Findings

- **Critical / Blocking Findings:** **None (0).**
- **Informational Operational Note (Non-Blocking):**
  - In `landing/src/app/api/my-journey/account/route.js`, `supabaseAdmin.storage.from("consumer-health-docs").remove(paths)` runs before `supabaseAdmin.auth.admin.deleteUser(ctx.user.id)`. If Storage object removal encounters a transient failure, `deleteUser` still proceeds and cascades `health_documents` metadata rows, which could leave an orphaned object in `consumer-health-docs/<userId>/...`. Because the bucket is private and folder ownership requires `auth.uid()::text`, orphaned objects remain inaccessible to all other users and do not create a cross-user data leak.

---

## 2. 12-Point Security & Compatibility Verification

### 1. Six Consumer Tables and Columns
Verified in `landing/supabase/phase3_consumer_journey.sql`:
1. `public.consumer_profiles`: `user_id` (UUID PK), `display_name`, `timezone` (`'Asia/Kolkata'`), `locale` (`'en-IN'`), `consent_accepted_at`, `deletion_requested_at`, `created_at`, `updated_at`.
2. `public.cycle_records`: `id` (UUID PK), `user_id`, `period_start` (NOT NULL), `period_end`, `flow_intensity` (`'light' | 'moderate' | 'heavy' | 'spotting'`), `notes`, `created_at`, `updated_at`, `cycle_records_dates_check` (`period_end IS NULL OR period_end >= period_start`), index `cycle_records_user_start_idx`.
3. `public.daily_journal_entries`: `id` (UUID PK), `user_id`, `entry_date` (NOT NULL), `symptoms` (JSONB `'[]'`), `mood`, `energy_level` (`1..5`), `notes`, `created_at`, `updated_at`, `UNIQUE (user_id, entry_date)`, index `daily_journal_user_date_idx`.
4. `public.medication_records`: `id` (UUID PK), `user_id`, `medication_name` (NOT NULL), `dosage_text`, `schedule_notes`, `start_date` (NOT NULL), `end_date`, `reminder_enabled` (DEFAULT `false`), `reminder_time`, `status` (`'active' | 'completed'`), `notes`, `created_at`, `updated_at`, `medication_records_dates_check` (`end_date IS NULL OR end_date >= start_date`), index `medication_records_user_status_idx`.
5. `public.health_documents`: `id` (UUID PK), `user_id`, `storage_bucket` (DEFAULT `'consumer-health-docs'`), `storage_object_path` (UNIQUE NOT NULL), `file_name` (NOT NULL), `mime_type` (NOT NULL), `file_size_bytes` (`> 0 AND <= 10485760`), `document_type` (`'lab_report' | 'ultrasound' | 'prescription' | 'consultation_note' | 'other'`), `document_date`, `notes`, `created_at`, `updated_at`, index `health_documents_user_created_idx`.
6. `public.consumer_appointments`: `id` (UUID PK), `user_id`, `appointment_at` (TIMESTAMPTZ NOT NULL), `doctor_or_clinic` (NOT NULL), `location_or_link`, `notes`, `status` (`'upcoming' | 'completed' | 'cancelled'`), `created_at`, `updated_at`, index `consumer_appointments_user_at_idx`.

### 2. Row Level Security Enabled on All User-Owned Tables
Verified (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY` on all 6 tables, plus `REVOKE ALL ... FROM PUBLIC, anon`, `GRANT SELECT, INSERT, UPDATE, DELETE ... TO authenticated`, and `GRANT ALL ... TO service_role`).

### 3. `SELECT`, `INSERT`, `UPDATE`, and `DELETE` Policies Enforce `auth.uid() = user_id`
Verified: All 6 tables define `FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id)`. In PostgreSQL RLS, `FOR ALL` covers `SELECT`, `INSERT`, `UPDATE`, and `DELETE`, with `USING` governing reads/updates/deletes and `WITH CHECK` governing inserts/updates.

### 4. Cross-User Isolation
Verified:
- `PUBLIC` and `anon` have zero table privileges and no RLS policies.
- `authenticated` queries are constrained by `auth.uid() = user_id`.
- Application routes use `requireConsumerContext()` -> `createConsumerAuthedClient(accessToken)` (anon key + user's `Bearer` JWT) rather than `supabaseAdmin` for all CRUD, plus explicit `.eq("user_id", ctx.user.id)` filters.

### 5. Foreign Keys to `auth.users`
Verified:
- All 6 Phase 3 tables reference `auth.users(id) ON DELETE CASCADE`.
- `consumer_orders.user_id` and `consumer_entitlements.user_id` reference `auth.users(id) ON DELETE SET NULL`.

### 6. Nullable `user_id` Changes on `consumer_orders` and `consumer_entitlements`
Verified against `landing/supabase/phase2_consumer_commerce.sql`:
- Both `consumer_orders.user_id` and `consumer_entitlements.user_id` are already defined as `UUID NULL` in Phase 2.
- The Phase 3 `DO $$` block only adds `consumer_orders_user_id_fkey` and `consumer_entitlements_user_id_fkey` (`ON DELETE SET NULL`) if the tables exist and the constraints do not yet exist.
- Existing guest commerce records (`user_id IS NULL`) are preserved untouched, and future consumer account deletion sets `user_id = NULL` rather than deleting financial order history.

### 7. Private Bucket `consumer-health-docs`
Verified: `INSERT INTO storage.buckets (id, name, public) VALUES ('consumer-health-docs', 'consumer-health-docs', false) ON CONFLICT (id) DO UPDATE SET public = false;` guarantees `public = false` even if a bucket with that ID already existed.

### 8. Storage Policies Enforce Document Folder Ownership
Verified: `storage.objects` policies for `SELECT`, `INSERT`, and `DELETE` (`TO authenticated`) all enforce:
`bucket_id = 'consumer-health-docs' AND (storage.foldername(name))[1] = auth.uid()::text`.
No `UPDATE` policy is granted on `storage.objects`, and server-side uploads in `landing/src/app/api/my-journey/documents/route.js` always write to `${ctx.user.id}/${docId}_${safeName}` with `upsert: false`.

### 9. Signed URL Generation Ownership Check
Verified in `landing/src/app/api/my-journey/documents/[id]/download/route.js`:
1. Authenticates caller via `requireConsumerContext()`.
2. Queries `health_documents` via the user's RLS client with `.eq("id", id).eq("user_id", ctx.user.id).maybeSingle()`.
3. Checks `doc.storage_object_path.startsWith(`${ctx.user.id}/`)` (returns `403` on mismatch).
4. Generates a 120-second signed URL via `ctx.client.storage.from(doc.storage_bucket || "consumer-health-docs").createSignedUrl(doc.storage_object_path, 120)`.

### 10. Account Deletion & Export Isolation
- **Export (`GET /api/my-journey/export`):** Uses `requireConsumerContext()` (`ctx.client` with user JWT + RLS) and `.eq("user_id", user.id)` across all 6 tables, returning `Cache-Control: no-store`. Cannot read another user's records.
- **Deletion (`DELETE /api/my-journey/account`):** Requires exact `confirmationText === "DELETE MY ACCOUNT"`, fetches document paths via `ctx.client` scoped to `.eq("user_id", ctx.user.id)`, deletes only those paths from `consumer-health-docs`, deletes `ctx.user.id` via `supabaseAdmin.auth.admin.deleteUser(ctx.user.id)` (cascading all 6 user tables and nullifying commerce `user_id`), and clears `sora_consumer_at` / `sora_consumer_rt` cookies.

### 11. Clinic CRM & Superadmin Schemas Untouched
Verified: Zero DDL/DML statements touch `clinic_registry`, `assessments`, `leads`, `sora_packages`, or clinic storage buckets (`logos`, `reports`).

### 12. Phase 2 Staging Schema Compatibility, Idempotency & Rollback
- **Phase 2 Compatibility:** Fully compatible with `landing/supabase/phase2_consumer_commerce.sql`; the `DO $$` FK block checks `information_schema.tables` and `pg_constraint` before altering `consumer_orders` and `consumer_entitlements`.
- **Idempotency:** Safe to re-run (`CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`, guarded `DO $$` constraint block, `DROP POLICY IF EXISTS` + `CREATE POLICY`, `ON CONFLICT (id) DO UPDATE SET public = false`).
- **Rollback Implications:** Dropping the 6 Phase 3 tables and `consumer-health-docs` bucket permanently deletes all Phase 3 staging consumer journey records and uploaded health files, while dropping `consumer_orders_user_id_fkey` and `consumer_entitlements_user_id_fkey` preserves all Phase 2 commerce records.

---

## 3. Exact Manual Staging Migration Instructions (`sora-staging` Only)

1. Confirm you are signing into the **`sora-staging`** project (`ivkxtuoaxbcerrckbwwt`, `https://ivkxtuoaxbcerrckbwwt.supabase.co`) — **never** production.
2. Open **Supabase Dashboard -> SQL Editor -> New query**.
3. Copy the entire contents of `landing/supabase/phase3_consumer_journey.sql` and click **Run**.
4. Verify in **Table Editor** that all 6 tables exist with **RLS enabled**:
   - `consumer_profiles`
   - `cycle_records`
   - `daily_journal_entries`
   - `medication_records`
   - `health_documents`
   - `consumer_appointments`
5. Verify in **Storage -> Buckets** that `consumer-health-docs` exists with **Public: No**.
6. If rollback on `sora-staging` is ever needed:
   ```sql
   DELETE FROM storage.objects WHERE bucket_id = 'consumer-health-docs';
   DELETE FROM storage.buckets WHERE id = 'consumer-health-docs';
   DROP TABLE IF EXISTS
     public.consumer_appointments,
     public.health_documents,
     public.medication_records,
     public.daily_journal_entries,
     public.cycle_records,
     public.consumer_profiles;
   ALTER TABLE public.consumer_orders DROP CONSTRAINT IF EXISTS consumer_orders_user_id_fkey;
   ALTER TABLE public.consumer_entitlements DROP CONSTRAINT IF EXISTS consumer_entitlements_user_id_fkey;
   ```
