# SORA Fertility — Phase 10: Care Booking & Clinician Network Schema, RLS & Recovery Guide

**Migration file:** `landing/supabase/phase10_care_booking_network.sql`  
**Status:** Unexecuted additive SQL migration (review and run on **staging** first).  
**Preservation Guarantee:** Does not alter, rename, drop, or relax RLS on any existing SORA tables (`consumer_appointments`, `clinic_registry`, `membership_plans`, `user_memberships`, `membership_events`, `consumer_orders`, `consumer_payments`, `consumer_entitlements`, `consumer_profiles`, `health_documents`, `consumer_assessment_results`).

---

## 1. Entity Relationship Overview

```mermaid
erDiagram
    PROFESSIONAL_CATEGORIES ||--o{ CLINICIAN_PROFILES : categorises
    PROFESSIONAL_CATEGORIES ||--o{ CONSULTATION_SERVICES : scopes
    CLINIC_REGISTRY |o--o{ CARE_CLINICS : "legacy_clinic_id (TEXT, optional)"
    CLINICIAN_PROFILES ||--|| CLINICIAN_ACCOUNTS : "1:1 private identity"
    AUTH_USERS |o--o| CLINICIAN_ACCOUNTS : "auth_user_id (UUID)"
    CLINICIAN_PROFILES ||--o{ CLINICIAN_VERIFICATION_DOCUMENTS : "private KYC"
    CLINICIAN_PROFILES ||--o{ CLINICIAN_CLINIC_ASSOCIATIONS : practices_at
    CARE_CLINICS ||--o{ CLINICIAN_CLINIC_ASSOCIATIONS : hosts
    CLINICIAN_PROFILES ||--o{ CLINICIAN_SERVICE_ASSIGNMENTS : offers
    CONSULTATION_SERVICES ||--o{ CLINICIAN_SERVICE_ASSIGNMENTS : assigned_as
    CLINICIAN_PROFILES ||--o{ CLINICIAN_AVAILABILITY_RULES : schedules
    CLINICIAN_PROFILES ||--o{ CLINICIAN_BLOCKED_SLOTS : blocks
    AUTH_USERS ||--o{ CONSULTATION_BOOKINGS : books_as_consumer
    CLINICIAN_PROFILES ||--o{ CONSULTATION_BOOKINGS : assigned_clinician
    CONSULTATION_SERVICES ||--o{ CONSULTATION_BOOKINGS : booked_service
    CARE_CLINICS |o--o{ CONSULTATION_BOOKINGS : in_person_location
    CONSULTATION_BOOKINGS ||--o{ BOOKING_STATUS_HISTORY : transitions
    CONSULTATION_BOOKINGS ||--o{ BOOKING_CLINICAL_NOTES : private_notes
    CONSULTATION_BOOKINGS ||--o{ BOOKING_SHARED_DOCUMENTS : explicit_consent
    HEALTH_DOCUMENTS ||--o{ BOOKING_SHARED_DOCUMENTS : shared_doc
    CONSULTATION_BOOKINGS ||--o{ BOOKING_SHARED_ASSESSMENTS : explicit_consent
    CONSUMER_ASSESSMENT_RESULTS ||--o{ BOOKING_SHARED_ASSESSMENTS : shared_assessment
    MEMBERSHIP_PLANS ||--o{ MEMBERSHIP_CONSULTATION_BENEFIT_RULES : configures
    USER_MEMBERSHIPS ||--o{ MEMBERSHIP_CONSULTATION_CREDIT_LEDGER : tracks_credits
    MEMBERSHIP_CONSULTATION_BENEFIT_RULES ||--o{ MEMBERSHIP_CONSULTATION_CREDIT_LEDGER : governs
    CONSULTATION_BOOKINGS |o--o{ MEMBERSHIP_CONSULTATION_CREDIT_LEDGER : redeems_or_restores
    CONSULTATION_BOOKINGS ||--o{ CONSULTATION_PAYMENTS : paid_via
    CONSULTATION_PAYMENTS ||--o{ CONSULTATION_REFUNDS : refunded_via
    CONSULTATION_BOOKINGS ||--o| CLINICIAN_SETTLEMENT_LEDGER : operational_settlement
    CONSULTATION_BOOKINGS ||--o{ CONSULTATION_NOTIFICATIONS : dispatches
```

---

## 2. Purpose of Every New Table (22 Additive Tables)

