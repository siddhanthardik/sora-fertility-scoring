import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  FORBIDDEN_PUBLIC_CLINICIAN_FIELDS,
  assertIntegerPaise,
  assertValidBookingTransition,
  canTransitionBookingStatus,
  computeBookingPricingInvariants,
  createInMemoryCareBookingStore,
  evaluateCareAccessBoundary,
  intervalsOverlapHalfOpen,
  sanitizePublicClinicianProfile,
  validateExplicitSharedRecordsConsent,
} from "../src/lib/care/foundation.js";
import {
  buildJourneyTimeline,
  validateAppointmentPayload,
} from "../src/lib/journey/validation.js";
import { evaluateMembershipAccess } from "../src/lib/membership/service.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LANDING_ROOT = path.resolve(__dirname, "..");
const PHASE10_SQL_PATH = path.join(
  LANDING_ROOT,
  "supabase",
  "phase10_care_booking_network.sql"
);
const PHASE10_DOC_PATH = path.join(
  LANDING_ROOT,
  "supabase",
  "PHASE10_CARE_BOOKING_SCHEMA_AND_RLS.md"
);

const sql = fs.readFileSync(PHASE10_SQL_PATH, "utf8");
const doc = fs.readFileSync(PHASE10_DOC_PATH, "utf8");

function extractCreateTableBlock(sqlText, tableName) {
  const escaped = tableName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(
    `CREATE\\s+TABLE\\s+IF\\s+NOT\\s+EXISTS\\s+public\\.${escaped}\\s*\\(([\\s\\S]*?)\\n\\);`,
    "i"
  );
  const match = sqlText.match(regex);
  return match ? match[1] : null;
}

