# SORA — Phase 3 Database Migration Review

**Migration File:** `landing/supabase/phase3_consumer_journey.sql`  
**Target Staging Project:** `sora-staging` (`ivkxtuoaxbcerrckbwwt`)  
**Status:** Pending Manual Review & Execution (Not yet applied)  
**Date:** 2026-12-03  

---

## 1. Existing Schema Compatibility

- **Isolation:** Phase 3 creates 6 new `public` tables (`consumer_profiles`, `cycle_records`, `daily_journal_entries`, `medication_records`, `health_documents`, `consumer_appointments`) and 1 private storage bucket (`consumer-health-docs`). Zero clinic CRM tables (`clinic_registry`, `assessments`, `leads`, `sora_packages`) or public `logos` / clinic `reports` buckets are touched.
- **Commerce FK Linking:** Conditionally adds nullable `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL` to `consumer_orders` and `consumer_entitlements` (from `phase2_consumer_commerce.sql`) only if the tables exist and constraints are absent. Existing guest orders (`user_id IS NULL`) are unaffected.

---

## 2. Foreign-Key Correctness & Cascade Behavior

- Every consumer-owned table references `auth.users(id) ON DELETE CASCADE`.
- When an authenticated user confirms account deletion (`DELETE /api/my-journey/account`), the application first removes all files in `consumer-health-docs/<userId>/*` from Supabase Storage, then calls `supabaseAdmin.auth.admin.deleteUser(userId)`, which cascades deletion cleanly across all 6 `consumer_*` tables while setting `user_id = NULL` on financial order records (`ON DELETE SET NULL`) to preserve accounting integrity.

---

## 3. RLS Coverage & Cross-User Isolation

- **Row Level Security:** Enabled on all 6 consumer tables.
- **Role Privileges:** `REVOKE ALL ... FROM PUBLIC, anon;` and `GRANT SELECT, INSERT, UPDATE, DELETE ... TO authenticated;`.
- **Policies:** Single `FOR ALL TO authenticated` policy per table enforcing `USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id)`.
- **Result:** Anonymous users (`anon`) have zero table access; authenticated users cannot read, insert, update, or delete another user's profile, cycle, journal, medication, document, or appointment records.

---

## 4. Storage Security (`consumer-health-docs`)

- Bucket `consumer-health-docs` is created with `public = false` (`ON CONFLICT (id) DO UPDATE SET public = false`).
- `storage.objects` policies restrict `SELECT`, `INSERT`, and `DELETE` to `authenticated` users where `(storage.foldername(name))[1] = auth.uid()::text`.
- Server-side document uploads always construct paths as `${user.id}/${documentId}_${safeFileName}` and verify ownership before generating short-lived (120s) signed download URLs.

---

## 5. Rollback & Data Deletion Implications

- **WARNING:** Rolling back Phase 3 permanently deletes all consumer profiles, cycle logs, journal entries, medication logs, appointments, and uploaded health documents in `sora-staging`.
- Safe staging rollback order:
  1. `DELETE FROM storage.objects WHERE bucket_id = 'consumer-health-docs';`
  2. `DELETE FROM storage.buckets WHERE id = 'consumer-health-docs';`
  3. `DROP TABLE IF EXISTS public.consumer_appointments, public.health_documents, public.medication_records, public.daily_journal_entries, public.cycle_records, public.consumer_profiles;`
  4. `ALTER TABLE public.consumer_orders DROP CONSTRAINT IF EXISTS consumer_orders_user_id_fkey;`
  5. `ALTER TABLE public.consumer_entitlements DROP CONSTRAINT IF EXISTS consumer_entitlements_user_id_fkey;`