### Directory & Catalogue
1. **`public.professional_categories`**: Distinguishes regulated medical specialties (`is_medical = true`: Fertility Specialists, Obstetrics & Gynaecology) from allied wellness disciplines (`is_medical = false`: Nutrition, Fertility Yoga, Pelvic Physiotherapy).
2. **`public.care_clinics`**: Public-safe practice locations (`city`, `address_line`, `map_url`, `checkin_instructions`). Optionally references `public.clinic_registry(clinic_id)` (`TEXT`) via `legacy_clinic_id` (`ON DELETE SET NULL ON UPDATE CASCADE`) without touching B2B widget credentials or usage counters. Enforces `is_published = false OR verification_status = 'verified'`.
3. **`public.clinician_profiles`**: **Strictly approved public directory columns only.** Contains zero private email addresses, mobile numbers, auth identifiers, verification documents, or internal notes. Enforces `is_published = false OR verification_status = 'verified'`.
4. **`public.clinician_accounts`**: **Strictly private table** (`REVOKE ALL` from `PUBLIC, anon, authenticated`). Links `clinician_id` to Supabase Auth `auth.users(id)` (`auth_user_id`), `private_email`, `private_phone`, `account_status` (`pending`, `active`, `suspended`, `revoked`), `onboarding_notes`, and `profile_update_request`. Stores **zero passwords or password hashes**.
5. **`public.clinician_verification_documents`**: **Strictly private table** storing credential/KYC file metadata in private bucket `clinician-verification-docs` and Superadmin review state (`pending`, `approved`, `rejected`, `expired`).
6. **`public.clinician_clinic_associations`**: Maps verified clinicians to `care_clinics`, enforcing at most one active primary clinic per clinician (`clinician_clinic_one_primary_uidx`).
7. **`public.consultation_services`**: Platform consultation catalogue defining duration, online/in-person support, default standard/member fees in integer paise, `credit_eligible`, `cancellation_window_hours` (strict `snake_case`), `min_notice_hours`, and `buffer_minutes`.
8. **`public.clinician_service_assignments`**: Per-clinician service pricing (`standard_fee_paise`, `member_fee_paise`), duration, buffer, mode flags, and credit eligibility (`UNIQUE(clinician_id, service_id)`).

### Availability, Concurrency-Safe Booking & Consent
9. **`public.clinician_availability_rules`**: Weekly recurring schedules (`day_of_week` 0–6, `start_time`, `end_time`, `break_ranges` JSONB, `advance_booking_days`, `min_notice_hours`) interpreted in `clinician_profiles.scheduling_timezone`. Requires `care_clinic_id` whenever `consultation_mode` includes `'in_person'`.
10. **`public.clinician_blocked_slots`**: Leave, holiday, and ad-hoc UTC unavailability windows indexed via GiST (`tstzrange(starts_at, ends_at, '[)')`).
11. **`public.consultation_bookings`**: Core booking record storing UTC `slot_start_at`/`slot_end_at`, preserved `clinician_timezone` and `consumer_timezone`, integer-paise financial snapshot, reservation TTL, idempotency key, payment status, explicit health-record consent defaults, and PostgreSQL GiST exclusion constraint against overlapping slots.
12. **`public.booking_status_history`**: Immutable transition log recording `from_status`, `to_status`, `reason`, `actor_type`, and `actor_id`.
13. **`public.booking_clinical_notes`**: **Strictly separated private table** (`note_visibility = 'clinician_private'`) accessible only to the assigned verified clinician on `confirmed`/`completed` bookings (and `service_role`). Consumers have zero read/write access.
14. **`public.booking_shared_documents`**: Referential consent join table linking `consultation_bookings(id)` to `health_documents(id)` with trigger-enforced consumer ownership and `consent_shared_records = true`.
15. **`public.booking_shared_assessments`**: Referential consent join table linking `consultation_bookings(id)` to `consumer_assessment_results(id)` with trigger-enforced consumer ownership and `consent_shared_records = true`.

