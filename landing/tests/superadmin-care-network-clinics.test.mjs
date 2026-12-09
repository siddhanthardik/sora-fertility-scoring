import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  assignConsultationServiceToClinician,
  associateClinicianWithCareClinic,
  createCareNetworkClinicLink,
  listSuperadminCareClinics,
  updateCareNetworkClinicProfile,
  updateClinicianClinicAssociation,
  updateClinicianServiceAssignment,
} from "../src/lib/care/superadminClinics.js";
import { listClinicCareBookings, listClinicClinicians } from "../src/lib/care/clinicPortal.js";
import { SUPERADMIN_NAV_GROUPS } from "../src/lib/superadmin-nav.js";

function createInMemorySuperadminDb(initial = {}) {
  const db = {
    clinic_registry: [...(initial.clinic_registry || [])],
    care_clinics: [...(initial.care_clinics || [])],
    clinician_clinic_associations: [...(initial.clinician_clinic_associations || [])],
    clinician_profiles: [...(initial.clinician_profiles || [])],
    clinician_service_assignments: [...(initial.clinician_service_assignments || [])],
    consultation_services: [...(initial.consultation_services || [])],
    professional_categories: [...(initial.professional_categories || [])],
    clinician_availability_rules: [...(initial.clinician_availability_rules || [])],
    consultation_bookings: [...(initial.consultation_bookings || [])],
    consumer_profiles: [...(initial.consumer_profiles || [])],
    care_audit_log: [...(initial.care_audit_log || [])],
    sora_events: [...(initial.sora_events || [])],
  };

  let idSeq = 1;

  return {
    db,
    from(table) {
      const state = {
        table,
        filters: [],
        ins: [],
        orderCol: null,
        asc: true,
        insertData: null,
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
        insert(data) {
          state.insertData = data;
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

        if (state.updateData) {
          const ids = new Set(matched.map((r) => r.id));
          db[state.table] = list.map((r) =>
            ids.has(r.id) ? { ...r, ...state.updateData, updated_at: new Date().toISOString() } : r
          );
          const updatedRows = db[state.table].filter((r) => ids.has(r.id));
          return { data: updatedRows, error: null };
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

describe("Superadmin Care Network Clinic Linking", () => {
  it("adds Care Network -> Clinic Management to SUPERADMIN_NAV_GROUPS", () => {
    const group = SUPERADMIN_NAV_GROUPS.find((g) => g.id === "care-network");
    assert.ok(group);
    assert.equal(group.label, "CARE NETWORK");
    assert.deepEqual(group.items[0], {
      href: "/superadmin/care-network/clinics",
      label: "Clinic Management",
      icon: "Building2",
    });
  });

  it("enforces Superadmin authorization and same-origin checks in API routes", () => {
    const clinicsRoute = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/superadmin/care-network/clinics/route.js"),
      "utf8"
    );
    const patchRoute = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/superadmin/care-network/clinics/[id]/route.js"),
      "utf8"
    );

    assert.match(clinicsRoute, /authorizeSuperadminRequest\(request\)/);
    assert.match(clinicsRoute, /authorizeSuperadminRequest\(request,\s*\{\s*checkOrigin:\s*true\s*\}\)/);
    assert.match(patchRoute, /authorizeSuperadminRequest\(request,\s*\{\s*checkOrigin:\s*true\s*\}\)/);
    assert.match(clinicsRoute, /createCareNetworkClinicLink/);
    assert.match(patchRoute, /updateCareNetworkClinicProfile/);
  });

  it("lists existing clinics, links an unlinked clinic, prevents duplicates, and rejects nonexistent IDs", async () => {
    const mock = createInMemorySuperadminDb({
      clinic_registry: [
        {
          clinic_id: "clinic-1",
          name: "Hope Fertility Centre",
          owner_name: "Dr. Rao",
          owner_email: "rao@hope.com",
          status: "active",
          plan: "growth",
          verification_status: "verified",
          created_at: "2026-10-01T00:00:00Z",
        },
        {
          clinic_id: "clinic-2",
          name: "Bloom IVF",
          owner_name: "Dr. Nair",
          owner_email: "nair@bloom.com",
          status: "suspended",
          plan: "starter",
          verification_status: "pending",
          created_at: "2026-10-02T00:00:00Z",
        },
      ],
    });

    const initialList = await listSuperadminCareClinics({ supabaseAdmin: mock, filter: "not_linked" });
    assert.equal(initialList.ok, true);
    assert.equal(initialList.summary.total, 2);
    assert.equal(initialList.summary.notLinked, 2);
    assert.equal(initialList.clinics.length, 2);

    const missingRes = await createCareNetworkClinicLink({
      supabaseAdmin: mock,
      legacyClinicId: "does-not-exist",
      input: { city: "Bengaluru", addressLine: "100 Feet Road" },
    });
    assert.equal(missingRes.ok, false);
    assert.equal(missingRes.status, 404);

    const linkRes = await createCareNetworkClinicLink({
      supabaseAdmin: mock,
      legacyClinicId: "clinic-1",
      input: {
        name: "Hope Fertility Centre",
        city: "Bengaluru",
        state: "Karnataka",
        addressLine: "100 Feet Road, Indiranagar",
        timezone: "Asia/Kolkata",
        verificationStatus: "verified",
        isPublished: true,
      },
      actorId: "admin@sorafertility.com",
    });
    assert.equal(linkRes.ok, true);
    assert.equal(linkRes.status, 201);
    assert.equal(linkRes.careClinic.legacy_clinic_id, "clinic-1");
    assert.equal(mock.db.care_audit_log.length, 1);
    assert.equal(mock.db.care_audit_log[0].action, "care_clinic_linked");

    // Prevent duplicate linking
    const dupRes = await createCareNetworkClinicLink({
      supabaseAdmin: mock,
      legacyClinicId: "clinic-1",
      input: { city: "Bengaluru", addressLine: "Duplicate Road" },
    });
    assert.equal(dupRes.ok, false);
    assert.equal(dupRes.status, 409);
  });

  it("edits and deactivates a linked Care Network profile and resolves cleanly in Clinic Portal", async () => {
    const mock = createInMemorySuperadminDb({
      clinic_registry: [
        { clinic_id: "clinic-1", name: "Hope Fertility Centre", status: "active", verification_status: "verified" },
      ],
      care_clinics: [
        {
          id: "cc-1",
          slug: "hope-fertility",
          name: "Hope Fertility Centre",
          legacy_clinic_id: "clinic-1",
          city: "Bengaluru",
          state: "KA",
          country: "IN",
          address_line: "100 Feet Road",
          timezone: "Asia/Kolkata",
          verification_status: "verified",
          is_published: true,
        },
      ],
      clinician_profiles: [
        {
          id: "prof-1",
          slug: "dr-meera",
          display_name: "Dr. Meera",
          designation: "Fertility Specialist",
          primary_category_id: "cat-1",
          verification_status: "verified",
          is_published: true,
          supports_online: true,
          supports_in_person: true,
          scheduling_timezone: "Asia/Kolkata",
        },
      ],
      professional_categories: [{ id: "cat-1", name: "Fertility Specialists" }],
      clinician_clinic_associations: [
        { id: "assoc-1", clinician_id: "prof-1", care_clinic_id: "cc-1", role_label: "Lead", is_primary: true, is_active: true },
      ],
      consultation_services: [{ id: "svc-1", name: "Initial Fertility Consultation", duration_minutes: 30, status: "active" }],
      clinician_service_assignments: [
        { id: "assign-1", clinician_id: "prof-1", service_id: "svc-1", standard_fee_paise: 150000, member_fee_paise: 120000, supports_online: true, supports_in_person: true, is_active: true },
      ],
      consultation_bookings: [
        {
          id: "bk-1",
          booking_ref: "SORA-101",
          user_id: "u1",
          clinician_id: "prof-1",
          service_id: "svc-1",
          care_clinic_id: "cc-1",
          consultation_mode: "in_person",
          slot_start_at: "2026-12-20T06:00:00Z",
          slot_end_at: "2026-12-20T06:30:00Z",
          clinician_timezone: "Asia/Kolkata",
          consumer_timezone: "Asia/Kolkata",
          status: "confirmed",
          payment_status: "paid",
          payable_paise: 150000,
          currency: "INR",
        },
      ],
      consumer_profiles: [{ user_id: "u1", display_name: "Kavya" }],
    });

    // Clinic Portal resolves linked clinic, clinicians, and bookings
    const clinicClinicians = await listClinicClinicians({ supabaseAdmin: mock, clinicId: "clinic-1" });
    assert.equal(clinicClinicians.ok, true);
    assert.equal(clinicClinicians.careNotLinked, false);
    assert.equal(clinicClinicians.clinicians.length, 1);

    const clinicBookings = await listClinicCareBookings({
      supabaseAdmin: mock,
      clinicId: "clinic-1",
      filter: "upcoming",
      now: "2026-12-09T00:00:00Z",
    });
    assert.equal(clinicBookings.ok, true);
    assert.equal(clinicBookings.bookings.length, 1);
    assert.equal(clinicBookings.bookings[0].bookingRef, "SORA-101");

    // Edit profile
    const edited = await updateCareNetworkClinicProfile({
      supabaseAdmin: mock,
      careClinicId: "cc-1",
      input: { city: "Mysuru", addressLine: "200 Kalidasa Road" },
    });
    assert.equal(edited.ok, true);
    assert.equal(edited.careClinic.city, "Mysuru");

    // Deactivate listing (non-destructive)
    const deactivated = await updateCareNetworkClinicProfile({
      supabaseAdmin: mock,
      careClinicId: "cc-1",
      input: { isPublished: false },
    });
    assert.equal(deactivated.ok, true);
    assert.equal(deactivated.careClinic.is_published, false);
    assert.equal(mock.db.care_audit_log.some((l) => l.action === "care_clinic_deactivated"), true);

    const inactiveFilter = await listSuperadminCareClinics({ supabaseAdmin: mock, filter: "inactive" });
    assert.equal(inactiveFilter.clinics.length, 1);
  });

  it("associates verified clinicians, rejects unverified, assigns services, prevents duplicates, and deactivates safely", async () => {
    const mock = createInMemorySuperadminDb({
      clinic_registry: [
        { clinic_id: "clinic-deepika", name: "Dr Deepika Women Clinic", status: "active", verification_status: "verified" },
      ],
      care_clinics: [
        {
          id: "cc-deepika",
          slug: "dr-deepika-women-clinic",
          name: "Dr Deepika Women Clinic",
          legacy_clinic_id: "clinic-deepika",
          city: "Bengaluru",
          state: "KA",
          country: "IN",
          address_line: "Indiranagar",
          timezone: "Asia/Kolkata",
          verification_status: "verified",
          is_published: true,
        },
      ],
      clinician_profiles: [
        {
          id: "prof-verified",
          slug: "dr-deepika-rao",
          display_name: "Dr. Deepika Rao",
          designation: "Fertility Specialist",
          primary_category_id: "cat-1",
          verification_status: "verified",
          is_published: true,
          supports_online: true,
          supports_in_person: true,
          scheduling_timezone: "Asia/Kolkata",
        },
        {
          id: "prof-unverified",
          slug: "dr-pending",
          display_name: "Dr. Pending",
          designation: "Gynaecologist",
          primary_category_id: "cat-1",
          verification_status: "pending_verification",
          is_published: false,
          supports_online: true,
          supports_in_person: false,
          scheduling_timezone: "Asia/Kolkata",
        },
      ],
      professional_categories: [{ id: "cat-1", name: "Fertility Specialists" }],
      consultation_services: [
        {
          id: "svc-initial",
          slug: "initial-fertility",
          name: "Initial Fertility Consultation",
          duration_minutes: 30,
          buffer_minutes: 10,
          supports_online: true,
          supports_in_person: true,
          default_standard_fee_paise: 150000,
          default_member_fee_paise: 120000,
          currency: "INR",
          credit_eligible: true,
          status: "active",
        },
      ],
    });

    // Reject unverified clinician
    const unverifiedRes = await associateClinicianWithCareClinic({
      supabaseAdmin: mock,
      careClinicId: "cc-deepika",
      clinicianId: "prof-unverified",
    });
    assert.equal(unverifiedRes.ok, false);
    assert.equal(unverifiedRes.status, 400);

    // Associate verified clinician
    const assocRes = await associateClinicianWithCareClinic({
      supabaseAdmin: mock,
      careClinicId: "cc-deepika",
      clinicianId: "prof-verified",
      roleLabel: "Lead Consultant",
      actorId: "superadmin",
    });
    assert.equal(assocRes.ok, true);
    assert.equal(assocRes.status, 201);

    // Prevent duplicate association
    const dupAssocRes = await associateClinicianWithCareClinic({
      supabaseAdmin: mock,
      careClinicId: "cc-deepika",
      clinicianId: "prof-verified",
    });
    assert.equal(dupAssocRes.ok, false);
    assert.equal(dupAssocRes.status, 409);

    // Assign consultation service
    const svcRes = await assignConsultationServiceToClinician({
      supabaseAdmin: mock,
      careClinicId: "cc-deepika",
      clinicianId: "prof-verified",
      serviceId: "svc-initial",
      standardFeePaise: 150000,
      memberFeePaise: 120000,
      currency: "INR",
      supportsOnline: true,
      supportsInPerson: true,
      actorId: "superadmin",
    });
    assert.equal(svcRes.ok, true);
    assert.equal(svcRes.status, 201);

    // Prevent duplicate active service assignment
    const dupSvcRes = await assignConsultationServiceToClinician({
      supabaseAdmin: mock,
      careClinicId: "cc-deepika",
      clinicianId: "prof-verified",
      serviceId: "svc-initial",
      standardFeePaise: 150000,
      memberFeePaise: 120000,
      currency: "INR",
    });
    assert.equal(dupSvcRes.ok, false);
    assert.equal(dupSvcRes.status, 409);

    // Clinic Portal reflects associated clinician and assigned service
    const portalRes = await listClinicClinicians({ supabaseAdmin: mock, clinicId: "clinic-deepika" });
    assert.equal(portalRes.ok, true);
    assert.equal(portalRes.clinicians.length, 1);
    assert.equal(portalRes.clinicians[0].displayName, "Dr. Deepika Rao");
    assert.equal(portalRes.clinicians[0].services.length, 1);
    assert.equal(portalRes.clinicians[0].services[0].name, "Initial Fertility Consultation");

    // Deactivate service assignment & association safely (no deletion)
    const deactSvc = await updateClinicianServiceAssignment({
      supabaseAdmin: mock,
      assignmentId: svcRes.assignment.id,
      isActive: false,
      careClinicId: "cc-deepika",
    });
    assert.equal(deactSvc.ok, true);
    assert.equal(deactSvc.assignment.is_active, false);

    const deactAssoc = await updateClinicianClinicAssociation({
      supabaseAdmin: mock,
      associationId: assocRes.association.id,
      isActive: false,
    });
    assert.equal(deactAssoc.ok, true);
    assert.equal(deactAssoc.association.is_active, false);

    // Verify new API routes enforce Superadmin authorization
    const assocRouteSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/superadmin/care-network/clinics/[id]/associations/route.js"),
      "utf8"
    );
    const svcRouteSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/superadmin/care-network/clinics/[id]/services/route.js"),
      "utf8"
    );
    assert.match(assocRouteSrc, /authorizeSuperadminRequest\(request,\s*\{\s*checkOrigin:\s*true\s*\}\)/);
    assert.match(svcRouteSrc, /authorizeSuperadminRequest\(request,\s*\{\s*checkOrigin:\s*true\s*\}\)/);
  });
});
