# SORA Phase 3 — Suite C Test Plan

**Project:** `D:\SORA` (`landing/`)  
**Branch:** `restructure/sora-consumer-platform`  
**Target:** `http://localhost:3000` -> `sora-staging` (`ivkxtuoaxbcerrckbwwt`)  
**Date:** 2026-12-04  

---

## 1. Pre-Test Inspection Findings

Inspected `landing/src/lib/journey/validation.js` and `landing/src/app/api/my-journey/{overview,profile,cycle,journal,medications,appointments}/route.js`:

1. **Confirmed Defects Relevant to Suite C:**
   - **Cycle (`cycle/route.js`):** Missing `PATCH` handler to update an existing cycle record.
   - **Journal (`journal/route.js`):** Supports upsert via `POST` on `(user_id, entry_date)`, but lacks `PATCH` by record `id`.
   - **Medications (`medications/route.js`):** `PATCH` only accepts `{ id, status }` (`active` | `completed`) and cannot update medication details (`medication_name`, `dosage_text`, `schedule_notes`, `start_date`, `end_date`, `reminder_enabled`, `reminder_time`, `notes`).
   - **Appointments (`appointments/route.js`):** `PATCH` only accepts `{ id, status }` (`upcoming` | `completed` | `cancelled`) and cannot update appointment details (`appointment_at`, `doctor_or_clinic`, `location_or_link`, `notes`).
   - **Profile (`profile/route.js`):** Accepts non-string `display_name`/`timezone`/`locale` by silently coercing instead of rejecting malformed field types with `400`.
   - **Mutation Ownership / Missing ID Feedback:** `DELETE` and `PATCH` handlers on missing or foreign-owned UUIDs should return `404` when zero rows match (via `.select("id")`) rather than returning `200 { success: true }` on `DELETE`.

---

## 2. Test Execution Strategy & Data Safety

- **Disposable Test Accounts:** Create two temporary staging accounts (`suite_c_a_<ts>@example.com` and `suite_c_b_<ts>@example.com`) via `sora-staging` Admin API (`email_confirm: true`), then sign in through `POST http://localhost:3000/api/my-account/login` to obtain real `httpOnly` session cookies (`sora_consumer_at`, `sora_consumer_rt`).
- **Preservation Guarantee:** All existing user records — including the existing cycle record dated `2026-11-22` — remain completely untouched. Only records created for `User A` and `User B` in this run are deleted during cleanup, followed by deleting only the two temporary test accounts.

---

## 3. Suite C Test Cases

### Module 1 — Profile (`/api/my-journey/profile`)
1. `GET /api/my-journey/profile` returns authenticated user's email and profile (`200`).
2. `PATCH /api/my-journey/profile` updates `display_name`, `timezone`, `locale` (`200`), persisted across subsequent `GET`.
3. Invalid payload (non-object or invalid field types/empty timezone) returns `400`.
4. Unauthenticated `GET`/`PATCH` returns `401`.
5. `User A` cannot read or update `User B`'s profile (queries/mutations strictly scoped to `ctx.user.id` + RLS).

### Module 2 — Cycle Records (`/api/my-journey/cycle`)
1. `POST` valid cycle (`period_start`, `period_end`, `flow_intensity`, `notes`) -> `201`.
2. `POST` invalid date range (`period_end < period_start`) or missing `period_start` -> `400`.
3. `GET` returns created record (`200`).
4. `PATCH` updates `period_end`, `flow_intensity`, `notes` (`200`) and persists.
5. `GET /api/my-journey/overview` reflects updated cycle in `cycles` and `timeline`.
6. `DELETE ?id=<id>` removes only the test record (`200`); `DELETE` again returns `404`.
7. Existing `2026-11-22` cycle record is untouched.

### Module 3 — Daily Journal (`/api/my-journey/journal`)
1. `POST` valid entry (`entry_date`, `symptoms`, `mood`, `energy_level`, `notes`) -> `201`.
2. `POST` invalid `energy_level` (`6`) or invalid date -> `400`.
3. `GET` returns created entry (`200`).
4. `PATCH` updates entry by `id` (and `POST` upserts by `(user_id, entry_date)`) -> `200`/`201` and persists.
5. `DELETE ?id=<id>` deletes entry (`200`).

### Module 4 — Medications (`/api/my-journey/medications`)
1. `POST` valid medication (`medication_name`, `dosage_text`, `schedule_notes`, `start_date`, `end_date`, `reminder_enabled`, `reminder_time`, `notes`) -> `201`.
2. `POST` missing `medication_name` or `end_date < start_date` -> `400`.
3. `GET` returns created record (`200`).
4. `PATCH` updates medication details (`dosage_text`, `schedule_notes`, `status`, `notes`) -> `200` and persists.
5. `DELETE ?id=<id>` deletes record (`200`).

### Module 5 — Appointments (`/api/my-journey/appointments`)
1. `POST` valid appointment (`appointment_at`, `doctor_or_clinic`, `location_or_link`, `notes`, `status`) -> `201`.
2. `POST` missing `doctor_or_clinic` or invalid `appointment_at` -> `400`.
3. `GET` returns created record (`200`).
4. `PATCH` updates appointment details (`doctor_or_clinic`, `location_or_link`, `status`, `notes`) -> `200` and persists.
5. `DELETE ?id=<id>` deletes record (`200`).

### Module 6 — Overview, Timeline & Empty States (`/api/my-journey/overview`)
1. Empty state check on fresh `User A` (before creating records): `cycles`, `journal`, `medications`, `documents`, `appointments`, `timeline` all `[]` (`200`).
2. After creating cycle, journal, medication, and appointment records: `/api/my-journey/overview` returns all records and chronologically descending `timeline` events with accurate dates.
3. After updating and deleting test records: overview & timeline reflect updates and removals cleanly.

### Module 7 — Two-User Isolation & RLS Security (`User A` vs `User B`)
1. `User B` creates profile, cycle, journal, medication, and appointment records.
2. `User A` calls `GET /api/my-journey/overview`, `/cycle`, `/journal`, `/medications`, `/appointments` -> zero `User B` records returned.
3. `User A` attempts `PATCH` and `DELETE` against `User B`'s record IDs -> all return `404` (0 rows affected); `User B` verifies all records remain unchanged.
4. Direct Supabase client call using `User A`'s JWT (`createConsumerAuthedClient`) querying `User B`'s `user_id` -> RLS returns `0` rows; direct `INSERT` with `user_id = User B` fails RLS `WITH CHECK` (`42501`).
5. Malformed UUID IDs return `400`; unauthenticated requests return `401`; no tokens/secrets appear in responses.