### Membership Credits, Payments, Operational Settlement & Audit
16. **`public.membership_consultation_benefit_rules`**: Configurable SORA+ benefit definitions linked to `public.membership_plans(id)` supporting allowance quantities, eligible categories/services, reset periods (`membership_term`, `monthly`, `annual`), carry-forward rules, timely-cancellation restoration rules, and integer basis-point discounts (`member_discount_bps` 0–10000).
17. **`public.membership_consultation_credit_ledger`**: Auditable credit ledger (`allocation`, `redemption`, `restoration`, `expiration`, `adjustment`). Consumers have `SELECT`-only access to their own rows; all writes occur atomically on the server/DB with unique `idempotency_key` and partial unique indexes preventing duplicate allocations, redemptions, or restorations.
18. **`public.consultation_payments`**: Razorpay consultation payment tracking in integer paise (`UNIQUE(razorpay_order_id)`, `UNIQUE(razorpay_payment_id)`, `UNIQUE(idempotency_key)`, at most one captured payment per booking).
19. **`public.consultation_refunds`**: Razorpay refund records in integer paise linked to `consultation_payments(id)` and `consultation_bookings(id)`.
20. **`public.clinician_settlement_ledger`**: **Operational accounting ledger only** (`settlement_mode = 'manual_operational'`, `UNIQUE(booking_id)`). Tracks `gross_paise`, `tax_paise`, `refund_paise`, `sora_fee_paise`, `tds_withheld_paise`, and `net_payable_paise`. No automated payouts are executed.
21. **`public.consultation_notifications`**: Idempotent notification dispatch log (`channel IN ('email', 'whatsapp')`, `UNIQUE(idempotency_key)`) backed by Resend today and extensible for future WhatsApp delivery.
22. **`public.care_audit_log`**: Immutable administrative and compliance audit trail across all Care Network entities.

---

## 3. Booking Lifecycle & Status Transitions

Valid statuses on `public.consultation_bookings`:
- `reserved`: Temporary hold (`reservation_expires_at` required) when `payable_paise = 0` prior to credit redemption confirmation.
- `pending_payment`: Temporary hold (`reservation_expires_at` required) awaiting verified Razorpay capture.
- `confirmed`: Confirmed consultation. Protected by `consultation_bookings_confirmed_payment_guard_check`:
  - Either `payable_paise = 0 AND payment_status = 'not_required'` (e.g., SORA+ credit redeemed), **or**
  - `payable_paise > 0 AND payment_status IN ('paid', 'partially_refunded', 'refunded')`.
  - A browser callback alone can never mark a paid booking `confirmed`.
- `expired`: Terminal state reached when `reservation_expires_at <= NOW()` without confirmation (`release_expired_booking_reservations`). Releases the GiST slot hold automatically.
- `cancelled`: Terminal state reached on consumer, clinician, or Superadmin cancellation. Releases the GiST slot hold automatically.
- `completed`: Terminal state reached after a `confirmed` consultation concludes.

PostgreSQL trigger `trg_enforce_consultation_booking_transition` enforces:
- `reserved -> pending_payment | confirmed | expired | cancelled`
- `pending_payment -> confirmed | expired | cancelled`
- `confirmed -> completed | cancelled`
- `expired`, `cancelled`, `completed` are terminal (zero outbound transitions).

---

## 4. Membership-Credit Lifecycle (Reusing Existing SORA+ Tables)

1. **Single Membership Source of Truth**: Uses existing `public.user_memberships` and `public.membership_plans` from `phase4_memberships.sql`.
2. **Configurable Allowances**: Superadmin defines `membership_consultation_benefit_rules` per `plan_id` (no hardcoded assumption of unlimited free consultations).
3. **Atomic Redemption (`public.redeem_membership_consultation_credit`)**:
   - Requires `p_explicit_consumer_choice = true`.
   - Locks `consultation_bookings` and `user_memberships` `FOR UPDATE`.
   - Verifies `user_memberships.status = 'active'`, `revoked_at IS NULL`, `starts_at <= NOW()`, and `(expires_at IS NULL OR expires_at > NOW())`.
   - Verifies `consultation_services.credit_eligible = true`, `clinician_service_assignments.credit_eligible = true`, and matching `rule.category_id` / `rule.service_id`.
   - Lazily allocates the period allowance (`term:<membership_id>`, `monthly:YYYY-MM`, or `annual:YYYY`) via `ON CONFLICT DO NOTHING` (`credit_ledger_one_allocation_per_period_uidx`).
   - Verifies available non-expired balance `>= 1`, inserts `-1` `redemption` (`credit_ledger_one_redemption_per_booking_uidx`), sets `payable_paise = 0`, confirms the booking, and records an operational `clinician_settlement_ledger` row.
4. **Idempotent Restoration (`public.restore_membership_consultation_credit`)**:
   - Restores `+1` credit linked via `related_ledger_id` to the exact `redemption` entry when an eligible timely cancellation (`slot_start_at >= NOW() + cancellation_window_hours` and `restore_on_timely_cancel = true`), clinician cancellation, failed payment, or reservation expiry occurs.
   - Protected against double restoration by `credit_ledger_one_restoration_per_redemption_uidx` and `credit_ledger_one_restoration_per_booking_uidx`.