describe("Phase 1 [Static SQL DDL & RLS Audit — Not Live PostgreSQL Execution]", () => {
  const REQUIRED_PHASE10_TABLES = [
    "professional_categories",
    "care_clinics",
    "clinician_profiles",
    "clinician_accounts",
    "clinician_verification_documents",
    "clinician_clinic_associations",
    "consultation_services",
    "clinician_service_assignments",
    "clinician_availability_rules",
    "clinician_blocked_slots",
    "consultation_bookings",
    "booking_status_history",
    "booking_clinical_notes",
    "booking_shared_documents",
    "booking_shared_assessments",
    "membership_consultation_benefit_rules",
    "membership_consultation_credit_ledger",
    "consultation_payments",
    "consultation_refunds",
    "clinician_settlement_ledger",
    "consultation_notifications",
    "care_audit_log",
  ];

  it("defines all required Care Booking tables idempotently with UUID primary keys and RLS enabled", () => {
    for (const table of REQUIRED_PHASE10_TABLES) {
      const block = extractCreateTableBlock(sql, table);
      assert.ok(block, `Expected CREATE TABLE IF NOT EXISTS public.${table}`);
      assert.match(
        block,
        /UUID\s+PRIMARY\s+KEY/i,
        `Expected UUID PRIMARY KEY in public.${table}`
      );
      assert.match(
        sql,
        new RegExp(`ALTER\\s+TABLE\\s+public\\.${table}\\s+ENABLE\\s+ROW\\s+LEVEL\\s+SECURITY;`, "i"),
        `Expected RLS enabled on public.${table}`
      );
    }

    // Must never destructively drop existing or new tables
    assert.doesNotMatch(sql, /DROP\s+TABLE/i);
  });

  it("uses consistent snake_case cancellation_window_hours and integer _paise monetary columns only", () => {
    assert.doesNotMatch(
      sql,
      /cancellation_Window_hours/,
      "Must fix Phase 0 mixed-case typo cancellation_Window_hours"
    );
    const servicesBlock = extractCreateTableBlock(sql, "consultation_services");
    const assignmentsBlock = extractCreateTableBlock(sql, "clinician_service_assignments");
    assert.match(servicesBlock, /\bcancellation_window_hours\s+INTEGER\s+NOT\s+NULL/i);
    assert.match(assignmentsBlock, /\bcancellation_window_hours\s+INTEGER\s+NULL/i);

    // Every monetary column must be INTEGER ... _paise and never FLOAT/REAL/DOUBLE/NUMERIC money
    assert.doesNotMatch(sql, /\b(FLOAT|FLOAT4|FLOAT8|REAL|DOUBLE\s+PRECISION|MONEY)\b/i);
    const bookingsBlock = extractCreateTableBlock(sql, "consultation_bookings");
    for (const col of [
      "standard_fee_paise",
      "member_fee_paise",
      "applied_base_fee_paise",
      "discount_paise",
      "tax_paise",
      "payable_paise",
    ]) {
      assert.match(bookingsBlock, new RegExp(`\\b${col}\\s+INTEGER\\s+NOT\\s+NULL`, "i"));
    }
  });

  it("matches exact foreign-key column types of existing SORA tables with explicit ON DELETE and ON UPDATE", () => {
    // clinic_registry.clinic_id is TEXT PRIMARY KEY (not UUID!)
    const careClinicsBlock = extractCreateTableBlock(sql, "care_clinics");
    assert.match(
      careClinicsBlock,
      /legacy_clinic_id\s+TEXT\s+NULL[\s\S]*?REFERENCES\s+public\.clinic_registry\(clinic_id\)[\s\S]*?ON\s+DELETE\s+SET\s+NULL[\s\S]*?ON\s+UPDATE\s+CASCADE/i
    );

    // clinician_accounts links to Supabase Auth auth.users(id) UUID
    const accountsBlock = extractCreateTableBlock(sql, "clinician_accounts");
    assert.match(
      accountsBlock,
      /auth_user_id\s+UUID\s+UNIQUE\s+NULL[\s\S]*?REFERENCES\s+auth\.users\(id\)[\s\S]*?ON\s+DELETE\s+SET\s+NULL[\s\S]*?ON\s+UPDATE\s+CASCADE/i
    );

    // membership_plans(id) and user_memberships(id) are UUID
    const benefitRulesBlock = extractCreateTableBlock(
      sql,
      "membership_consultation_benefit_rules"
    );
    assert.match(
      benefitRulesBlock,
      /plan_id\s+UUID\s+NOT\s+NULL[\s\S]*?REFERENCES\s+public\.membership_plans\(id\)[\s\S]*?ON\s+DELETE\s+RESTRICT[\s\S]*?ON\s+UPDATE\s+CASCADE/i
    );

    const creditLedgerBlock = extractCreateTableBlock(
      sql,
      "membership_consultation_credit_ledger"
    );
    assert.match(
      creditLedgerBlock,
      /membership_id\s+UUID\s+NOT\s+NULL[\s\S]*?REFERENCES\s+public\.user_memberships\(id\)[\s\S]*?ON\s+DELETE\s+RESTRICT[\s\S]*?ON\s+UPDATE\s+CASCADE/i
    );

    // Explicit health record consent join tables reference health_documents(id) and consumer_assessment_results(id)
    const sharedDocsBlock = extractCreateTableBlock(sql, "booking_shared_documents");
    assert.match(
      sharedDocsBlock,
      /document_id\s+UUID\s+NOT\s+NULL[\s\S]*?REFERENCES\s+public\.health_documents\(id\)[\s\S]*?ON\s+DELETE\s+CASCADE[\s\S]*?ON\s+UPDATE\s+CASCADE/i
    );

    const sharedAssessmentsBlock = extractCreateTableBlock(sql, "booking_shared_assessments");
    assert.match(
      sharedAssessmentsBlock,
      /assessment_result_id\s+UUID\s+NOT\s+NULL[\s\S]*?REFERENCES\s+public\.consumer_assessment_results\(id\)[\s\S]*?ON\s+DELETE\s+CASCADE[\s\S]*?ON\s+UPDATE\s+CASCADE/i
    );
  });

  it("isolates clinician PII and stores zero password or password_hash columns anywhere in Phase 10", () => {
    const profilesBlock = extractCreateTableBlock(sql, "clinician_profiles");
    const accountsBlock = extractCreateTableBlock(sql, "clinician_accounts");

    // Zero password storage in clinician_accounts or clinician_profiles (Supabase Auth only)
    assert.doesNotMatch(profilesBlock, /password/i);
    assert.doesNotMatch(accountsBlock, /password/i);

    // Zero private PII or KYC columns in public clinician_profiles
    for (const forbidden of [
      "private_email",
      "private_phone",
      "onboarding_notes",
      "auth_user_id",
      "profile_update_request",
    ]) {
      assert.doesNotMatch(
        profilesBlock,
        new RegExp(`\\b${forbidden}\\b`, "i"),
        `Forbidden column ${forbidden} must not appear in public.clinician_profiles`
      );
    }

    // Cannot publish unverified clinician profile or clinic
    assert.match(
      profilesBlock,
      /CONSTRAINT\s+clinician_profiles_publish_requires_verified_check\s+CHECK\s*\(\s*is_published\s*=\s*false\s+OR\s+verification_status\s*=\s*'verified'\s*\)/i
    );
  });

  it("enforces PostgreSQL btree_gist half-open [) exclusion constraint and transactional booking/credit functions", () => {
    assert.match(sql, /CREATE\s+EXTENSION\s+IF\s+NOT\s+EXISTS\s+btree_gist/i);
    const bookingsBlock = extractCreateTableBlock(sql, "consultation_bookings");
    assert.match(
      bookingsBlock,
      /CONSTRAINT\s+consultation_bookings_no_overlap_excl[\s\S]*?EXCLUDE\s+USING\s+gist\s*\(\s*clinician_id\s+WITH\s*=,\s*tstzrange\(slot_start_at,\s*slot_end_at,\s*'\[\)'\)\s+WITH\s*&&\s*\)[\s\S]*?WHERE\s*\(\s*status\s+IN\s*\('reserved',\s*'pending_payment',\s*'confirmed'\)\s*\)/i
    );
    assert.match(
      sql,
      /CREATE\s+UNIQUE\s+INDEX\s+IF\s+NOT\s+EXISTS\s+consultation_bookings_active_clinician_start_uidx/i
    );

    for (const fnName of [
      "current_verified_clinician_id",
      "release_expired_booking_reservations",
      "reserve_consultation_slot",
      "redeem_membership_consultation_credit",
      "restore_membership_consultation_credit",
      "confirm_consultation_booking_payment",
    ]) {
      assert.match(
        sql,
        new RegExp(`CREATE\\s+OR\\s+REPLACE\\s+FUNCTION\\s+public\\.${fnName}\\s*\\(`, "i"),
        `Expected function public.${fnName}`
      );
    }
  });

  it("locks down privileges: REVOKE ALL from PUBLIC/anon/authenticated and read-only consumer credit/payment grants", () => {
    assert.match(sql, /REVOKE\s+ALL\s+ON[\s\S]*?public\.clinician_accounts[\s\S]*?FROM\s+PUBLIC,\s*anon,\s*authenticated;/i);

    // Ensure clinician_accounts, clinician_verification_documents, clinician_settlement_ledger, and care_audit_log are NEVER granted to anon or authenticated
    const nonServiceGrants = [...sql.matchAll(/GRANT\s+[^;]*?TO\s+(?:anon|authenticated)[^;]*;/gi)].map(
      (m) => m[0]
    );
    assert.ok(nonServiceGrants.length > 0);
    for (const grantStmt of nonServiceGrants) {
      for (const restrictedTable of [
        "clinician_accounts",
        "clinician_verification_documents",
        "clinician_settlement_ledger",
        "care_audit_log",
        "consultation_notifications",
      ]) {
        assert.doesNotMatch(
          grantStmt,
          new RegExp(`public\\.${restrictedTable}\\b`, "i"),
          `${restrictedTable} must never be granted to anon or authenticated`
        );
      }
    }

    // Documentation honestly warns against destructive rollback when booking/financial rows exist
    assert.match(doc, /Destructive rollback \(`DROP TABLE`\) is NOT safe/i);
  });
});

