import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { NextResponse } from "next/server.js";

import { handleCareCliniciansGet } from "../src/app/api/my-journey/care/clinicians/route.js";
import { handleCareAvailabilityGet } from "../src/app/api/my-journey/care/availability/route.js";
import { handleCareBookingsGet } from "../src/app/api/my-journey/care/bookings/route.js";
import { handleCareBookingCancelPost } from "../src/app/api/my-journey/care/bookings/[id]/cancel/route.js";
import {
  cancelConsumerCareBooking,
  getCareBookingDisplayStatus,
  getClinicianAvailableSlots,
  getClinicianMonthlyAvailability,
  listConsumerCareBookings,
  listPublishedClinicians,
} from "../src/lib/care/directory.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LANDING_ROOT = path.resolve(__dirname, "..");

const appointmentsPageSrc = fs.readFileSync(
  path.join(LANDING_ROOT, "src", "app", "my-journey", "appointments", "page.js"),
  "utf8"
);
const bookingCardSrc = fs.readFileSync(
  path.join(LANDING_ROOT, "src", "components", "journey", "CareBookingCard.js"),
  "utf8"
);
const bookingModalSrc = fs.readFileSync(
  path.join(LANDING_ROOT, "src", "components", "journey", "CareBookingModal.js"),
  "utf8"
);

function authedCtx(userId = "user-123") {
  return async () => ({
    ok: true,
    user: { id: userId, email: "patient@example.com" },
    client: {},
    applyCookies: (res) => res,
  });
}

function unauthedCtx() {
  return async () => ({
    ok: false,
    response: NextResponse.json(
      { success: false, message: "Authentication required." },
      { status: 401 }
    ),
  });
}

function makeTableRouter(tableResults, rpcHandler = null) {
  return {
    from(table) {
      const cfg = tableResults[table] || { data: [], error: null };
      const chain = {
        _single: false,
        select() { return chain; },
        eq() { return chain; },
        in() { return chain; },
        lt() { return chain; },
        gt() { return chain; },
        order() { return Promise.resolve(cfg); },
        maybeSingle() {
          const val = Array.isArray(cfg.data) ? cfg.data[0] || null : cfg.data || null;
          return Promise.resolve({ data: val, error: cfg.error || null });
        },
        then(resolve, reject) {
          return Promise.resolve(cfg).then(resolve, reject);
        },
      };
      return chain;
    },
    rpc: async (name, params) => (rpcHandler ? rpcHandler(name, params) : { data: null, error: null }),
  };
}