---

## 5. Payment, Refund & Operational Settlement Lifecycle

1. **Single Payment Gateway**: Reuses the existing Razorpay client and webhook verification infrastructure (`provider = 'razorpay'`).
2. **Integer Paise Only**: Every monetary column across all tables uses `INTEGER` minor units (`_paise`) with non-negative `CHECK` constraints and deterministic arithmetic checks (`payable_paise = GREATEST(0, applied_base_fee_paise - discount_paise) + tax_paise`). Zero `FLOAT`, `REAL`, or `NUMERIC` currency floats are used.
3. **Server-Verified Capture (`public.confirm_consultation_booking_payment`)**:
   - Requires `verified_via IN ('signature', 'webhook', 'api')` and exact `amount_paise` + `currency` match against `consultation_bookings`.
   - Protected by `consultation_payments_one_captured_per_booking_uidx`.
   - Automatically writes a `manual_operational` row into `public.clinician_settlement_ledger` (`ON CONFLICT (booking_id) DO NOTHING`).
4. **No Automated Payouts**: `clinician_settlement_ledger.settlement_mode` is constrained to `'manual_operational'`. No live payout transfers or split-settlement routes are triggered.

---

## 6. RLS & Access-Control Matrix

All 22 tables have `ENABLE ROW LEVEL SECURITY` and `REVOKE ALL ... FROM PUBLIC, anon, authenticated`.

| Table | `anon` | `authenticated` (Consumer) | `authenticated` (Verified Clinician via `current_verified_clinician_id()`) | `service_role` (Verified Server / Superadmin) |
| --- | --- | --- | --- | --- |
| `professional_categories` | `SELECT` (`is_active = true`) | `SELECT` (`is_active = true`) | `SELECT` (`is_active = true`) | Full + Audit |
| `care_clinics` | `SELECT` (`verified` & `is_published`) | `SELECT` (`verified` & `is_published`) | `SELECT` (`verified` & `is_published`) | Full + Audit |
| `clinician_profiles` | `SELECT` (`verified` & `is_published`) | `SELECT` (`verified` & `is_published`) | `SELECT` published + own profile | Full + Audit |
| `clinician_accounts` | **NONE** | **NONE** | **NONE** (resolved server-side / via `SECURITY DEFINER` UID mapper) | Full + Audit |
| `clinician_verification_documents` | **NONE** | **NONE** | **NONE** | Full + Audit |
| `clinician_clinic_associations` | `SELECT` (active + published) | `SELECT` (active + published) | `SELECT` (active + published) | Full + Audit |
| `consultation_services` | `SELECT` (`status = 'active'`) | `SELECT` (`status = 'active'`) | `SELECT` (`status = 'active'`) | Full + Audit |
| `clinician_service_assignments` | `SELECT` (active + published) | `SELECT` (active + published) | `SELECT` (active + published) | Full + Audit |
| `clinician_availability_rules` | `SELECT` (active + published) | `SELECT` (active + published) | `SELECT` + `INSERT/UPDATE/DELETE` own schedule | Full + Audit |
| `clinician_blocked_slots` | **NONE** (private leave/holiday notes) | **NONE** | `SELECT` + `INSERT/UPDATE/DELETE` own blocked slots only | Full + Audit |
| `consultation_bookings` | **NONE** | `SELECT` own (`auth.uid() = user_id`) | `SELECT` assigned (`confirmed`/`completed`/`cancelled`) | Full + RPCs |
| `booking_status_history` | **NONE** | `SELECT` own booking history | `SELECT` assigned booking history | Full + RPCs |
| `booking_clinical_notes` | **NONE** | **NONE** | `SELECT/INSERT/UPDATE` own notes on assigned `confirmed`/`completed` bookings | Full + Audit |
| `booking_shared_documents` | **NONE** | `SELECT/INSERT/DELETE` own (trigger-validated) | `SELECT` assigned when `consent_shared_records = true` & `confirmed`/`completed` | Full + Audit |
| `booking_shared_assessments` | **NONE** | `SELECT/INSERT/DELETE` own (trigger-validated) | `SELECT` assigned when `consent_shared_records = true` & `confirmed`/`completed` | Full + Audit |
| `membership_consultation_benefit_rules` | `SELECT` (`is_active = true`) | `SELECT` (`is_active = true`) | `SELECT` (`is_active = true`) | Full + Audit |
| `membership_consultation_credit_ledger` | **NONE** | `SELECT` own (`auth.uid() = user_id`, **read-only**) | **NONE** | Full + RPCs |
| `consultation_payments` | **NONE** | `SELECT` own (`auth.uid() = user_id`, **read-only**) | **NONE** | Full + RPCs |
| `consultation_refunds` | **NONE** | `SELECT` own (`auth.uid() = user_id`, **read-only**) | **NONE** | Full + RPCs |
| `clinician_settlement_ledger` | **NONE** | **NONE** | **NONE** (served only via scoped server DTOs if enabled later) | Full + Audit |
| `consultation_notifications` | **NONE** | **NONE** | **NONE** | Full |
| `care_audit_log` | **NONE** | **NONE** | **NONE** | Full |

