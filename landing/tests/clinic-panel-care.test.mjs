import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  cancelClinicCareBooking,
  getClinicDashboardSummary,
  listClinicCareBookings,
  listClinicClinicians,
  toggleClinicClinicianAssociation,
} from "../src/lib/care/clinicPortal.js";

function createMockAdmin(tables = {}, rpcResults = {}) {
  return {
    from(table) {
      const state = {
        table,
        filters: [],
        ins: [],
        orderCol: null,
        asc: true,
        updateData: null,
      };
      const api = {
        select() {
          return api;
        },
        eq(col, val) {
          state.filters.push((r) => r[col] === val);
          return api;
        },
        in(col, vals) {
          state.ins.push((r) => vals.includes(r[col]));
          return api;
        },
        order(col, opts = {}) {
          state.orderCol = col;
          state.asc = opts.ascending !== false;
          return api;
        },
        update(data) {
          state.updateData = data;
          return api;
        },
        async maybeSingle() {
          const res = await exec();
          return { data: res.data?.[0] || null, error: res.error || null };
        },
        async single() {
          const res = await exec();
          return { data: res.data?.[0] || null, error: res.error || null };
        },
        then(resolve, reject) {
          return exec().then(resolve, reject);
        },
      };

      async function exec() {
        const entry = tables[state.table];
        if (entry && entry.error) {
          return { data: null, error: entry.error };
        }
        let rows = Array.isArray(entry) ? [...entry] : [];
        for (const fn of state.filters) rows = rows.filter(fn);
        for (const fn of state.ins) rows = rows.filter(fn);
        if (state.updateData) {
          rows = rows.map((r) => ({ ...r, ...state.updateData }));
        }
        if (state.orderCol) {
          rows.sort((a, b) => {
            const av = a[state.orderCol];
            const bv = b[state.orderCol];
            if (av === bv) return 0;
            return (av < bv ? -1 : 1) * (state.asc ? 1 : -1);
          });
        }
        return { data: rows, error: null };
      }

      return api;
    },
    async rpc(fnName, params) {
      if (rpcResults[fnName]) {
        return rpcResults[fnName](params);
      }
      return { data: { id: params.p_booking_id, status: "cancelled" }, error: null };
    },
  };
}

