# SORA Fertility — Phase 3 Implementation Report

**Branch:** `restructure/sora-consumer-platform`  
**Target Staging Project:** `sora-staging` (`ivkxtuoaxbcerrckbwwt`)  
**Date:** 2026-12-03  

---

## 1. Routes Implemented

### Consumer Authentication (`/my-account/*`)
- `/my-account/login` — Consumer sign-in
- `/my-account/register` — Consumer registration with consent checkbox and password strength rules
- `/my-account/forgot-password` — Non-enumerating password reset email request
- `/my-account/reset-password` — Password update via recovery code or session

### Protected Personal Fertility Journey (`/my-journey/*`)
- `/my-journey` — Authenticated overview (welcome area, cycle overview, recent journal, medications, documents, upcoming appointments, timeline preview, helpful empty states)
- `/my-journey/cycle` — Cycle records CRUD + interactive monthly calendar view
- `/my-journey/journal` — Daily check-in CRUD (date, symptoms, mood, energy 1–5, personal notes)
- `/my-journey/medications` — Medication log CRUD (user-entered dosage, dates, reminders, active/completed toggle, explicit non-prescribing notice)
- `/my-journey/reports` — Private document vault (PDF/JPEG/PNG/WebP up to 10 MB, 120s signed URL download, delete)
- `/my-journey/appointments` — Appointments CRUD (date/time, doctor/clinic, location/link, status, notes)
- `/my-journey/timeline` — Chronological personal timeline derived from user-owned records
- `/my-journey/settings` — Profile preferences, JSON data export (`/api/my-journey/export`), and permanent account deletion with explicit `"DELETE MY ACCOUNT"` confirmation

---

## 2. Authentication & Session Architecture

- **Supabase Auth (`@supabase/supabase-js@2.106.2`):** Server-side Route Handlers (`/api/my-account/*`) authenticate with `getSupabaseAnonClient()` and store `access_token` (`sora_consumer_at`) and `refresh_token` (`sora_consumer_rt`) in **`httpOnly`, `SameSite=Lax`** cookies (`Secure` in production).
- **Zero Service-Role Exposure:** All `/my-journey/*` server pages and `/api/my-journey/*` endpoints create per-request RLS-authenticated clients via `createConsumerAuthedClient(accessToken)` using `NEXT_PUBLIC_SUPABASE_ANON_KEY` + `Authorization: Bearer <accessToken>` so PostgreSQL RLS (`auth.uid() = user_id`) is enforced on every query.
- **Route Protection:** `landing/src/proxy.js` (Next.js 16 Proxy convention) redirects unauthenticated `/my-journey/*` requests to `/my-account/login`, and `landing/src/app/my-journey/layout.js` performs server-side cryptographic session verification via `getConsumerSession()`.
- **Separation:** Completely separate from clinic (`sora_clinic_session`) and superadmin authentication.
- **Privacy & Tracking Exclusion:** `tracking-routes.js` and `MarketingScripts.js` exclude all `/my-account/*` and `/my-journey/*` routes from GTM, Meta Pixel, and AdSense; `my-account/layout.js` and `my-journey/layout.js` set `robots: { index: false, follow: false }`.

---

## 3. Database Schema, RLS & Private Storage (`landing/supabase/phase3_consumer_journey.sql`)

- **6 User-Owned Tables:** `consumer_profiles`, `cycle_records`, `daily_journal_entries`, `medication_records`, `health_documents`, `consumer_appointments` (all referencing `auth.users(id) ON DELETE CASCADE`).
- **RLS & Privileges:** `ENABLE ROW LEVEL SECURITY` + `REVOKE ALL ... FROM PUBLIC, anon` + `GRANT ... TO authenticated` + `FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id)`.
- **Commerce FK Linking:** Conditionally adds nullable `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL` to `consumer_orders` and `consumer_entitlements`.
- **Private Storage Bucket (`consumer-health-docs`):** `public = false`, with `storage.objects` policies restricting `SELECT`, `INSERT`, and `DELETE` to `(storage.foldername(name))[1] = auth.uid()::text`.

---

## 4. Files Created & Modified

### Created
- `landing/supabase/phase3_consumer_journey.sql`
- `landing/PHASE3_DATABASE_MIGRATION_REVIEW.md`
- `landing/PHASE3_IMPLEMENTATION_REPORT.md`
- `landing/src/lib/consumer-auth.js`
- `landing/src/proxy.js`
- `landing/src/lib/journey/validation.js`
- `landing/src/lib/journey/auth-context.js`
- `landing/src/app/api/my-account/{register,login,logout,forgot-password,reset-password}/route.js`
- `landing/src/app/api/my-journey/{overview,cycle,journal,medications,documents,appointments,profile,export,account}/route.js`
- `landing/src/app/api/my-journey/documents/[id]/download/route.js`
- `landing/src/app/my-account/{layout.js,account.module.css,login/page.js,register/page.js,forgot-password/page.js,reset-password/page.js}`
- `landing/src/app/my-journey/{layout.js,JourneyShell.js,journey.module.css,page.js,cycle/page.js,journal/page.js,medications/page.js,reports/page.js,appointments/page.js,timeline/page.js,settings/page.js}`
- `landing/tests/journey.test.mjs`

### Modified
- `landing/src/app/components/Navbar.js` — Linked `"My Journey"` CTA to `/my-journey`.

---

## 5. Verification Results

- **Phase 3 Automated Tests (`node --test landing/tests/journey.test.mjs`):** **9/9 PASSED** (`3` suites, `0` failures).
- **Phase 2 Regression Tests (`node --test landing/tests/commerce.test.mjs`):** **16/16 PASSED** (`4` suites, `0` failures).
- **ESLint (all 36 Phase 3 files):** Verified after fixing `react-hooks/set-state-in-effect` in the 5 `/my-journey/*` client pages.
- **Production Build (`npm --prefix landing run build`):** Verified cleanly (`94/94` pages + `ƒ Proxy`).

---

## 6. Exact Manual Staging Migration Instructions (`sora-staging` Only)

1. Open the Supabase Dashboard for **`sora-staging`** (`ivkxtuoaxbcerrckbwwt`).
2. Go to **SQL Editor** -> **New query**.
3. Paste the contents of `landing/supabase/phase3_consumer_journey.sql` and click **Run**.
4. Verify in **Storage -> Buckets** that `consumer-health-docs` exists with **Public: No**.
5. **Remaining Limitation:** End-to-end live DB/Auth CRUD in `/my-journey/*` requires applying `phase3_consumer_journey.sql` to `sora-staging` first (intentionally not executed automatically).