---

## 7. Clinician Authentication & Identity Isolation Model

- **Supabase Auth Identity (Zero Custom Passwords)**: Clinicians authenticate via Supabase Auth (`auth.users`). `public.clinician_accounts` contains **no plaintext password and no `password_hash` column**.
- **Dedicated Authorization Boundary**:
  - `public.clinician_accounts.auth_user_id` maps a Supabase Auth user to a `clinician_id`.
  - `public.current_verified_clinician_id()` (`SECURITY DEFINER SET search_path = ''`) resolves the caller's `clinician_id` **only** when `ca.auth_user_id = auth.uid() AND ca.account_status = 'active' AND cp.verification_status = 'verified'`.
  - Because `authenticated` has `REVOKE ALL` on `clinician_accounts`, consumers cannot query or enumerate `clinician_accounts`, while PostgreSQL RLS policies on `consultation_bookings`, `clinician_availability_rules`, `booking_clinical_notes`, and `booking_shared_*` securely enforce clinician assignment boundaries.
  - Self-booking prevention: `reserve_consultation_slot(...)` explicitly rejects bookings where `clinician_accounts.auth_user_id = p_user_id`.
- **Interaction Note with Phase 7 Trigger**: `phase7_consumer_profile_email_sync.sql` installs `trg_sync_consumer_profile_from_auth` on `auth.users`, which creates a baseline `consumer_profiles` row whenever any `auth.users` record is inserted. Clinician authorization never relies on `consumer_profiles`; it requires an explicit Superadmin-provisioned `clinician_accounts` row (`account_status = 'active'`) and verified `clinician_profiles` row. In Phase 5 (Clinician Portal), clinician sessions should use dedicated cookie names (`sora_clinician_at` / `sora_clinician_rt`) and `requireClinicianContext()` so clinician login never triggers consumer onboarding redirects.

---

## 8. Double-Booking Prevention, Timezones & DST Handling

### PostgreSQL Concurrency Authority
1. **`btree_gist` Exclusion Constraint**:
   ```sql
   CONSTRAINT consultation_bookings_no_overlap_excl
     EXCLUDE USING gist (
       clinician_id WITH =,
       tstzrange(slot_start_at, slot_end_at, '[)') WITH &&
     )
     WHERE (status IN ('reserved', 'pending_payment', 'confirmed'))
   ```
   - **Half-open intervals `[)`**: Back-to-back appointments (e.g., `[10:00, 10:30)` and `[10:30, 11:00)`) do not overlap (`&&` evaluates to `false`) and succeed cleanly, whereas any partial or full overlap (`[10:00, 10:30)` vs `[10:15, 10:45)` or `[10:00, 10:30)`) raises PostgreSQL exclusion violation `SQLSTATE 23P01`.
   - **Scoped to active states**: Once a reservation transitions to `expired` or `cancelled`, the slot is immediately bookable again while preserving the historical row.
2. **Unique Partial Index**: `consultation_bookings_active_clinician_start_uidx` on `(clinician_id, slot_start_at) WHERE status IN ('reserved', 'pending_payment', 'confirmed')`.
3. **Atomic `reserve_consultation_slot(...)` Transaction**:
   - Acquires `SELECT * FROM public.clinician_profiles WHERE id = p_clinician_id FOR UPDATE` to serialize concurrent requests per clinician.
   - Sweeps expired reservations (`release_expired_booking_reservations(p_now, p_clinician_id)`) inside the same transaction before validating buffers and inserting.

