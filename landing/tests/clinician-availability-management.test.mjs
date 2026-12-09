import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  createClinicianBlockedSlot,
  deleteClinicianBlockedSlot,
  getClinicianAvailabilityWorkspace,
  saveClinicianWeeklySchedule,
} from "../src/lib/care/clinicianAvailability.js";
import {
  getClinicianAvailableSlots,
  getClinicianMonthlyAvailability,
} from "../src/lib/care/directory.js";

function createInMemoryAvailabilityDb(initial = {}) {
  const db = {
    clinician_profiles: [...(initial.clinician_profiles || [])],
    clinician_accounts: [...(initial.clinician_accounts || [])],
    clinician_clinic_associations: [...(initial.clinician_clinic_associations || [])],
    care_clinics: [...(initial.care_clinics || [])],
    consultation_services: [...(initial.consultation_services || [])],
    clinician_service_assignments: [...(initial.clinician_service_assignments || [])],
    clinician_availability_rules: [...(initial.clinician_availability_rules || [])],
    clinician_blocked_slots: [...(initial.clinician_blocked_slots || [])],
    consultation_bookings: [...(initial.consultation_bookings || [])],
    care_audit_log: [...(initial.care_audit_log || [])],
  };

  let idSeq = 1;

  return {
    db,
    from(table) {
      const state = {
        table,
        filters: [],
        ins: [],
        ltFilters: [],
        gtFilters: [],
        gteFilters: [],
        orderCol: null,
        asc: true,
        insertData: null,
        deleteMode: false,
      };
      const api = {
        select() { return api; },
        eq(col, val) { state.filters.push((r) => r[col] === val); return api; },
        in(col, vals) { state.ins.push((r) => vals.includes(r[col])); return api; },
        lt(col, val) { state.ltFilters.push((r) => new Date(r[col]).getTime() < new Date(val).getTime()); return api; },
        gt(col, val) { state.gtFilters.push((r) => new Date(r[col]).getTime() > new Date(val).getTime()); return api; },
        gte(col, val) { state.gteFilters.push((r) => new Date(r[col]).getTime() >= new Date(val).getTime()); return api; },
        order(col, opts = {}) {
          state.orderCol = col;
          state.asc = opts.ascending !== false;
          return api;
        },
        insert(data) { state.insertData = data; return api; },
        delete() { state.deleteMode = true; return api; },
        async maybeSingle() {
          const res = await exec();
          return { data: res.data?.[0] || null, error: null };
        },
        async single() {
          const res = await exec();
          return { data: res.data?.[0] || null, error: null };
        },
        then(resolve, reject) {
          return exec().then(resolve, reject);
        },
      };

      async function exec() {
        const list = db[state.table] || [];
        if (state.insertData) {
          const rows = Array.isArray(state.insertData) ? state.insertData : [state.insertData];
          const inserted = rows.map((row) => ({
            id: row.id || `${state.table}-${idSeq++}`,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            ...row,
          }));
          db[state.table] = [...list, ...inserted];
          return { data: inserted, error: null };
        }

        let matched = [...list];
        for (const fn of state.filters) matched = matched.filter(fn);
        for (const fn of state.ins) matched = matched.filter(fn);
        for (const fn of state.ltFilters) matched = matched.filter(fn);
        for (const fn of state.gtFilters) matched = matched.filter(fn);
        for (const fn of state.gteFilters) matched = matched.filter(fn);

        if (state.deleteMode) {
          const ids = new Set(matched.map((r) => r.id));
          db[state.table] = list.filter((r) => !ids.has(r.id));
          return { data: matched, error: null };
        }

        if (state.orderCol) {
          matched.sort((a, b) => {
            const av = a[state.orderCol];
            const bv = b[state.orderCol];
            if (av === bv) return 0;
            return (av < bv ? -1 : 1) * (state.asc ? 1 : -1);
          });
        }
        return { data: matched, error: null };
      }

      return api;
    },
  };
}