describe("Phase 10 Consumer Care Booking Discovery, Availability & Appointments Integration", () => {
  it("rejects unauthenticated requests across clinicians, availability, bookings, and cancel routes", async () => {
    const req = new Request("https://www.sorafertility.com/api/my-journey/care/clinicians");
    assert.equal((await handleCareCliniciansGet(req, { getConsumerContext: unauthedCtx() })).status, 401);
    assert.equal((await handleCareAvailabilityGet(req, { getConsumerContext: unauthedCtx() })).status, 401);
    assert.equal((await handleCareBookingsGet(req, { getConsumerContext: unauthedCtx() })).status, 401);
    assert.equal(
      (await handleCareBookingCancelPost(req, { params: { id: "bk-1" } }, { getConsumerContext: unauthedCtx() })).status,
      401
    );
  });

  it("handles unmigrated Phase 10 database tables gracefully with 503 unavailable instead of crashing or returning fake clinicians", async () => {
    const unmigratedDb = makeTableRouter({
      professional_categories: { data: null, error: { code: "42P01", message: 'relation "public.professional_categories" does not exist' } },
      consultation_bookings: { data: null, error: { code: "PGRST205", message: "Could not find the table in schema cache" } },
    });

    const clinRes = await handleCareCliniciansGet(
      new Request("https://www.sorafertility.com/api/my-journey/care/clinicians"),
      { getConsumerContext: authedCtx(), adminClient: unmigratedDb }
    );
    assert.equal(clinRes.status, 503);
    const clinJson = await clinRes.json();
    assert.equal(clinJson.unavailable, true);
    assert.deepEqual(clinJson.clinicians, []);

    const bkRes = await handleCareBookingsGet(
      new Request("https://www.sorafertility.com/api/my-journey/care/bookings"),
      { getConsumerContext: authedCtx(), adminClient: unmigratedDb }
    );
    assert.equal(bkRes.status, 503);
    const bkJson = await bkRes.json();
    assert.equal(bkJson.unavailable, true);
    assert.deepEqual(bkJson.bookings, []);
  });

  it("returns only verified published clinicians, strips private fields, and computes member pricing", async () => {
    const db = makeTableRouter({
      professional_categories: {
        data: [{ id: "cat-1", slug: "fertility-specialists", name: "Fertility Specialists", is_medical: true, display_order: 1 }],
      },
      clinician_profiles: {
        data: [
          {
            id: "clin-1",
            slug: "dr-ananya",
            display_name: "Dr. Ananya",
            designation: "Reproductive Endocrinologist",
            qualifications: "MD, DNB",
            years_experience: 11,
            primary_category_id: "cat-1",
            specialisations: ["PCOS", "IVF"],
            supports_online: true,
            supports_in_person: false,
            standard_fee_paise: 150000,
            member_fee_paise: 120000,
            currency: "INR",
            scheduling_timezone: "Asia/Kolkata",
            verification_status: "verified",
            is_published: true,
            private_email: "secret@clinic.example", // must be scrubbed
          },
          {
            id: "clin-draft",
            display_name: "Dr. Hidden",
            verification_status: "pending_verification",
            is_published: false,
          },
        ],
      },
      consultation_services: {
        data: [
          {
            id: "svc-1",
            slug: "initial-fertility-consult",
            name: "Initial Fertility Consultation",
            description: "30-min video consult",
            category_id: "cat-1",
            duration_minutes: 30,
            supports_online: true,
            supports_in_person: false,
            credit_eligible: true,
            cancellation_window_hours: 24,
            currency: "INR",
          },
        ],
      },
      clinician_service_assignments: {
        data: [
          {
            id: "as-1",
            clinician_id: "clin-1",
            service_id: "svc-1",
            standard_fee_paise: 150000,
            member_fee_paise: 120000,
            currency: "INR",
            duration_minutes: 30,
            supports_online: true,
            supports_in_person: false,
            credit_eligible: true,
            is_active: true,
          },
        ],
      },
      clinician_clinic_associations: { data: [] },
      care_clinics: { data: [] },
      membership_consultation_benefit_rules: { data: [] },
      user_memberships: {
        data: [
          {
            id: "mem-1",
            plan_id: "plan-plus",
            status: "active",
            starts_at: "2026-01-01T00:00:00.000Z",
            expires_at: "2027-12-31T00:00:00.000Z",
            revoked_at: null,
            membership_plans: { id: "plan-plus", tier_code: "premium", is_active: true },
          },
        ],
      },
    });

    const res = await listPublishedClinicians({
      supabaseAdmin: db,
      authenticatedUserId: "user-123",
      now: "2026-12-09T10:00:00.000Z",
    });

    assert.equal(res.ok, true);
    assert.equal(res.clinicians.length, 1);
    assert.equal(res.clinicians[0].display_name, "Dr. Ananya");
    assert.equal(res.clinicians[0].private_email, undefined);
    assert.equal(res.clinicians[0].services[0].payablePaise, 120000);
    assert.equal(res.clinicians[0].services[0].isActiveMember, true);
  });

  it("computes real clinician slots in scheduling_timezone and excludes breaks, blocked slots, and buffered bookings", async () => {
    // 2026-12-14 is Monday (day_of_week = 1)
    const db = makeTableRouter({
      clinician_profiles: {
        data: {
          id: "clin-1",
          scheduling_timezone: "Asia/Kolkata",
          supports_online: true,
          supports_in_person: false,
          verification_status: "verified",
          is_published: true,
        },
      },
      consultation_services: {
        data: { id: "svc-1", duration_minutes: 30, buffer_minutes: 0, min_notice_hours: 2, supports_online: true, status: "active" },
      },
      clinician_service_assignments: {
        data: { id: "as-1", duration_minutes: 30, buffer_minutes: 0, min_notice_hours: 2, supports_online: true, is_active: true },
      },
      clinician_availability_rules: {
        data: [
          {
            id: "rule-mon",
            consultation_mode: "online",
            day_of_week: 1,
            start_time: "10:00:00",
            end_time: "12:00:00",
            slot_duration_minutes: 30,
            buffer_minutes: 0,
            break_ranges: [{ start: "10:30", end: "11:00" }],
            advance_booking_days: 30,
            min_notice_hours: 2,
            is_active: true,
          },
        ],
      },
      clinician_blocked_slots: {
        // 11:00-11:30 IST = 05:30-06:00 UTC
        data: [{ starts_at: "2026-12-14T05:30:00.000Z", ends_at: "2026-12-14T06:00:00.000Z" }],
      },
      consultation_bookings: {
        data: [],
      },
    });

    const out = await getClinicianAvailableSlots({
      supabaseAdmin: db,
      clinicianId: "clin-1",
      serviceId: "svc-1",
      consultationMode: "online",
      dateIso: "2026-12-14",
      now: "2026-12-10T08:00:00.000Z",
    });

    assert.equal(out.ok, true);
    assert.equal(out.timezone, "Asia/Kolkata");
    // 10:00-10:30 (open), 10:30-11:00 (break), 11:00-11:30 (blocked), 11:30-12:00 (open)
    assert.equal(out.slots.length, 2);
    assert.equal(out.slots[0].slotStartAt, "2026-12-14T04:30:00.000Z");
    assert.equal(out.slots[1].slotStartAt, "2026-12-14T06:00:00.000Z");
  });

  it("maps booking statuses accurately and blocks cross-user booking cancellation", async () => {
    assert.equal(getCareBookingDisplayStatus({ status: "confirmed" }).label, "Confirmed");
    assert.equal(
      getCareBookingDisplayStatus({
        status: "pending_payment",
        reservation_expires_at: "2099-01-01T00:00:00.000Z",
      }).label,
      "Awaiting Payment"
    );
    assert.equal(
      getCareBookingDisplayStatus({
        status: "pending_payment",
        payment_status: "failed",
        reservation_expires_at: "2020-01-01T00:00:00.000Z",
      }).label,
      "Payment Failed"
    );

    const bookingsDb = makeTableRouter({
      consultation_bookings: { data: [] },
    });
    const listRes = await listConsumerCareBookings({
      supabaseAdmin: bookingsDb,
      authenticatedUserId: "user-123",
    });
    assert.equal(listRes.ok, true);
    assert.deepEqual(listRes.bookings, []);

    const otherOwnerDb = makeTableRouter({
      consultation_bookings: { data: { id: "bk-99", user_id: "victim-user", status: "confirmed" } },
    });
    const cancelOther = await cancelConsumerCareBooking({
      supabaseAdmin: otherOwnerDb,
      authenticatedUserId: "attacker-user",
      bookingId: "bk-99",
    });
    assert.equal(cancelOther.ok, false);
    assert.equal(cancelOther.status, 403);
  });

  it("renders My Bookings, My Reminders, Book an Appointment CTA, empty states, and preserves manual reminder CRUD", () => {
    assert.match(appointmentsPageSrc, /Book an Appointment/);
    assert.match(appointmentsPageSrc, /Your care journey, organized in one place\./);
    assert.match(appointmentsPageSrc, /My Bookings/);
    assert.match(appointmentsPageSrc, /My Reminders/);
    assert.match(appointmentsPageSrc, /No appointments booked yet\./);
    assert.match(appointmentsPageSrc, /Find a specialist and take the next step in your care journey\./);
    assert.match(appointmentsPageSrc, /Find a Specialist/);
    assert.match(appointmentsPageSrc, /\/api\/my-journey\/appointments/);
    assert.match(appointmentsPageSrc, /FertilityCalendar/);
    assert.match(appointmentsPageSrc, /Edit Appointment Reminder/);

    assert.match(bookingCardSrc, /Continue Payment/);
    assert.match(bookingCardSrc, /View Details/);
    assert.match(bookingModalSrc, /\/api\/my-journey\/care\/clinicians/);
    assert.match(bookingModalSrc, /\/api\/my-journey\/care\/availability/);
    assert.match(bookingModalSrc, /\/api\/my-journey\/care\/checkout/);
    assert.match(bookingModalSrc, /\/api\/my-journey\/care\/verify/);
    assert.match(bookingModalSrc, /c\.clinics/);
  });

  it("covers specialist discovery eligibility: published clinic + verified clinician + active service vs missing clinician, unverified, no service, no availability, inactive clinic, and clinic isolation", async () => {
    function makeFilterDb(tables) {
      return {
        from(table) {
          const filters = [];
          const ins = [];
          const chain = {
            select() { return chain; },
            eq(col, val) { filters.push((r) => r[col] === val); return chain; },
            in(col, vals) { ins.push((r) => vals.includes(r[col])); return chain; },
            lt() { return chain; },
            gt() { return chain; },
            order() { return exec(); },
            maybeSingle() {
              return exec().then(({ data, error }) => ({ data: data?.[0] || null, error }));
            },
            then(resolve, reject) {
              return exec().then(resolve, reject);
            },
          };
          async function exec() {
            let rows = [...(tables[table] || [])];
            for (const fn of filters) rows = rows.filter(fn);
            for (const fn of ins) rows = rows.filter(fn);
            return { data: rows, error: null };
          }
          return chain;
        },
      };
    }

    const baseTables = {
      professional_categories: [
        { id: "cat-1", slug: "fertility-specialists", name: "Fertility Specialists", is_medical: true, is_active: true, display_order: 1 },
      ],
      care_clinics: [
        {
          id: "cc-deepika",
          slug: "dr-deepika-women-clinic",
          name: "Dr Deepika Women Clinic",
          city: "Bengaluru",
          state: "KA",
          address_line: "Indiranagar",
          timezone: "Asia/Kolkata",
          verification_status: "verified",
          is_published: true,
        },
        {
          id: "cc-empty",
          slug: "empty-clinic",
          name: "Empty Clinic",
          city: "Mumbai",
          state: "MH",
          address_line: "Bandra",
          timezone: "Asia/Kolkata",
          verification_status: "verified",
          is_published: true,
        },
        {
          id: "cc-inactive",
          slug: "inactive-clinic",
          name: "Inactive Clinic",
          city: "Delhi",
          state: "DL",
          address_line: "South Ex",
          timezone: "Asia/Kolkata",
          verification_status: "verified",
          is_published: false,
        },
      ],
      clinician_profiles: [
        {
          id: "prof-bookable",
          slug: "dr-deepika-rao",
          display_name: "Dr. Deepika Rao",
          designation: "Fertility Specialist",
          qualifications: "MD, DGO",
          years_experience: 14,
          primary_category_id: "cat-1",
          specialisations: ["IVF", "PCOS"],
          supports_online: true,
          supports_in_person: true,
          standard_fee_paise: 150000,
          member_fee_paise: 120000,
          currency: "INR",
          scheduling_timezone: "Asia/Kolkata",
          verification_status: "verified",
          is_published: true,
        },
        {
          id: "prof-unverified",
          slug: "dr-unverified",
          display_name: "Dr. Unverified",
          designation: "Gynaecologist",
          primary_category_id: "cat-1",
          supports_online: true,
          supports_in_person: true,
          standard_fee_paise: 100000,
          member_fee_paise: 80000,
          currency: "INR",
          verification_status: "pending_verification",
          is_published: false,
        },
        {
          id: "prof-no-service",
          slug: "dr-no-service",
          display_name: "Dr. No Service",
          designation: "Fertility Specialist",
          primary_category_id: "cat-1",
          supports_online: true,
          supports_in_person: true,
          standard_fee_paise: 100000,
          member_fee_paise: 80000,
          currency: "INR",
          verification_status: "verified",
          is_published: true,
        },
        {
          id: "prof-inactive-clinic-only",
          slug: "dr-inactive-clinic",
          display_name: "Dr. Inactive Clinic",
          designation: "Fertility Specialist",
          primary_category_id: "cat-1",
          supports_online: false,
          supports_in_person: true,
          standard_fee_paise: 100000,
          member_fee_paise: 80000,
          currency: "INR",
          verification_status: "verified",
          is_published: true,
        },
      ],
      clinician_clinic_associations: [
        { clinician_id: "prof-bookable", care_clinic_id: "cc-deepika", role_label: "Lead", is_primary: true, is_active: true },
        { clinician_id: "prof-no-service", care_clinic_id: "cc-deepika", role_label: "Consultant", is_primary: false, is_active: true },
        { clinician_id: "prof-inactive-clinic-only", care_clinic_id: "cc-inactive", role_label: "Lead", is_primary: true, is_active: true },
      ],
      consultation_services: [
        {
          id: "svc-active",
          slug: "initial-fertility",
          name: "Initial Fertility Consultation",
          description: "Comprehensive consultation",
          category_id: "cat-1",
          duration_minutes: 30,
          supports_online: true,
          supports_in_person: true,
          credit_eligible: true,
          cancellation_window_hours: 24,
          currency: "INR",
          status: "active",
          display_order: 1,
        },
      ],
      clinician_service_assignments: [
        {
          id: "assign-1",
          clinician_id: "prof-bookable",
          service_id: "svc-active",
          standard_fee_paise: 150000,
          member_fee_paise: 120000,
          currency: "INR",
          duration_minutes: 30,
          supports_online: true,
          supports_in_person: true,
          credit_eligible: true,
          is_active: true,
        },
        {
          id: "assign-2",
          clinician_id: "prof-inactive-clinic-only",
          service_id: "svc-active",
          standard_fee_paise: 100000,
          member_fee_paise: 80000,
          currency: "INR",
          duration_minutes: 30,
          supports_online: false,
          supports_in_person: true,
          credit_eligible: false,
          is_active: true,
        },
      ],
      membership_consultation_benefit_rules: [],
      clinician_availability_rules: [],
      clinician_blocked_slots: [],
      consultation_bookings: [],
    };

    const db = makeFilterDb(baseTables);

    // 1. Only Dr. Deepika Rao (verified + published + active service + published clinic) is returned
    const res = await listPublishedClinicians({
      supabaseAdmin: db,
      query: "Dr Deepika Women Clinic",
    });
    assert.equal(res.ok, true);
    assert.equal(res.clinicians.length, 1);
    assert.equal(res.clinicians[0].id, "prof-bookable");
    assert.equal(res.clinicians[0].clinics[0].id, "cc-deepika");
    assert.equal(res.clinicians[0].clinics[0].name, "Dr Deepika Women Clinic");

    // 2. Clinic with no clinicians ("Empty Clinic") does not appear in discovery
    const emptySearch = await listPublishedClinicians({
      supabaseAdmin: db,
      query: "Empty Clinic",
    });
    assert.equal(emptySearch.clinicians.length, 0);

    // 3. Inactive clinic + in-person-only clinician does not appear
    const inactiveSearch = await listPublishedClinicians({
      supabaseAdmin: db,
      query: "Inactive Clinic",
    });
    assert.equal(inactiveSearch.clinicians.length, 0);

    // 4. Clinician with no availability returns 0 slots (never fabricated)
    const slotsRes = await getClinicianAvailableSlots({
      supabaseAdmin: db,
      clinicianId: "prof-bookable",
      serviceId: "svc-active",
      consultationMode: "in_person",
      careClinicId: "cc-deepika",
      dateIso: "2026-12-14",
      now: "2026-12-09T00:00:00Z",
    });
    assert.equal(slotsRes.ok, true);
    assert.deepEqual(slotsRes.slots, []);

    // 5. Verified but unassociated (in-person-only), inactive association, and inactive service are excluded
    const edgeDb = makeFilterDb({
      ...baseTables,
      clinician_profiles: [
        ...baseTables.clinician_profiles,
        {
          id: "prof-unassociated-inperson",
          slug: "dr-unassoc",
          display_name: "Dr. Unassociated",
          designation: "Fertility Specialist",
          primary_category_id: "cat-1",
          supports_online: false,
          supports_in_person: true,
          standard_fee_paise: 100000,
          member_fee_paise: 80000,
          currency: "INR",
          verification_status: "verified",
          is_published: true,
        },
        {
          id: "prof-inactive-assoc",
          slug: "dr-inactive-assoc",
          display_name: "Dr. Inactive Assoc",
          designation: "Fertility Specialist",
          primary_category_id: "cat-1",
          supports_online: false,
          supports_in_person: true,
          standard_fee_paise: 100000,
          member_fee_paise: 80000,
          currency: "INR",
          verification_status: "verified",
          is_published: true,
        },
        {
          id: "prof-inactive-svc",
          slug: "dr-inactive-svc",
          display_name: "Dr. Inactive Service",
          designation: "Fertility Specialist",
          primary_category_id: "cat-1",
          supports_online: true,
          supports_in_person: true,
          standard_fee_paise: 100000,
          member_fee_paise: 80000,
          currency: "INR",
          verification_status: "verified",
          is_published: true,
        },
      ],
      clinician_clinic_associations: [
        ...baseTables.clinician_clinic_associations,
        { clinician_id: "prof-inactive-assoc", care_clinic_id: "cc-deepika", role_label: "Lead", is_primary: true, is_active: false },
        { clinician_id: "prof-inactive-svc", care_clinic_id: "cc-empty", role_label: "Lead", is_primary: true, is_active: true },
      ],
      consultation_services: [
        ...baseTables.consultation_services,
        {
          id: "svc-draft",
          slug: "draft-service",
          name: "Draft Service",
          category_id: "cat-1",
          duration_minutes: 30,
          supports_online: true,
          supports_in_person: true,
          currency: "INR",
          status: "draft",
        },
      ],
      clinician_service_assignments: [
        ...baseTables.clinician_service_assignments,
        {
          id: "assign-unassoc",
          clinician_id: "prof-unassociated-inperson",
          service_id: "svc-active",
          standard_fee_paise: 100000,
          member_fee_paise: 80000,
          currency: "INR",
          duration_minutes: 30,
          supports_online: false,
          supports_in_person: true,
          is_active: true,
        },
        {
          id: "assign-inactive-assoc",
          clinician_id: "prof-inactive-assoc",
          service_id: "svc-active",
          standard_fee_paise: 100000,
          member_fee_paise: 80000,
          currency: "INR",
          duration_minutes: 30,
          supports_online: false,
          supports_in_person: true,
          is_active: true,
        },
        {
          id: "assign-draft-svc",
          clinician_id: "prof-inactive-svc",
          service_id: "svc-draft",
          standard_fee_paise: 100000,
          member_fee_paise: 80000,
          currency: "INR",
          duration_minutes: 30,
          supports_online: true,
          supports_in_person: true,
          is_active: true,
        },
      ],
    });

    const allEligible = await listPublishedClinicians({ supabaseAdmin: edgeDb });
    assert.equal(allEligible.ok, true);
    assert.deepEqual(allEligible.clinicians.map((c) => c.id), ["prof-bookable"]);

    // 6. Multiple clinics do not leak each other's clinicians
    const clinic2Search = await listPublishedClinicians({ supabaseAdmin: edgeDb, query: "Empty Clinic" });
    assert.equal(clinic2Search.clinicians.length, 0);
  });

  it("computes monthly calendar availability, disables past/unavailable dates, respects mode/timezone, and renders calendar + grouped slots UI", async () => {
    function makeMonthDb(tables) {
      return {
        from(table) {
          const filters = [];
          const ins = [];
          const chain = {
            select() { return chain; },
            eq(col, val) { filters.push((r) => r[col] === val); return chain; },
            in(col, vals) { ins.push((r) => vals.includes(r[col])); return chain; },
            lt() { return chain; },
            gt() { return chain; },
            order() { return exec(); },
            maybeSingle() {
              return exec().then(({ data, error }) => ({ data: data?.[0] || null, error }));
            },
            then(resolve, reject) {
              return exec().then(resolve, reject);
            },
          };
          async function exec() {
            let rows = [...(tables[table] || [])];
            for (const fn of filters) rows = rows.filter(fn);
            for (const fn of ins) rows = rows.filter(fn);
            return { data: rows, error: null };
          }
          return chain;
        },
      };
    }

    // Mondays in Dec 2026: 7, 14, 21, 28. With now = 2026-12-09, Dec 7 is past; Dec 14, 21, 28 are upcoming Mondays.
    const monthDb = makeMonthDb({
      clinician_profiles: [
        {
          id: "clin-cal",
          scheduling_timezone: "Asia/Kolkata",
          supports_online: true,
          supports_in_person: true,
          verification_status: "verified",
          is_published: true,
        },
      ],
      consultation_services: [
        {
          id: "svc-cal",
          duration_minutes: 30,
          buffer_minutes: 0,
          min_notice_hours: 2,
          supports_online: true,
          supports_in_person: true,
          status: "active",
        },
      ],
      clinician_service_assignments: [
        {
          id: "assign-cal",
          clinician_id: "clin-cal",
          service_id: "svc-cal",
          duration_minutes: 30,
          buffer_minutes: 0,
          min_notice_hours: 2,
          supports_online: true,
          supports_in_person: true,
          is_active: true,
        },
      ],
      clinician_availability_rules: [
        {
          id: "rule-online-mon",
          clinician_id: "clin-cal",
          care_clinic_id: null,
          consultation_mode: "online",
          day_of_week: 1, // Monday
          start_time: "09:00:00",
          end_time: "10:00:00",
          slot_duration_minutes: 30,
          buffer_minutes: 0,
          break_ranges: [],
          advance_booking_days: 60,
          min_notice_hours: 2,
          is_active: true,
        },
      ],
      clinician_blocked_slots: [
        // Block all of Dec 21 in IST
        {
          clinician_id: "clin-cal",
          starts_at: "2026-12-21T00:00:00+05:30",
          ends_at: "2026-12-21T23:59:59+05:30",
        },
      ],
      consultation_bookings: [],
    });

    const decOnline = await getClinicianMonthlyAvailability({
      supabaseAdmin: monthDb,
      clinicianId: "clin-cal",
      serviceId: "svc-cal",
      consultationMode: "online",
      monthIso: "2026-12",
      now: "2026-12-09T06:00:00Z",
    });

    assert.equal(decOnline.ok, true);
    assert.equal(decOnline.hasConfiguredRules, true);
    assert.equal(decOnline.timezone, "Asia/Kolkata");
    assert.equal(decOnline.todayDate, "2026-12-09");
    // Dec 7 is past (isPast: true), Dec 21 is blocked, so only Dec 14 and Dec 28 are available
    assert.deepEqual(decOnline.availableDates, ["2026-12-14", "2026-12-28"]);
    const dec07 = decOnline.days.find((d) => d.date === "2026-12-07");
    assert.equal(dec07.isPast, true);
    assert.equal(dec07.available, false);

    // Month navigation to Jan 2027 yields Mondays within 60-day advance window
    const janOnline = await getClinicianMonthlyAvailability({
      supabaseAdmin: monthDb,
      clinicianId: "clin-cal",
      serviceId: "svc-cal",
      consultationMode: "online",
      monthIso: "2027-01",
      now: "2026-12-09T06:00:00Z",
    });
    assert.equal(janOnline.ok, true);
    assert.equal(janOnline.hasConfiguredRules, true);
    assert.equal(janOnline.availableDates.includes("2027-01-04"), true);

    // Changing mode to in_person returns hasConfiguredRules: false & 0 available dates (never fabricated)
    const decInPerson = await getClinicianMonthlyAvailability({
      supabaseAdmin: monthDb,
      clinicianId: "clin-cal",
      serviceId: "svc-cal",
      consultationMode: "in_person",
      monthIso: "2026-12",
      now: "2026-12-09T06:00:00Z",
    });
    assert.equal(decInPerson.ok, true);
    assert.equal(decInPerson.hasConfiguredRules, false);
    assert.deepEqual(decInPerson.availableDates, []);

    // Route handler forwards ?month=YYYY-MM cleanly
    const routeRes = await handleCareAvailabilityGet(
      new Request(
        "https://www.sorafertility.com/api/my-journey/care/availability?clinicianId=clin-cal&serviceId=svc-cal&mode=online&month=2026-12"
      ),
      {
        getConsumerContext: authedCtx(),
        getMonthlyAvailability: async (args) => {
          assert.equal(args.monthIso, "2026-12");
          return decOnline;
        },
      }
    );
    assert.equal(routeRes.status, 200);
    const routeJson = await routeRes.json();
    assert.equal(routeJson.hasConfiguredRules, true);
    assert.deepEqual(routeJson.availableDates, ["2026-12-14", "2026-12-28"]);

    // Verify Step 3 UI uses monthly calendar, grouped slots, legend, missing-schedule notice, and Review Booking guard
    assert.match(bookingModalSrc, /Previous month/);
    assert.match(bookingModalSrc, /Next month/);
    assert.match(bookingModalSrc, /Unavailable \/ Past/);
    assert.match(bookingModalSrc, /Consultation schedule not configured yet/);
    assert.match(bookingModalSrc, /\/clinic\/clinicians/);
    assert.match(bookingModalSrc, /groupSlotsByPeriod/);
    assert.match(bookingModalSrc, /Review Booking/);
    assert.doesNotMatch(bookingModalSrc, /type="date"/);
  });
});