describe("Clinic Panel Care Booking & Focused Redesign", () => {
  it("rejects unauthenticated requests with 401 across all clinic portal helpers", async () => {
    const admin = createMockAdmin();
    const d = await getClinicDashboardSummary({ supabaseAdmin: admin, clinicId: "" });
    const a = await listClinicCareBookings({ supabaseAdmin: admin, clinicId: "" });
    const c = await cancelClinicCareBooking({ supabaseAdmin: admin, clinicId: "", bookingId: "b1" });
    const cl = await listClinicClinicians({ supabaseAdmin: admin, clinicId: "" });
    const t = await toggleClinicClinicianAssociation({
      supabaseAdmin: admin,
      clinicId: "",
      associationId: "assoc-1",
      isActive: false,
    });

    assert.equal(d.status, 401);
    assert.equal(a.status, 401);
    assert.equal(c.status, 401);
    assert.equal(cl.status, 401);
    assert.equal(t.status, 401);
  });

  it("handles unmigrated Phase 10 tables gracefully without crashing or inventing data", async () => {
    const schemaErr = { code: "PGRST205", message: "Could not find the table 'public.care_clinics' in the schema cache" };
    const admin = createMockAdmin({
      leads: [
        { id: "l1", clinic_id: "clinic-1", name: "Anita", email: "a@test.com", status: "new", triage_tier: "high", created_at: "2026-12-08T10:00:00Z" },
      ],
      clinic_registry: [{ clinic_id: "clinic-1", name: "Hope Fertility", owner_name: "Dr. Rao" }],
      care_clinics: { error: schemaErr },
    });

    const dash = await getClinicDashboardSummary({ supabaseAdmin: admin, clinicId: "clinic-1" });
    assert.equal(dash.ok, true);
    assert.equal(dash.summary.totalLeads, 1);
    assert.equal(dash.summary.newLeads, 1);
    assert.equal(dash.summary.upcomingAppointments, 0);
    assert.equal(dash.careUnavailable, true);

    const appts = await listClinicCareBookings({ supabaseAdmin: admin, clinicId: "clinic-1" });
    assert.equal(appts.ok, false);
    assert.equal(appts.status, 503);
    assert.equal(appts.unavailable, true);
    assert.deepEqual(appts.bookings, []);

    const clins = await listClinicClinicians({ supabaseAdmin: admin, clinicId: "clinic-1" });
    assert.equal(clins.ok, false);
    assert.equal(clins.status, 503);
    assert.equal(clins.unavailable, true);
  });

  it("enforces clinic-level isolation for appointments, cancellations, and clinician associations", async () => {
    const admin = createMockAdmin({
      care_clinics: [
        { id: "care-a", legacy_clinic_id: "clinic-a", name: "Clinic A", city: "Bengaluru", state: "KA", address_line: "MG Road", timezone: "Asia/Kolkata" },
        { id: "care-b", legacy_clinic_id: "clinic-b", name: "Clinic B", city: "Mumbai", state: "MH", address_line: "Bandra", timezone: "Asia/Kolkata" },
      ],
      consultation_bookings: [
        {
          id: "booking-a",
          booking_ref: "SORA-A1",
          user_id: "user-1",
          clinician_id: "prof-1",
          service_id: "svc-1",
          care_clinic_id: "care-a",
          consultation_mode: "in_person",
          slot_start_at: "2026-12-12T06:00:00Z",
          slot_end_at: "2026-12-12T06:30:00Z",
          clinician_timezone: "Asia/Kolkata",
          consumer_timezone: "Asia/Kolkata",
          status: "confirmed",
          payment_status: "paid",
          payable_paise: 150000,
          currency: "INR",
          credit_applied: false,
        },
        {
          id: "booking-b",
          booking_ref: "SORA-B1",
          user_id: "user-2",
          clinician_id: "prof-1",
          service_id: "svc-1",
          care_clinic_id: "care-b",
          consultation_mode: "in_person",
          slot_start_at: "2026-12-12T07:00:00Z",
          slot_end_at: "2026-12-12T07:30:00Z",
          clinician_timezone: "Asia/Kolkata",
          consumer_timezone: "Asia/Kolkata",
          status: "confirmed",
          payment_status: "paid",
          payable_paise: 150000,
          currency: "INR",
          credit_applied: false,
        },
      ],
      clinician_profiles: [
        {
          id: "prof-1",
          slug: "dr-meera",
          display_name: "Dr. Meera",
          designation: "Fertility Specialist",
          qualifications: "MD, DGO",
          years_experience: 12,
          primary_category_id: "cat-1",
          specialisations: ["IVF"],
          languages: ["English", "Hindi"],
          supports_online: true,
          supports_in_person: true,
          scheduling_timezone: "Asia/Kolkata",
          verification_status: "verified",
          is_published: true,
        },
      ],
      consultation_services: [{ id: "svc-1", name: "Initial Fertility Consultation", duration_minutes: 30, cancellation_window_hours: 12, status: "active" }],
      professional_categories: [{ id: "cat-1", name: "Fertility Specialists" }],
      consumer_profiles: [
        { user_id: "user-1", display_name: "Priya S." },
        { user_id: "user-2", display_name: "Riya M." },
      ],
      clinician_clinic_associations: [
        { id: "assoc-a", clinician_id: "prof-1", care_clinic_id: "care-a", role_label: "Lead Consultant", is_primary: true, is_active: true },
        { id: "assoc-b", clinician_id: "prof-1", care_clinic_id: "care-b", role_label: "Visiting", is_primary: false, is_active: true },
      ],
      clinician_service_assignments: [
        { id: "assign-1", clinician_id: "prof-1", service_id: "svc-1", standard_fee_paise: 150000, member_fee_paise: 120000, supports_online: true, supports_in_person: true, is_active: true },
      ],
      clinician_availability_rules: [
        { id: "rule-1", clinician_id: "prof-1", care_clinic_id: "care-a", consultation_mode: "in_person", day_of_week: 1, start_time: "09:00:00", end_time: "13:00:00", slot_duration_minutes: 30, buffer_minutes: 10, is_active: true },
      ],
    });

    const listA = await listClinicCareBookings({
      supabaseAdmin: admin,
      clinicId: "clinic-a",
      filter: "upcoming",
      now: "2026-12-09T00:00:00Z",
    });
    assert.equal(listA.ok, true);
    assert.equal(listA.bookings.length, 1);
    assert.equal(listA.bookings[0].bookingRef, "SORA-A1");
    assert.equal(listA.bookings[0].patientName, "Priya S.");

    const crossCancel = await cancelClinicCareBooking({
      supabaseAdmin: admin,
      clinicId: "clinic-a",
      bookingId: "booking-b",
    });
    assert.equal(crossCancel.ok, false);
    assert.equal(crossCancel.status, 403);

    const ownCancel = await cancelClinicCareBooking({
      supabaseAdmin: admin,
      clinicId: "clinic-a",
      bookingId: "booking-a",
      reason: "Rescheduled",
    });
    assert.equal(ownCancel.ok, true);

    const crossToggle = await toggleClinicClinicianAssociation({
      supabaseAdmin: admin,
      clinicId: "clinic-a",
      associationId: "assoc-b",
      isActive: false,
    });
    assert.equal(crossToggle.ok, false);
    assert.equal(crossToggle.status, 403);

    const cliniciansA = await listClinicClinicians({ supabaseAdmin: admin, clinicId: "clinic-a" });
    assert.equal(cliniciansA.ok, true);
    assert.equal(cliniciansA.clinicians.length, 1);
    assert.equal(cliniciansA.clinicians[0].verificationStatus, "verified");
    assert.equal(cliniciansA.clinicians[0].availabilityStatus, "Schedule Active");
    assert.equal(cliniciansA.clinicians[0].weeklySchedule.length, 1);
  });

  it("verifies exact 6-item navigation, Dashboard cards, Leads preservation, and Settings Widget Embed", () => {
    const shell = fs.readFileSync(path.join(process.cwd(), "src/app/clinic/ClinicShell.js"), "utf8");
    const dash = fs.readFileSync(path.join(process.cwd(), "src/app/clinic/page.js"), "utf8");
    const leads = fs.readFileSync(path.join(process.cwd(), "src/app/clinic/leads/page.js"), "utf8");
    const settings = fs.readFileSync(path.join(process.cwd(), "src/app/clinic/settings/page.js"), "utf8");
    const widget = fs.readFileSync(path.join(process.cwd(), "src/app/clinic/widget/WidgetEmbedSection.js"), "utf8");

    assert.match(shell, /name:\s*"Dashboard"/);
    assert.match(shell, /name:\s*"Leads"/);
    assert.match(shell, /name:\s*"Appointments"/);
    assert.match(shell, /name:\s*"Clinicians & Availability"/);
    assert.match(shell, /name:\s*"Billing"/);
    assert.match(shell, /name:\s*"Settings"/);
    assert.doesNotMatch(shell, /name:\s*"Widget Embed"/);

    assert.match(dash, /Total Leads/);
    assert.match(dash, /New \/ Uncontacted Leads/);
    assert.match(dash, /Upcoming Appointments/);
    assert.match(dash, /Pending Appointments/);
    assert.match(dash, /Recent Leads/);
    assert.match(dash, /Upcoming Appointments/);

    assert.match(leads, /\/api\/clinic\/leads/);
    assert.match(leads, /LeadDetailsModal/);
    assert.match(settings, /Clinic Profile/);
    assert.match(settings, /Team Access/);
    assert.match(settings, /Widget Embed/);
    assert.match(settings, /WidgetEmbedSection/);
    assert.match(widget, /\/api\/clinic\/widget/);
  });
});