describe("Clinician Availability Management Module", () => {
  it("enforces isolated clinician authentication in all API routes", () => {
    const availRoute = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/clinician/availability/route.js"),
      "utf8"
    );
    const blocksRoute = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/clinician/availability/blocks/route.js"),
      "utf8"
    );
    const loginRoute = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/clinician/login/route.js"),
      "utf8"
    );

    assert.match(availRoute, /requireClinicianContext\(\)/);
    assert.match(blocksRoute, /requireClinicianContext\(\)/);
    assert.match(loginRoute, /CLINICIAN_ACCESS_COOKIE/);
    assert.match(loginRoute, /clinician_accounts/);
  });

  it("allows verified clinician to save schedule, respects breaks/blocks, updates patient calendar, and blocks cross-clinician/unverified mutations", async () => {
    const mock = createInMemoryAvailabilityDb({
      clinician_profiles: [
        {
          id: "clin-verified",
          display_name: "Dr. Deepika",
          designation: "OBG",
          scheduling_timezone: "Asia/Kolkata",
          supports_online: true,
          supports_in_person: true,
          verification_status: "verified",
          is_published: true,
        },
        {
          id: "clin-unverified",
          display_name: "Dr. Pending",
          designation: "OBG",
          scheduling_timezone: "Asia/Kolkata",
          supports_online: true,
          supports_in_person: false,
          verification_status: "pending_verification",
          is_published: false,
        },
      ],
      care_clinics: [{ id: "cc-1", name: "Dr Deepika Women Clinic", city: "New Delhi" }],
      clinician_clinic_associations: [
        { id: "assoc-1", clinician_id: "clin-verified", care_clinic_id: "cc-1", is_active: true },
      ],
      consultation_services: [
        {
          id: "svc-1",
          name: "Initial Fertility Consultation",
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
          id: "assign-1",
          clinician_id: "clin-verified",
          service_id: "svc-1",
          duration_minutes: 30,
          buffer_minutes: 0,
          min_notice_hours: 2,
          supports_online: true,
          supports_in_person: true,
          is_active: true,
        },
      ],
    });

    // Unverified clinician rejected (403)
    const unverifiedWs = await getClinicianAvailabilityWorkspace({
      supabaseAdmin: mock,
      clinicianId: "clin-unverified",
    });
    assert.equal(unverifiedWs.status, 403);

    const unverifiedSave = await saveClinicianWeeklySchedule({
      supabaseAdmin: mock,
      clinicianId: "clin-unverified",
      rules: [{ day_of_week: 1, start_time: "09:00", end_time: "12:00", consultation_mode: "online" }],
    });
    assert.equal(unverifiedSave.status, 403);

    // Invalid / overlapping rules rejected (400)
    const invalidOrder = await saveClinicianWeeklySchedule({
      supabaseAdmin: mock,
      clinicianId: "clin-verified",
      rules: [{ day_of_week: 1, start_time: "17:00", end_time: "09:00", consultation_mode: "online" }],
    });
    assert.equal(invalidOrder.status, 400);

    const overlapping = await saveClinicianWeeklySchedule({
      supabaseAdmin: mock,
      clinicianId: "clin-verified",
      rules: [
        { day_of_week: 1, start_time: "09:00", end_time: "13:00", consultation_mode: "online" },
        { day_of_week: 1, start_time: "12:00", end_time: "16:00", consultation_mode: "online" },
      ],
    });
    assert.equal(overlapping.status, 400);

    // Verified clinician saves Monday schedule 09:00-11:00 with break 09:30-10:00
    const saved = await saveClinicianWeeklySchedule({
      supabaseAdmin: mock,
      clinicianId: "clin-verified",
      now: "2026-12-09T06:00:00Z",
      rules: [
        {
          day_of_week: 1, // Monday
          start_time: "09:00",
          end_time: "11:00",
          break_ranges: [{ start: "09:30", end: "10:00" }],
          slot_duration_minutes: 30,
          buffer_minutes: 0,
          consultation_mode: "both",
          care_clinic_id: "cc-1",
          advance_booking_days: 30,
          min_notice_hours: 2,
        },
      ],
    });
    assert.equal(saved.ok, true);
    assert.equal(saved.rules.length, 1);

    // Block Dec 21 as leave
    const blockRes = await createClinicianBlockedSlot({
      supabaseAdmin: mock,
      clinicianId: "clin-verified",
      dateIso: "2026-12-21",
      startTime: "00:00",
      endTime: "23:59",
      reasonType: "leave",
      notes: "Personal holiday",
      now: "2026-12-09T06:00:00Z",
    });
    assert.equal(blockRes.ok, true);

    // Cross-clinician block deletion rejected (403)
    const crossDel = await deleteClinicianBlockedSlot({
      supabaseAdmin: mock,
      clinicianId: "clin-other",
      blockId: blockRes.blockedSlot.id,
    });
    assert.equal(crossDel.status, 403);

    // Patient monthly calendar reflects Dec 14 and Dec 28 (Dec 21 blocked)
    const monthly = await getClinicianMonthlyAvailability({
      supabaseAdmin: mock,
      clinicianId: "clin-verified",
      serviceId: "svc-1",
      consultationMode: "in_person",
      careClinicId: "cc-1",
      monthIso: "2026-12",
      now: "2026-12-09T06:00:00Z",
    });
    assert.equal(monthly.ok, true);
    assert.equal(monthly.hasConfiguredRules, true);
    assert.deepEqual(monthly.availableDates, ["2026-12-14", "2026-12-28"]);

    // Day slots respect break 09:30-10:00 (09:00, 10:00, 10:30)
    const daySlots = await getClinicianAvailableSlots({
      supabaseAdmin: mock,
      clinicianId: "clin-verified",
      serviceId: "svc-1",
      consultationMode: "in_person",
      careClinicId: "cc-1",
      dateIso: "2026-12-14",
      now: "2026-12-09T06:00:00Z",
    });
    assert.equal(daySlots.slots.length, 3);

    // Confirmed booking on Dec 14 10:00 IST cannot be silently invalidated by blocking or removing Monday hours
    mock.db.consultation_bookings.push({
      id: "bk-1",
      booking_ref: "SORA-900",
      clinician_id: "clin-verified",
      status: "confirmed",
      consultation_mode: "in_person",
      care_clinic_id: "cc-1",
      slot_start_at: "2026-12-14T04:30:00Z", // 10:00 IST
      slot_end_at: "2026-12-14T05:00:00Z",
    });

    const conflictBlock = await createClinicianBlockedSlot({
      supabaseAdmin: mock,
      clinicianId: "clin-verified",
      dateIso: "2026-12-14",
      now: "2026-12-09T06:00:00Z",
    });
    assert.equal(conflictBlock.status, 409);

    const conflictReplace = await saveClinicianWeeklySchedule({
      supabaseAdmin: mock,
      clinicianId: "clin-verified",
      now: "2026-12-09T06:00:00Z",
      rules: [], // trying to wipe Monday while confirmed booking exists
    });
    assert.equal(conflictReplace.status, 409);
  });
});