### Timezone & Daylight-Saving Time (DST) Handling
- **UTC Storage**: `slot_start_at`, `slot_end_at`, `reservation_expires_at`, and `clinician_blocked_slots` are stored strictly as UTC instants (`TIMESTAMPTZ`).
- **Context Preservation**: Both `clinician_timezone` (from `clinician_profiles.scheduling_timezone`, e.g., `'Asia/Kolkata'`) and `consumer_timezone` (e.g., `'Europe/London'` or `'America/New_York'`) are persisted on every booking for accurate display and notifications.
- **DST-Safe Schedule Evaluation**: Inside `reserve_consultation_slot`, PostgreSQL converts the UTC instants into the clinician's IANA timezone via `p_slot_start_at AT TIME ZONE v_clinician.scheduling_timezone` using PostgreSQL's IANA tzdata database. India (`Asia/Kolkata`, UTC+05:30) has no DST transitions; for international clinicians or consumers in DST-observing zones, UTC `TIMESTAMPTZ` duration check (`EXTRACT(EPOCH FROM (p_slot_end_at - p_slot_start_at))`) guarantees true elapsed consultation minutes never shrink or expand across spring-forward/fall-back boundaries.

---

## 9. Explicit Consumer Consent for Health Records

- Every booking defaults to `consent_shared_records = false`, `shared_document_ids = '{}'`, and `shared_assessment_ids = '{}'`.
- Check constraint `consultation_bookings_shared_records_require_consent_check` prohibits non-empty `shared_document_ids` or `shared_assessment_ids` when `consent_shared_records = false`.
- Consumers never automatically expose `cycle_records`, `daily_journal_entries`, `medication_records`, `health_documents`, or `consumer_assessment_results` by booking a consultation.
- Join tables `booking_shared_documents` and `booking_shared_assessments` enforce via `BEFORE INSERT OR UPDATE` triggers (`validate_booking_shared_document`, `validate_booking_shared_assessment`) that:
  1. The booking belongs to `shared_by_user_id`.
  2. `booking.consent_shared_records = true` and the booking is active.
  3. The referenced `health_documents` or `consumer_assessment_results` row belongs to that exact consumer (`user_id` match).
- Existing owner-only RLS policies on `health_documents` (`phase3`) and `consumer_assessment_results` (`phase9`) remain **100% untouched**. Clinician-facing APIs in Phase 5 must verify assigned `clinician_id`, `status IN ('confirmed', 'completed')`, `consent_shared_records = true`, and membership in `booking_shared_documents` / `booking_shared_assessments` before generating a short-lived signed URL or assessment snapshot.

---

## 10. Manual Staging Execution Order & Verification

> [!IMPORTANT]
> Execute migrations on the **staging** Supabase project first. Do not run against production until staging verification and subsequent phases are approved.

### Required Prerequisite Order
Ensure all unexecuted additive migrations are applied in strict chronological order in the Staging Supabase SQL Editor:
1. `landing/supabase/phase7_consumer_profile_email_sync.sql`
2. `landing/supabase/phase8_fertility_onboarding.sql`
3. `landing/supabase/phase9_consumer_assessment_history.sql`
4. `landing/supabase/phase10_care_booking_network.sql`

(`phase10_care_booking_network.sql` includes a fail-fast pre-flight block that aborts cleanly if `clinic_registry`, `phase3`, `phase4`, or `phase9` tables are missing.)

### Post-Migration Verification Queries (Staging SQL Editor)
```sql
-- 1. Confirm btree_gist and exclusion constraint exist
SELECT conname, pg_get_constraintdef(oid)
FROM pg_constraint
WHERE conrelid = 'public.consultation_bookings'::regclass
  AND contype = 'x';

-- 2. Confirm RLS is enabled across all 22 Phase 10 tables
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN (
    'professional_categories', 'care_clinics', 'clinician_profiles',
    'clinician_accounts', 'clinician_verification_documents',
    'clinician_clinic_associations', 'consultation_services',
    'clinician_service_assignments', 'clinician_availability_rules',
    'clinician_blocked_slots', 'consultation_bookings',
    'booking_status_history', 'booking_clinical_notes',
    'booking_shared_documents', 'booking_shared_assessments',
    'membership_consultation_benefit_rules',
    'membership_consultation_credit_ledger', 'consultation_payments',
    'consultation_refunds', 'clinician_settlement_ledger',
    'consultation_notifications', 'care_audit_log'
  );

-- 3. Confirm anon/authenticated have ZERO grants on sensitive private tables
SELECT table_name, grantee, privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND table_name IN (
    'clinician_accounts',
    'clinician_verification_documents',
    'clinician_settlement_ledger',
    'care_audit_log'
  )
  AND grantee IN ('anon', 'authenticated');
-- Expected: 0 rows returned
```

---

## 11. Rollback & Safe Recovery Guidance

