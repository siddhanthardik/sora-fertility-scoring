import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  createSuperadminConsultationService,
  listSuperadminConsultationServices,
  updateSuperadminConsultationService,
} from "../src/lib/care/superadminServices.js";
import {
  assignConsultationServiceToClinician,
  listSuperadminCareClinics,
} from "../src/lib/care/superadminClinics.js";
import { SUPERADMIN_NAV_GROUPS } from "../src/lib/superadmin-nav.js";

function createInMemoryServiceDb(initial = {}) {
  const db = {
    professional_categories: [...(initial.professional_categories || [])],
    consultation_services: [...(initial.consultation_services || [])],
    clinician_service_assignments: [...(initial.clinician_service_assignments || [])],
    clinician_clinic_associations: [...(initial.clinician_clinic_associations || [])],
    clinician_profiles: [...(initial.clinician_profiles || [])],
    clinic_registry: [...(initial.clinic_registry || [])],
    care_clinics: [...(initial.care_clinics || [])],
    consultation_bookings: [...(initial.consultation_bookings || [])],
    clinician_availability_rules: [...(initial.clinician_availability_rules || [])],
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
        select() { return api; },
        eq(col, val) { state.filters.push((r) => r[col] === val); return api; },
        in(col, vals) { state.ins.push((r) => vals.includes(r[col])); return api; },
        order(col, opts = {}) {
          state.orderCol = col;
          state.asc = opts.ascending !== false;
          return api;
        },
        insert(data) { state.insertData = data; return api; },
        update(data) { state.updateData = data; return api; },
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

        if (state.updateData) {
          const ids = new Set(matched.map((r) => r.id));
          db[state.table] = list.map((r) =>
            ids.has(r.id) ? { ...r, ...state.updateData, updated_at: new Date().toISOString() } : r
          );
          return { data: db[state.table].filter((r) => ids.has(r.id)), error: null };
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

describe("Superadmin Care Network Consultation Service Catalogue", () => {
  it("adds CARE NETWORK -> Consultation Services to navigation and enforces Superadmin auth in API routes", () => {
    const group = SUPERADMIN_NAV_GROUPS.find((g) => g.id === "care-network");
    assert.ok(group);
    assert.equal(
      group.items.some(
        (i) => i.href === "/superadmin/care-network/services" && i.label === "Consultation Services"
      ),
      true
    );

    const listRoute = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/superadmin/care-network/services/route.js"),
      "utf8"
    );
    const patchRoute = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/superadmin/care-network/services/[id]/route.js"),
      "utf8"
    );

    assert.match(listRoute, /authorizeSuperadminRequest\(request\)/);
    assert.match(listRoute, /authorizeSuperadminRequest\(request,\s*\{\s*checkOrigin:\s*true\s*\}\)/);
    assert.match(patchRoute, /authorizeSuperadminRequest\(request,\s*\{\s*checkOrigin:\s*true\s*\}\)/);
  });

  it("creates, validates, prevents duplicates, activates/deactivates services, and integrates with assignment & booking preservation", async () => {
    const mock = createInMemoryServiceDb({
      professional_categories: [
        { id: "cat-1", slug: "fertility-specialists", name: "Fertility Specialists", is_medical: true, is_active: true, display_order: 1 },
      ],
      clinic_registry: [
        { clinic_id: "clinic-1", name: "Dr Deepika Women Clinic", status: "active" },
      ],
      care_clinics: [
        { id: "cc-1", slug: "dr-deepika", name: "Dr Deepika Women Clinic", legacy_clinic_id: "clinic-1", city: "Bengaluru", verification_status: "verified", is_published: true },
      ],
      clinician_profiles: [
        { id: "prof-1", display_name: "Dr. Deepika", designation: "OBG", primary_category_id: "cat-1", verification_status: "verified", is_published: true },
      ],
      clinician_clinic_associations: [
        { id: "assoc-1", clinician_id: "prof-1", care_clinic_id: "cc-1", is_active: true },
      ],
    });

    // Required-field validation
    const invalidRes = await createSuperadminConsultationService({
      supabaseAdmin: mock,
      input: { name: "A", durationMinutes: 5, supportsOnline: false, supportsInPerson: false },
    });
    assert.equal(invalidRes.ok, false);
    assert.equal(invalidRes.status, 400);

    // Create draft service
    const createdRes = await createSuperadminConsultationService({
      supabaseAdmin: mock,
      input: {
        name: "Initial Fertility Consultation",
        categoryId: "cat-1",
        description: "Comprehensive reproductive health consultation.",
        durationMinutes: 30,
        supportsOnline: true,
        supportsInPerson: true,
        status: "draft",
      },
      actorId: "superadmin",
    });
    assert.equal(createdRes.ok, true);
    assert.equal(createdRes.status, 201);
    assert.equal(createdRes.service.status, "draft");
    assert.equal(createdRes.service.is_medical_consultation, true);

    // Duplicate check
    const dupRes = await createSuperadminConsultationService({
      supabaseAdmin: mock,
      input: {
        name: "initial fertility consultation",
        categoryId: "cat-1",
        durationMinutes: 30,
        supportsOnline: true,
      },
    });
    assert.equal(dupRes.ok, false);
    assert.equal(dupRes.status, 409);

    // Activate service
    const activatedRes = await updateSuperadminConsultationService({
      supabaseAdmin: mock,
      serviceId: createdRes.service.id,
      input: { status: "active" },
    });
    assert.equal(activatedRes.ok, true);
    assert.equal(activatedRes.service.status, "active");

    // Existing Clinic Management refreshes serviceCatalog and allows assignment
    const clinicCatalog = await listSuperadminCareClinics({ supabaseAdmin: mock });
    assert.equal(clinicCatalog.serviceCatalog.length, 1);
    assert.equal(clinicCatalog.serviceCatalog[0].name, "Initial Fertility Consultation");

    const assignRes = await assignConsultationServiceToClinician({
      supabaseAdmin: mock,
      careClinicId: "cc-1",
      clinicianId: "prof-1",
      serviceId: createdRes.service.id,
      standardFeePaise: 150000,
      memberFeePaise: 120000,
      currency: "INR",
      supportsOnline: true,
      supportsInPerson: true,
    });
    assert.equal(assignRes.ok, true);

    // Record a historical booking referencing this service
    mock.db.consultation_bookings.push({
      id: "bk-hist-1",
      service_id: createdRes.service.id,
      clinician_id: "prof-1",
      care_clinic_id: "cc-1",
      status: "completed",
    });

    // Deactivate service (status -> archived) and verify historical booking is preserved
    const deactivatedRes = await updateSuperadminConsultationService({
      supabaseAdmin: mock,
      serviceId: createdRes.service.id,
      input: { status: "archived" },
    });
    assert.equal(deactivatedRes.ok, true);
    assert.equal(deactivatedRes.service.status, "archived");
    assert.equal(mock.db.consultation_bookings.length, 1);
    assert.equal(mock.db.consultation_services.length, 1);

    const inactiveFilter = await listSuperadminConsultationServices({
      supabaseAdmin: mock,
      filter: "inactive",
    });
    assert.equal(inactiveFilter.services.length, 1);
    assert.equal(mock.db.care_audit_log.some((l) => l.action === "consultation_service_deactivated"), true);
  });
});