describe("Phase 1 [Mocked / In-Memory Unit Tests — Monetary, Lifecycle, Concurrency, Credit & Access Boundaries]", () => {
  const BASE_NOW = "2026-12-10T08:00:00.000Z";
  const PREMIUM_PLAN = {
    id: "11111111-1111-4111-8111-111111111111",
    slug: "premium",
    name: "SORA+ Membership",
    tier_code: "premium",
    is_active: true,
    access_rules: { tier: "premium", features: ["member_learning_guides"] },
  };

  function createFixtureStore(overrides = {}) {
    return createInMemoryCareBookingStore({
      clinicians: [
        {
          id: "clin-1",
          slug: "dr-ananya-sharma",
          display_name: "Dr. Ananya Sharma",
          designation: "Senior Fertility Specialist",
          primary_category_id: "cat-med-1",
          supports_online: true,
          supports_in_person: true,
          standard_fee_paise: 150000,
          member_fee_paise: 120000,
          scheduling_timezone: "Asia/Kolkata",
          verification_status: "verified",
          is_published: true,
        },
        {
          id: "clin-2",
          slug: "meera-nair-nutrition",
          display_name: "Meera Nair",
          designation: "Clinical Fertility Nutritionist",
          primary_category_id: "cat-nut-1",
          supports_online: true,
          supports_in_person: false,
          standard_fee_paise: 80000,
          member_fee_paise: 60000,
          scheduling_timezone: "Asia/Kolkata",
          verification_status: "verified",
          is_published: true,
        },
        {
          id: "clin-draft",
          slug: "dr-unpublished",
          display_name: "Dr. Draft",
          designation: "Specialist",
          primary_category_id: "cat-med-1",
          supports_online: true,
          supports_in_person: false,
          standard_fee_paise: 100000,
          member_fee_paise: 100000,
          scheduling_timezone: "Asia/Kolkata",
          verification_status: "pending_verification",
          is_published: false,
        },
      ],
      clinicianAccounts: [
        {
          clinician_id: "clin-1",
          auth_user_id: "auth-clinician-1",
          private_email: "ananya.private@clinic.example",
          private_phone: "+919999900001",
          account_status: "active",
        },
      ],
      services: [
        {
          id: "svc-fert-30",
          slug: "fertility-specialist-online-30",
          name: "Fertility Specialist Consultation (30 min)",
          category_id: "cat-med-1",
          duration_minutes: 30,
          supports_online: true,
          supports_in_person: true,
          default_standard_fee_paise: 150000,
          default_member_fee_paise: 120000,
          credit_eligible: true,
          cancellation_window_hours: 24,
          min_notice_hours: 2,
          status: "active",
        },
        {
          id: "svc-non-credit",
          slug: "extended-second-opinion-60",
          name: "Extended Second Opinion (60 min)",
          category_id: "cat-med-1",
          duration_minutes: 60,
          supports_online: true,
          supports_in_person: false,
          default_standard_fee_paise: 300000,
          default_member_fee_paise: 250000,
          credit_eligible: false,
          cancellation_window_hours: 24,
          min_notice_hours: 2,
          status: "active",
        },
      ],
      assignments: [
        {
          clinician_id: "clin-1",
          service_id: "svc-fert-30",
          standard_fee_paise: 150000,
          member_fee_paise: 120000,
          duration_minutes: 30,
          supports_online: true,
          supports_in_person: true,
          credit_eligible: true,
          cancellation_window_hours: 24,
          min_notice_hours: 2,
          is_active: true,
        },
        {
          clinician_id: "clin-1",
          service_id: "svc-non-credit",
          standard_fee_paise: 300000,
          member_fee_paise: 250000,
          duration_minutes: 60,
          supports_online: true,
          supports_in_person: false,
          credit_eligible: false,
          cancellation_window_hours: 24,
          min_notice_hours: 2,
          is_active: true,
        },
        {
          clinician_id: "clin-2",
          service_id: "svc-fert-30",
          standard_fee_paise: 80000,
          member_fee_paise: 60000,
          duration_minutes: 30,
          supports_online: true,
          supports_in_person: false,
          credit_eligible: true,
          cancellation_window_hours: 24,
          min_notice_hours: 2,
          is_active: true,
        },
      ],
      availabilityRules: [
        {
          id: "avail-1",
          clinician_id: "clin-1",
          consultation_mode: "online",
          day_of_week: 1, // Monday (2026-12-14 is Monday)
          start_time: "10:00:00",
          end_time: "17:00:00",
          slot_duration_minutes: 30,
          is_active: true,
        },
        {
          id: "avail-2",
          clinician_id: "clin-2",
          consultation_mode: "online",
          day_of_week: 1,
          start_time: "10:00:00",
          end_time: "17:00:00",
          slot_duration_minutes: 30,
          is_active: true,
        },
      ],
      blockedSlots: [
        {
          id: "blk-1",
          clinician_id: "clin-1",
          // 13:00-14:00 IST on 2026-12-14 = 07:30-08:30 UTC
          starts_at: "2026-12-14T07:30:00.000Z",
          ends_at: "2026-12-14T08:30:00.000Z",
          reason_type: "blocked",
        },
      ],
      memberships: [
        {
          id: "mem-active-1",
          user_id: "user-sora-plus",
          plan_id: PREMIUM_PLAN.id,
          status: "active",
          starts_at: "2026-11-01T00:00:00.000Z",
          expires_at: "2027-11-01T00:00:00.000Z",
          revoked_at: null,
          membership_plans: PREMIUM_PLAN,
        },
        {
          id: "mem-expired-1",
          user_id: "user-expired",
          plan_id: PREMIUM_PLAN.id,
          status: "active", // unswept row, expired by timestamp
          starts_at: "2025-10-01T00:00:00.000Z",
          expires_at: "2026-11-01T00:00:00.000Z",
          revoked_at: null,
          membership_plans: PREMIUM_PLAN,
        },
        {
          id: "mem-revoked-1",
          user_id: "user-revoked",
          plan_id: PREMIUM_PLAN.id,
          status: "active",
          starts_at: "2026-11-01T00:00:00.000Z",
          expires_at: "2027-11-01T00:00:00.000Z",
          revoked_at: "2026-12-01T00:00:00.000Z",
          membership_plans: PREMIUM_PLAN,
        },
      ],
      benefitRules: [
        {
          id: "rule-1-credit",
          plan_id: PREMIUM_PLAN.id,
          rule_code: "sora_plus_1_specialist_credit",
          name: "1 Complimentary Specialist Consultation",
          category_id: "cat-med-1",
          service_id: null,
          allowance_count: 1,
          reset_period: "membership_term",
          carry_forward: false,
          restore_on_timely_cancel: true,
          restore_on_failed_payment: true,
          member_discount_bps: 0,
          is_active: true,
        },
      ],
      ...overrides,
    });
  }

  it("enforces monetary integer-paise invariants and rejects floating-point or negative amounts", () => {
    assert.equal(assertIntegerPaise(150000), 150000);
    assert.equal(assertIntegerPaise(0), 0);
    assert.throws(() => assertIntegerPaise(1499.5), TypeError);
    assert.throws(() => assertIntegerPaise("150000"), TypeError);
    assert.throws(() => assertIntegerPaise(-100), RangeError);
    assert.throws(() => assertIntegerPaise(0, "payment", { allowZero: false }), RangeError);

    const memberPricing = computeBookingPricingInvariants({
      standardFeePaise: 150000,
      memberFeePaise: 120000,
      isActiveMember: true,
      memberDiscountBps: 1000, // 10%
      taxPaise: 0,
    });
    assert.equal(memberPricing.applied_base_fee_paise, 120000);
    assert.equal(memberPricing.discount_paise, 12000);
    assert.equal(memberPricing.payable_paise, 108000);
    assert.equal(memberPricing.payment_status, "pending");

    const creditPricing = computeBookingPricingInvariants({
      standardFeePaise: 150000,
      memberFeePaise: 120000,
      isActiveMember: true,
      creditRedeemed: true,
      taxPaise: 21600,
    });
    assert.equal(creditPricing.payable_paise, 0);
    assert.equal(creditPricing.payment_status, "not_required");
  });

  it("enforces valid booking status transitions and rejects illegal or post-terminal transitions", () => {
    assert.equal(canTransitionBookingStatus("reserved", "confirmed"), true);
    assert.equal(canTransitionBookingStatus("pending_payment", "confirmed"), true);
    assert.equal(canTransitionBookingStatus("pending_payment", "expired"), true);
    assert.equal(canTransitionBookingStatus("confirmed", "completed"), true);
    assert.equal(canTransitionBookingStatus("confirmed", "cancelled"), true);

    assert.equal(canTransitionBookingStatus("pending_payment", "completed"), false);
    assert.equal(canTransitionBookingStatus("expired", "confirmed"), false);
    assert.equal(canTransitionBookingStatus("cancelled", "confirmed"), false);
    assert.equal(canTransitionBookingStatus("completed", "cancelled"), false);

    assert.throws(
      () => assertValidBookingTransition("expired", "confirmed"),
      /illegal_booking_status_transition/
    );
  });

  it("rejects overlapping slots while accepting adjacent half-open [) appointments", async () => {
    // Direct half-open interval checks
    assert.equal(
      intervalsOverlapHalfOpen(
        "2026-12-14T05:00:00.000Z",
        "2026-12-14T05:30:00.000Z",
        "2026-12-14T05:30:00.000Z",
        "2026-12-14T06:00:00.000Z"
      ),
      false,
      "Adjacent [10:30, 11:00) and [11:00, 11:30) IST slots must not overlap"
    );
    assert.equal(
      intervalsOverlapHalfOpen(
        "2026-12-14T05:00:00.000Z",
        "2026-12-14T05:30:00.000Z",
        "2026-12-14T05:15:00.000Z",
        "2026-12-14T05:45:00.000Z"
      ),
      true
    );

    const store = createFixtureStore();

    // Slot 1: Monday 2026-12-14 10:30-11:00 IST (05:00-05:30 UTC)
    const first = await store.reserveSlot({
      idempotencyKey: "idem-slot-1030",
      bookingRef: "SORA-BK-1001",
      userId: "user-a",
      clinicianId: "clin-1",
      serviceId: "svc-fert-30",
      slotStartAt: "2026-12-14T05:00:00.000Z",
      slotEndAt: "2026-12-14T05:30:00.000Z",
      appliedBaseFeePaise: 150000,
      payablePaise: 150000,
      now: BASE_NOW,
    });
    assert.equal(first.status, "pending_payment");

    // Overlapping Slot (10:45-11:15 IST = 05:15-05:45 UTC) MUST fail
    await assert.rejects(
      () =>
        store.reserveSlot({
          idempotencyKey: "idem-slot-overlap",
          bookingRef: "SORA-BK-1002",
          userId: "user-b",
          clinicianId: "clin-1",
          serviceId: "svc-fert-30",
          slotStartAt: "2026-12-14T05:15:00.000Z",
          slotEndAt: "2026-12-14T05:45:00.000Z",
          appliedBaseFeePaise: 150000,
          payablePaise: 150000,
          now: BASE_NOW,
        }),
      /exclusion_violation_overlapping_slot/
    );

    // Adjacent Slot (11:00-11:30 IST = 05:30-06:00 UTC) MUST succeed cleanly
    const adjacent = await store.reserveSlot({
      idempotencyKey: "idem-slot-1100",
      bookingRef: "SORA-BK-1003",
      userId: "user-b",
      clinicianId: "clin-1",
      serviceId: "svc-fert-30",
      slotStartAt: "2026-12-14T05:30:00.000Z",
      slotEndAt: "2026-12-14T06:00:00.000Z",
      appliedBaseFeePaise: 150000,
      payablePaise: 150000,
      now: BASE_NOW,
    });
    assert.equal(adjacent.booking_ref, "SORA-BK-1003");

    // Blocked slot (13:00-13:30 IST = 07:30-08:00 UTC) MUST fail
    await assert.rejects(
      () =>
        store.reserveSlot({
          idempotencyKey: "idem-slot-blocked",
          bookingRef: "SORA-BK-1004",
          userId: "user-c",
          clinicianId: "clin-1",
          serviceId: "svc-fert-30",
          slotStartAt: "2026-12-14T07:30:00.000Z",
          slotEndAt: "2026-12-14T08:00:00.000Z",
          appliedBaseFeePaise: 150000,
          payablePaise: 150000,
          now: BASE_NOW,
        }),
      /slot_blocked_by_clinician/
    );
  });

  it("prevents concurrent double-booking under parallel reservation attempts for the same clinician", async () => {
    const store = createFixtureStore();

    const attempts = Array.from({ length: 6 }, (_, idx) =>
      store.reserveSlot({
        idempotencyKey: `idem-race-user-${idx}`,
        bookingRef: `SORA-RACE-${idx}`,
        userId: `user-race-${idx}`,
        clinicianId: "clin-1",
        serviceId: "svc-fert-30",
        slotStartAt: "2026-12-14T06:00:00.000Z",
        slotEndAt: "2026-12-14T06:30:00.000Z",
        appliedBaseFeePaise: 150000,
        payablePaise: 150000,
        now: BASE_NOW,
      })
    );

    const results = await Promise.allSettled(attempts);
    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    assert.equal(fulfilled.length, 1, "Exactly one concurrent reservation may succeed");
    assert.equal(rejected.length, 5, "All 5 racing overlapping reservations must be rejected");
    for (const r of rejected) {
      assert.match(r.reason.message, /exclusion_violation_overlapping_slot/);
    }
  });

  it("releases expired reservations automatically during subsequent booking attempts", async () => {
    const store = createFixtureStore();

    const firstHold = await store.reserveSlot({
      idempotencyKey: "idem-expiring-hold",
      bookingRef: "SORA-EXP-1",
      userId: "user-1",
      clinicianId: "clin-1",
      serviceId: "svc-fert-30",
      slotStartAt: "2026-12-14T06:00:00.000Z",
      slotEndAt: "2026-12-14T06:30:00.000Z",
      appliedBaseFeePaise: 150000,
      payablePaise: 150000,
      reservationTtlMinutes: 15,
      now: BASE_NOW,
    });

    // 16 minutes later, user-2 books the exact same slot: stale hold expires atomically and user-2 succeeds
    const afterExpiry = "2026-12-10T08:16:00.000Z";
    const secondHold = await store.reserveSlot({
      idempotencyKey: "idem-after-expiry",
      bookingRef: "SORA-EXP-2",
      userId: "user-2",
      clinicianId: "clin-1",
      serviceId: "svc-fert-30",
      slotStartAt: "2026-12-14T06:00:00.000Z",
      slotEndAt: "2026-12-14T06:30:00.000Z",
      appliedBaseFeePaise: 150000,
      payablePaise: 150000,
      now: afterExpiry,
    });

    assert.equal(store.getBooking(firstHold.id).status, "expired");
    assert.equal(secondHold.status, "pending_payment");
    assert.equal(secondHold.user_id, "user-2");
  });

  it("enforces booking & payment idempotency, server-verified payment source, and single operational settlement", async () => {
    const store = createFixtureStore();

    const b1 = await store.reserveSlot({
      idempotencyKey: "idem-dup-booking-1",
      bookingRef: "SORA-PAY-1",
      userId: "user-pay",
      clinicianId: "clin-1",
      serviceId: "svc-fert-30",
      slotStartAt: "2026-12-14T06:00:00.000Z",
      slotEndAt: "2026-12-14T06:30:00.000Z",
      appliedBaseFeePaise: 150000,
      payablePaise: 150000,
      now: BASE_NOW,
    });

    // Duplicate retry with same idempotency key returns existing booking without error
    const b1Replay = await store.reserveSlot({
      idempotencyKey: "idem-dup-booking-1",
      bookingRef: "SORA-PAY-1-RETRY",
      userId: "user-pay",
      clinicianId: "clin-1",
      serviceId: "svc-fert-30",
      slotStartAt: "2026-12-14T06:00:00.000Z",
      slotEndAt: "2026-12-14T06:30:00.000Z",
      appliedBaseFeePaise: 150000,
      payablePaise: 150000,
      now: BASE_NOW,
    });
    assert.equal(b1Replay.id, b1.id);

    // Different user reusing idempotency key is rejected
    await assert.rejects(
      () =>
        store.reserveSlot({
          idempotencyKey: "idem-dup-booking-1",
          bookingRef: "SORA-PAY-HIJACK",
          userId: "user-other",
          clinicianId: "clin-1",
          serviceId: "svc-fert-30",
          slotStartAt: "2026-12-14T06:00:00.000Z",
          slotEndAt: "2026-12-14T06:30:00.000Z",
          appliedBaseFeePaise: 150000,
          payablePaise: 150000,
          now: BASE_NOW,
        }),
      /idempotency_key_conflict/
    );

    const p1 = store.createPaymentOrder({
      bookingId: b1.id,
      userId: "user-pay",
      razorpayOrderId: "order_Rzp1001",
      idempotencyKey: "pay-idem-1001",
      amountPaise: 150000,
    });
    const p1Replay = store.createPaymentOrder({
      bookingId: b1.id,
      userId: "user-pay",
      razorpayOrderId: "order_Rzp1001",
      idempotencyKey: "pay-idem-1001",
      amountPaise: 150000,
    });
    assert.equal(p1Replay.id, p1.id);

    // Unverified browser claim MUST be rejected
    assert.throws(
      () =>
        store.confirmVerifiedPayment({
          bookingId: b1.id,
          razorpayOrderId: "order_Rzp1001",
          razorpayPaymentId: "pay_Rzp999",
          amountPaise: 150000,
          verifiedVia: "browser_unverified",
        }),
      /unverified_payment_source_rejected/
    );

    // Mismatched amount MUST be rejected
    assert.throws(
      () =>
        store.confirmVerifiedPayment({
          bookingId: b1.id,
          razorpayOrderId: "order_Rzp1001",
          razorpayPaymentId: "pay_Rzp999",
          amountPaise: 120000,
          verifiedVia: "webhook",
        }),
      /payment_amount_or_currency_mismatch/
    );

    // Verified signature + duplicate webhook replay produces single confirmed state and single settlement row
    const confirmed1 = store.confirmVerifiedPayment({
      bookingId: b1.id,
      razorpayOrderId: "order_Rzp1001",
      razorpayPaymentId: "pay_Rzp999",
      amountPaise: 150000,
      verifiedVia: "signature",
      soraFeePaise: 15000,
    });
    const confirmed2 = store.confirmVerifiedPayment({
      bookingId: b1.id,
      razorpayOrderId: "order_Rzp1001",
      razorpayPaymentId: "pay_Rzp999",
      amountPaise: 150000,
      verifiedVia: "webhook",
      soraFeePaise: 15000,
    });
    assert.equal(confirmed1.status, "confirmed");
    assert.equal(confirmed2.id, confirmed1.id);
    assert.equal(store.getSettlements().length, 1);
    assert.equal(store.getSettlements()[0].settlement_mode, "manual_operational");
    assert.equal(store.getSettlements()[0].net_payable_paise, 135000);
  });

  it("enforces SORA+ credit eligibility, explicit choice, duplicate redemption prevention, and restoration idempotency", async () => {
    const store = createFixtureStore();

    const booking = await store.reserveSlot({
      idempotencyKey: "idem-credit-bk-1",
      bookingRef: "SORA-CRED-1",
      userId: "user-sora-plus",
      clinicianId: "clin-1",
      serviceId: "svc-fert-30",
      slotStartAt: "2026-12-14T05:00:00.000Z",
      slotEndAt: "2026-12-14T05:30:00.000Z",
      appliedBaseFeePaise: 120000,
      payablePaise: 120000,
      now: BASE_NOW,
    });

    // Must never auto-redeem without explicit consumer choice
    await assert.rejects(
      () =>
        store.redeemCredit({
          userId: "user-sora-plus",
          bookingId: booking.id,
          ruleId: "rule-1-credit",
          explicitConsumerChoice: false,
          idempotencyKey: "cred-redeem-1",
          now: BASE_NOW,
        }),
      /explicit_credit_redemption_choice_required/
    );

    // Valid redemption deducts 1 credit and confirms 0-paise booking
    const ledger1 = await store.redeemCredit({
      userId: "user-sora-plus",
      bookingId: booking.id,
      ruleId: "rule-1-credit",
      explicitConsumerChoice: true,
      idempotencyKey: "cred-redeem-1",
      now: BASE_NOW,
    });
    assert.equal(ledger1.credits_delta, -1);
    assert.equal(store.getBooking(booking.id).status, "confirmed");
    assert.equal(store.getBooking(booking.id).payable_paise, 0);

    // Replay with same idempotencyKey returns existing ledger row without second deduction
    const ledgerReplay = await store.redeemCredit({
      userId: "user-sora-plus",
      bookingId: booking.id,
      ruleId: "rule-1-credit",
      explicitConsumerChoice: true,
      idempotencyKey: "cred-redeem-1",
      now: BASE_NOW,
    });
    assert.equal(ledgerReplay.id, ledger1.id);

    // Second distinct key on same booking is rejected
    await assert.rejects(
      () =>
        store.redeemCredit({
          userId: "user-sora-plus",
          bookingId: booking.id,
          ruleId: "rule-1-credit",
          explicitConsumerChoice: true,
          idempotencyKey: "cred-redeem-duplicate-key",
          now: BASE_NOW,
        }),
      /duplicate_credit_redemption_for_booking/
    );

    // Allowance = 1 is now exhausted; a second booking cannot redeem another credit
    const secondBooking = await store.reserveSlot({
      idempotencyKey: "idem-credit-bk-2",
      bookingRef: "SORA-CRED-2",
      userId: "user-sora-plus",
      clinicianId: "clin-1",
      serviceId: "svc-fert-30",
      slotStartAt: "2026-12-14T05:30:00.000Z",
      slotEndAt: "2026-12-14T06:00:00.000Z",
      appliedBaseFeePaise: 120000,
      payablePaise: 120000,
      now: BASE_NOW,
    });
    await assert.rejects(
      () =>
        store.redeemCredit({
          userId: "user-sora-plus",
          bookingId: secondBooking.id,
          ruleId: "rule-1-credit",
          explicitConsumerChoice: true,
          idempotencyKey: "cred-redeem-exhausted",
          now: BASE_NOW,
        }),
      /insufficient_consultation_credits/
    );

    // Timely cancellation (> 24h before slot) restores +1 credit; duplicate restoration call is idempotent
    await store.cancelBooking({
      bookingId: booking.id,
      actorType: "consumer",
      reason: "schedule_change",
      now: "2026-12-11T08:00:00.000Z", // >70h before 2026-12-14T05:00Z
    });
    const extraRestore = await store.restoreCredit({
      bookingId: booking.id,
      restoreReason: "timely_cancellation",
      idempotencyKey: "manual-dup-restore-attempt",
      now: "2026-12-11T08:05:00.000Z",
    });
    const restorations = store
      .getCreditLedger()
      .filter((r) => r.booking_id === booking.id && r.entry_type === "restoration");
    assert.equal(restorations.length, 1, "Must never restore credit twice for the same booking");
    assert.equal(extraRestore.id, restorations[0].id);

    // With the +1 credit restored, a fresh reservation can now redeem the restored credit!
    const thirdBooking = await store.reserveSlot({
      idempotencyKey: "idem-credit-bk-3",
      bookingRef: "SORA-CRED-3",
      userId: "user-sora-plus",
      clinicianId: "clin-1",
      serviceId: "svc-fert-30",
      slotStartAt: "2026-12-14T06:00:00.000Z",
      slotEndAt: "2026-12-14T06:30:00.000Z",
      appliedBaseFeePaise: 120000,
      payablePaise: 120000,
      now: "2026-12-11T08:10:00.000Z",
    });
    const redeemedAfterRestore = await store.redeemCredit({
      userId: "user-sora-plus",
      bookingId: thirdBooking.id,
      ruleId: "rule-1-credit",
      explicitConsumerChoice: true,
      idempotencyKey: "cred-redeem-after-restore",
      now: "2026-12-11T08:10:00.000Z",
    });
    assert.equal(redeemedAfterRestore.credits_delta, -1);
  });

  it("blocks credit redemption for expired, revoked, or non-member users and ineligible services/categories", async () => {
    const store = createFixtureStore();

    for (const [uid, expectedErr] of [
      ["user-free", /membership_free/],
      ["user-expired", /membership_expired/],
      ["user-revoked", /membership_revoked/],
    ]) {
      const bk = await store.reserveSlot({
        idempotencyKey: `idem-mem-check-${uid}`,
        bookingRef: `SORA-MEM-${uid}`,
        userId: uid,
        clinicianId: "clin-1",
        serviceId: "svc-fert-30",
        slotStartAt:
          uid === "user-free"
            ? "2026-12-14T05:00:00.000Z"
            : uid === "user-expired"
              ? "2026-12-14T05:30:00.000Z"
              : "2026-12-14T06:00:00.000Z",
        slotEndAt:
          uid === "user-free"
            ? "2026-12-14T05:30:00.000Z"
            : uid === "user-expired"
              ? "2026-12-14T06:00:00.000Z"
              : "2026-12-14T06:30:00.000Z",
        appliedBaseFeePaise: 150000,
        payablePaise: 150000,
        now: BASE_NOW,
      });

      await assert.rejects(
        () =>
          store.redeemCredit({
            userId: uid,
            bookingId: bk.id,
            ruleId: "rule-1-credit",
            explicitConsumerChoice: true,
            idempotencyKey: `idem-cred-${uid}`,
            now: BASE_NOW,
          }),
        expectedErr
      );
    }

    // Active member booking a non-credit-eligible service is rejected
    const nonCreditBk = await store.reserveSlot({
      idempotencyKey: "idem-non-credit-svc",
      bookingRef: "SORA-NONCRED-1",
      userId: "user-sora-plus",
      clinicianId: "clin-1",
      serviceId: "svc-non-credit",
      slotStartAt: "2026-12-14T09:00:00.000Z",
      slotEndAt: "2026-12-14T10:00:00.000Z",
      appliedBaseFeePaise: 250000,
      payablePaise: 250000,
      now: BASE_NOW,
    });
    await assert.rejects(
      () =>
        store.redeemCredit({
          userId: "user-sora-plus",
          bookingId: nonCreditBk.id,
          ruleId: "rule-1-credit",
          explicitConsumerChoice: true,
          idempotencyKey: "idem-cred-non-eligible",
          now: BASE_NOW,
        }),
      /service_not_credit_eligible/
    );
  });

  it("enforces public clinician PII isolation, consumer ownership, clinician assignment, and settlement isolation", async () => {
    const rawJoinedRow = {
      id: "clin-1",
      slug: "dr-ananya-sharma",
      display_name: "Dr. Ananya Sharma",
      designation: "Senior Fertility Specialist",
      verification_status: "verified",
      is_published: true,
      private_email: "secret@clinic.example",
      private_phone: "+919876543210",
      password_hash: "should_never_exist",
      auth_user_id: "auth-123",
      onboarding_notes: "Internal KYC note",
      payout_reference: "UTR12345",
    };

    const publicDto = sanitizePublicClinicianProfile(rawJoinedRow);
    assert.ok(publicDto);
    assert.equal(publicDto.display_name, "Dr. Ananya Sharma");
    for (const forbidden of FORBIDDEN_PUBLIC_CLINICIAN_FIELDS) {
      assert.equal(
        Object.prototype.hasOwnProperty.call(publicDto, forbidden),
        false,
        `Public DTO leaked forbidden field: ${forbidden}`
      );
    }

    // Unverified or unpublished clinician returns null on public sanitizer
    assert.equal(
      sanitizePublicClinicianProfile({
        ...rawJoinedRow,
        verification_status: "pending_verification",
      }),
      null
    );

    // Clinician cannot self-book
    const store = createFixtureStore();
    await assert.rejects(
      () =>
        store.reserveSlot({
          idempotencyKey: "idem-self-book",
          bookingRef: "SORA-SELF-1",
          userId: "auth-clinician-1",
          clinicianId: "clin-1",
          serviceId: "svc-fert-30",
          slotStartAt: "2026-12-14T05:00:00.000Z",
          slotEndAt: "2026-12-14T05:30:00.000Z",
          appliedBaseFeePaise: 150000,
          payablePaise: 150000,
          now: BASE_NOW,
        }),
      /clinician_self_booking_forbidden/
    );

    // Consumer A cannot read Consumer B's booking or credit ledger
    const bookingA = {
      id: "bk-101",
      user_id: "consumer-a",
      clinician_id: "clin-1",
      status: "confirmed",
    };
    assert.equal(
      evaluateCareAccessBoundary({
        actorRole: "consumer",
        actorUserId: "consumer-a",
        resourceType: "consultation_bookings",
        resource: bookingA,
        action: "SELECT",
      }).allowed,
      true
    );
    assert.equal(
      evaluateCareAccessBoundary({
        actorRole: "consumer",
        actorUserId: "consumer-b",
        resourceType: "consultation_bookings",
        resource: bookingA,
        action: "SELECT",
      }).allowed,
      false
    );

    // Consumer cannot directly mutate bookings or insert credit ledger entries
    assert.equal(
      evaluateCareAccessBoundary({
        actorRole: "consumer",
        actorUserId: "consumer-a",
        resourceType: "membership_consultation_credit_ledger",
        resource: { user_id: "consumer-a" },
        action: "INSERT",
      }).allowed,
      false
    );

    // Clinician 1 can view assigned confirmed booking & write own clinical notes; Clinician 2 cannot
    assert.equal(
      evaluateCareAccessBoundary({
        actorRole: "clinician",
        verifiedClinicianId: "clin-1",
        resourceType: "consultation_bookings",
        resource: bookingA,
        action: "SELECT",
      }).allowed,
      true
    );
    assert.equal(
      evaluateCareAccessBoundary({
        actorRole: "clinician",
        verifiedClinicianId: "clin-2",
        resourceType: "consultation_bookings",
        resource: bookingA,
        action: "SELECT",
      }).allowed,
      false
    );

    // Consumers cannot read private clinical notes on their own booking
    assert.equal(
      evaluateCareAccessBoundary({
        actorRole: "consumer",
        actorUserId: "consumer-a",
        resourceType: "booking_clinical_notes",
        resource: {
          clinician_id: "clin-1",
          booking_clinician_id: "clin-1",
          booking_status: "confirmed",
        },
        action: "SELECT",
      }).allowed,
      false
    );

    // Settlement ledger & clinician_accounts are inaccessible to anon, consumers, and direct clinician queries
    for (const role of ["anon", "consumer", "clinician"]) {
      assert.equal(
        evaluateCareAccessBoundary({
          actorRole: role,
          actorUserId: "consumer-a",
          verifiedClinicianId: "clin-1",
          resourceType: "clinician_settlement_ledger",
          resource: { clinician_id: "clin-1" },
          action: "SELECT",
        }).allowed,
        false
      );
      assert.equal(
        evaluateCareAccessBoundary({
          actorRole: role,
          actorUserId: "consumer-a",
          verifiedClinicianId: "clin-1",
          resourceType: "clinician_accounts",
          resource: { clinician_id: "clin-1" },
          action: "SELECT",
        }).allowed,
        false
      );
    }
  });

  it("enforces explicit consumer consent defaults for shared health documents and assessment results", async () => {
    const store = createFixtureStore();
    const bk = await store.reserveSlot({
      idempotencyKey: "idem-consent-default",
      bookingRef: "SORA-CONSENT-1",
      userId: "consumer-a",
      clinicianId: "clin-1",
      serviceId: "svc-fert-30",
      slotStartAt: "2026-12-14T05:00:00.000Z",
      slotEndAt: "2026-12-14T05:30:00.000Z",
      appliedBaseFeePaise: 150000,
      payablePaise: 150000,
      now: BASE_NOW,
    });

    assert.equal(bk.consent_shared_records, false);
    assert.deepEqual(bk.shared_document_ids, []);
    assert.deepEqual(bk.shared_assessment_ids, []);

    // Attaching document IDs without consent_shared_records = true is rejected
    assert.throws(
      () =>
        validateExplicitSharedRecordsConsent({
          bookingUserId: "consumer-a",
          consentSharedRecords: false,
          requestedDocumentIds: ["doc-a-1"],
          ownedDocuments: [{ id: "doc-a-1", user_id: "consumer-a" }],
        }),
      /explicit_health_record_consent_required/
    );

    // Consumer cannot attach another consumer's document or assessment
    assert.throws(
      () =>
        validateExplicitSharedRecordsConsent({
          bookingUserId: "consumer-a",
          consentSharedRecords: true,
          requestedDocumentIds: ["doc-b-99"],
          ownedDocuments: [
            { id: "doc-a-1", user_id: "consumer-a" },
            { id: "doc-b-99", user_id: "consumer-b" },
          ],
        }),
      /shared_document_ownership_mismatch/
    );

    // Assigned clinician cannot read shared records if consent_shared_records is false or booking is pending_payment
    assert.equal(
      evaluateCareAccessBoundary({
        actorRole: "clinician",
        verifiedClinicianId: "clin-1",
        resourceType: "booking_shared_records",
        resource: {
          booking_clinician_id: "clin-1",
          consent_shared_records: false,
          booking_status: "confirmed",
        },
        action: "SELECT",
      }).allowed,
      false
    );
    assert.equal(
      evaluateCareAccessBoundary({
        actorRole: "clinician",
        verifiedClinicianId: "clin-1",
        resourceType: "booking_shared_records",
        resource: {
          booking_clinician_id: "clin-1",
          consent_shared_records: true,
          booking_status: "pending_payment",
        },
        action: "SELECT",
      }).allowed,
      false
    );
    assert.equal(
      evaluateCareAccessBoundary({
        actorRole: "clinician",
        verifiedClinicianId: "clin-1",
        resourceType: "booking_shared_records",
        resource: {
          booking_clinician_id: "clin-1",
          consent_shared_records: true,
          booking_status: "confirmed",
        },
        action: "SELECT",
      }).allowed,
      true
    );
  });

  it("preserves existing manual consumer_appointments CRUD validation, timeline, and SORA+ membership evaluation", () => {
    const validManualAppt = validateAppointmentPayload({
      appointment_at: "2026-12-20T10:00:00.000Z",
      doctor_or_clinic: "External Lab — AMH Blood Draw",
      location_or_link: "Indiranagar Diagnostics",
      notes: "Fasting morning sample",
      status: "upcoming",
    });
    assert.equal(validManualAppt.ok, true);
    assert.equal(validManualAppt.value.doctor_or_clinic, "External Lab — AMH Blood Draw");

    const timeline = buildJourneyTimeline({
      appointments: [
        {
          id: "manual-1",
          ...validManualAppt.value,
        },
      ],
    });
    assert.equal(timeline.length, 1);
    assert.equal(timeline[0].type, "appointment");

    const activeMembership = evaluateMembershipAccess({
      membership: {
        id: "mem-check",
        status: "active",
        starts_at: "2026-11-01T00:00:00.000Z",
        expires_at: "2027-11-01T00:00:00.000Z",
        revoked_at: null,
        membership_plans: PREMIUM_PLAN,
      },
      entitlements: [],
      requiredFeature: "member_learning_guides",
      now: new Date(BASE_NOW),
    });
    assert.equal(activeMembership.allowed, true);
    assert.equal(activeMembership.effectiveTier, "premium");
  });
});