> [!CAUTION]
> **Destructive rollback (`DROP TABLE`) is NOT safe once any real booking, credit redemption, payment, refund, clinical note, or settlement row has been written.** Dropping financial, clinical, or credit-ledger tables after live transactions causes irreversible accounting discrepancies, orphaned Razorpay payment references, uncompensated credit deductions, and loss of medical audit history.

### Case A — Empty Schema Rollback (Staging Only, Zero Rows Written)
Only if `SELECT COUNT(*) FROM public.consultation_bookings` and `SELECT COUNT(*) FROM public.consultation_payments` and `SELECT COUNT(*) FROM public.membership_consultation_credit_ledger` are all `0` in **staging**, objects can be removed in reverse dependency order (`booking_shared_*`, `booking_clinical_notes`, `booking_status_history`, `consultation_notifications`, `clinician_settlement_ledger`, `consultation_refunds`, `consultation_payments`, `ALTER TABLE consultation_bookings DROP CONSTRAINT consultation_bookings_credit_applied_id_fkey`, `membership_consultation_credit_ledger`, `membership_consultation_benefit_rules`, `consultation_bookings`, `clinician_blocked_slots`, `clinician_availability_rules`, `clinician_service_assignments`, `consultation_services`, `clinician_clinic_associations`, `clinician_verification_documents`, `clinician_accounts`, `clinician_profiles`, `care_clinics`, `professional_categories`, `care_audit_log`).

### Case B — Non-Destructive Containment & Recovery (When Booking or Financial Data Exists)
If an issue is discovered after bookings, credits, or payments exist:
1. **Freeze New Bookings Without Deleting Data**:
   ```sql
   UPDATE public.clinician_profiles SET is_published = false WHERE is_published = true;
   UPDATE public.consultation_services SET status = 'archived' WHERE status = 'active';
   ```
   This immediately stops new public discovery and blocks `reserve_consultation_slot(...)` while keeping all existing confirmed bookings, payment records, credit ledgers, and audit trails intact and readable by consumers and Superadmin.
2. **Release Stale Unpaid Holds**:
   ```sql
   SELECT public.release_expired_booking_reservations(NOW());
   ```
3. **Reconcile Pending Credits or Payments Forward**:
   - Use `public.restore_membership_consultation_credit(...)` with `p_restore_reason = 'admin_override'` to restore any affected SORA+ credits via auditable `+1` ledger entries (never `DELETE` ledger rows).
   - Process any required Razorpay refunds and record them in `public.consultation_refunds` and `public.care_audit_log`.
   - Apply forward-only `ALTER TABLE` / `CREATE OR REPLACE FUNCTION` hotfix migrations after exporting a full `pg_dump` backup of the Phase 10 tables.

---

## 12. Pre-Execution Hardening Corrections (Revision 2)

The migration was reviewed line by line before any staging execution. Corrections:

**Financial integrity**
- `reserve_consultation_slot` no longer accepts client prices, discounts, tax or payable amounts. Price is derived from `clinician_service_assignments`, the caller's deterministically resolved active membership, and active `membership_consultation_benefit_rules`. Optional `p_expected_payable_paise`, `p_expected_currency` and `p_pricing_snapshot` are only *assertions*: any disagreement raises `stale_or_manipulated_pricing_rejected`, `currency_mismatch` or `pricing_snapshot_mismatch`. The stored `pricing_snapshot` is the server's own.
- Clinician, service and assignment currencies must agree (`service_assignment_currency_mismatch`); currency columns are constrained to `^[A-Z]{3}$`.
- `consultation_bookings_credit_consistency_check` ties `credit_applied`/`credit_applied_id` to a zero-payable, `not_required` booking.

**Credits**
- All allocation/redemption/restoration for a user are serialised with `pg_advisory_xact_lock('sora_care_credit:<user>')`.
- `resolve_active_user_membership` picks one membership deterministically (rule's plan first, non-expiring, latest expiry, latest start, id) and locks it; free/revoked/expired/not-started rows are excluded.
- A second redemption on the same booking is rejected even with a different idempotency key (`duplicate_credit_redemption_for_booking`).
- Restoration requires the booking to be `cancelled`/`expired` (never live, including `admin_override`), is capped at the original redemption (`restoration_cannot_exceed_original_redemption`), and the timely-cancel test uses `cancelled_at`, not the time of the restore call.

**Availability**
- Buffers are symmetric: `GREATEST(existing.booked_buffer_minutes, incoming buffer)` is applied even when the incoming service has no buffer.
- `clinician_availability_rules_no_overlap_excl` (GiST) forbids overlapping active rules on a weekday; a trigger validates `break_ranges` (shape, order, inside window, non-overlapping).
- IANA timezones are validated (`assert_valid_iana_timezone`, triggers on `clinician_profiles`/`care_clinics`); slots whose local wall-clock duration differs from the UTC duration (DST spring-forward/fall-back) are rejected (`slot_straddles_dst_transition`).
- The `consultation_bookings_no_overlap_excl` GiST exclusion remains the final double-booking guard.

**Payments / refunds**
- `confirm_consultation_booking_payment` additionally checks booking ownership, order amount/currency, rejects zero-payable bookings, and raises `duplicate_payment_capture_conflict` for a different payment id on a captured order. Signature (checkout) and webhook HMAC verification stay in the existing Razorpay helpers; the DB function refuses any `verified_via` other than `signature|webhook|api`.
- New RPCs: `record_failed_consultation_payment` (never downgrades paid/confirmed bookings), `cancel_consultation_booking`, `record_consultation_refund` (idempotent by key and Razorpay refund id, cumulative refunds ≤ captured, updates payment/booking/settlement status once).
- Settlement remains `manual_operational`; no payout automation.

**Access**
- `clinician_blocked_slots` is no longer readable by `anon`/consumers (notes may be private); only the owning verified clinician can access it. Public slot availability must be served by a server DTO that exposes no notes.
- `authorize_clinician_shared_document_access` verifies assignment, `confirmed`/`completed`, `consent_shared_records`, an explicit `booking_shared_documents` link and ownership, caps signed-URL TTL at 300 s (default 120 s), and writes an audit row. The route must use the returned path/TTL only.
- Clinician sessions use `sora_clinician_at`/`sora_clinician_rt`, never the consumer cookies, and bypass consumer onboarding (domain helper `resolveIsolatedClinicianSession`).
- Every `SECURITY DEFINER` function pins `search_path = ''`, revokes `PUBLIC`, and only `current_verified_clinician_id()` is executable by `authenticated`.

**Migration correctness**
- Section I verifies after DDL that pre-existing tables did not silently differ (`*_paise` are `integer`, `legacy_clinic_id` is `text`, no password columns, required constraints exist, RLS is on for all 22 tables). A mismatch aborts the migration instead of being ignored by `IF NOT EXISTS`.
- `confirm_consultation_booking_payment` gained `p_expected_user_id` and `reserve_consultation_slot` changed its parameter list; both are new in this unexecuted migration, so nothing existing is affected.

### Remaining risks / not verified
- Nothing here has run against PostgreSQL. GiST exclusion behaviour, RLS (`SET ROLE`), advisory-lock serialisation, trigger ordering and `tsrange(DATE + TIME)` immutability for the exclusion constraint must be exercised on **staging** first. If `tsrange(DATE '2000-01-01' + start_time, ...)` is rejected as non-immutable in the exclusion expression, replace it with a generated `int4range` of minutes-from-midnight columns rather than removing the constraint.
- Razorpay order creation, checkout-signature and webhook routes are not part of this phase; the in-memory domain tests reuse `verifyRazorpayCheckoutSignature`/`verifyRazorpayWebhookSignature` but the HTTP routes still need to call the RPCs with `verified_via` and the gateway-fetched payment.
- The Postgres IANA name list used by `assert_valid_iana_timezone` depends on the server tzdata version.
- Credit restoration for `failed_payment` on a booking that is still `pending_payment` requires the caller to cancel/expire first (by design).

---

## 13. Current Limitations & Dependencies

1. **Pending Staging Execution**: `phase7`, `phase8`, `phase9`, and `phase10` SQL migrations are authored locally and have **not** been executed against staging or production Supabase (per strict Phase 1 restrictions). Live PostgreSQL concurrency (`23P01` GiST exclusion under parallel DB connections) and live PostgREST RLS queries must be executed as a staging smoke check immediately after running `phase10_care_booking_network.sql`.
2. **Clinician Portal Session Separation (Phase 5 Dependency)**: When building Clinician Portal login in Phase 5, use isolated cookie names (separate from `sora_consumer_at` / `sora_consumer_rt`) and validate `public.current_verified_clinician_id()` on every clinician API request.
3. **Automated Marketplace Payouts Deferred**: `clinician_settlement_ledger` operates strictly in `manual_operational` mode until healthcare marketplace GST/TDS treatment, Razorpay Route KYC, and clinician payout agreements are formally cleared.
