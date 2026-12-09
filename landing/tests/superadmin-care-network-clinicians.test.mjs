import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  createSuperadminClinicianProfile,
  getSuperadminVerificationDocUrl,
  listSuperadminClinicians,
  reviewClinicianVerification,
} from "../src/lib/care/superadminClinicians.js";
import {
  associateClinicianWithCareClinic,
  listSuperadminCareClinics,
} from "../src/lib/care/superadminClinics.js";
import { listPublishedClinicians } from "../src/lib/care/directory.js";
import { SUPERADMIN_NAV_GROUPS } from "../src/lib/superadmin-nav.js";

function createInMemoryClinicianDb(initial = {}) {
  const db = {
    professional_categories: [...(initial.professional_categories || [])],
    clinic_registry: [...(initial.clinic_registry || [])],
    care_clinics: [...(initial.care_clinics || [])],
    clinician_profiles: [...(initial.clinician_profiles || [])],
    clinician_verification_documents: [...(initial.clinician_verification_documents || [])],
    clinician_clinic_associations: [...(initial.clinician_clinic_associations || [])],
    clinician_service_assignments: [...(initial.clinician_service_assignments || [])],
    consultation_services: [...(initial.consultation_services || [])],
    consultation_bookings: [...(initial.consultation_bookings || [])],
    clinician_availability_rules: [...(initial.clinician_availability_rules || [])],
    clinician_accounts: [...(initial.clinician_accounts || [])],
    membership_consultation_benefit_rules: [...(initial.membership_consultation_benefit_rules || [])],
    care_audit_log: [...(initial.care_audit_log || [])],
    sora_events: [...(initial.sora_events || [])],
  };

  let idSeq = 1;

  return {
    db,
    storage: {
      from(bucket) {
        return {
          async createSignedUrl(objectPath, expiresIn) {
            return {
              data: { signedUrl: `https://signed.example/${bucket}/${objectPath}?exp=${expiresIn}` },
              error: null,
            };
          },
        };
      },
    },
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

describe("Superadmin Care Network Clinician Directory & Onboarding", () => {
  it("adds CARE NETWORK -> Clinicians to SUPERADMIN_NAV_GROUPS and enforces auth in API routes", () => {
    const group = SUPERADMIN_NAV_GROUPS.find((g) => g.id === "care-network");
    assert.ok(group);
    assert.equal(
      group.items.some((i) => i.href === "/superadmin/care-network/clinicians" && i.label === "Clinicians"),
      true
    );

    const cliniciansRoute = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/superadmin/care-network/clinicians/route.js"),
      "utf8"
    );
    const verifyRoute = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/superadmin/care-network/clinicians/[id]/verify/route.js"),
      "utf8"
    );
    const docRoute = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/superadmin/care-network/clinicians/documents/[docId]/route.js"),
      "utf8"
    );

    assert.match(cliniciansRoute, /authorizeSuperadminRequest\(request\)/);
    assert.match(cliniciansRoute, /authorizeSuperadminRequest\(request,\s*\{\s*checkOrigin:\s*true\s*\}\)/);
    assert.match(verifyRoute, /authorizeSuperadminRequest\(request,\s*\{\s*checkOrigin:\s*true\s*\}\)/);
    assert.match(docRoute, /authorizeSuperadminRequest\(request\)/);
  });

  it("creates clinician defaulting to pending_verification, rejects invalid/duplicate registrations, verifies/rejects, and supports multi-clinic association", async () => {
    const mock = createInMemoryClinicianDb({
      professional_categories: [
        { id: "cat-1", slug: "fertility-specialists", name: "Fertility Specialists", is_medical: true, is_active: true, display_order: 1 },
      ],
      clinic_registry: [
        { clinic_id: "clinic-1", name: "Dr Deepika Women Clinic", status: "active" },
        { clinic_id: "clinic-2", name: "Bloom Fertility", status: "active" },
      ],
      care_clinics: [
        { id: "cc-1", slug: "dr-deepika", name: "Dr Deepika Women Clinic", legacy_clinic_id: "clinic-1", city: "Bengaluru", verification_status: "verified", is_published: true },
        { id: "cc-2", slug: "bloom-fertility", name: "Bloom Fertility", legacy_clinic_id: "clinic-2", city: "Mumbai", verification_status: "verified", is_published: true },
      ],
    });

    // Reject missing required fields
    const missingRes = await createSuperadminClinicianProfile({
      supabaseAdmin: mock,
      input: { displayName: "Dr. A" },
    });
    assert.equal(missingRes.ok, false);
    assert.equal(missingRes.status, 400);

    // Create clinician (even if client tries to pass verificationStatus: 'verified', server forces pending_verification)
    const createdRes = await createSuperadminClinicianProfile({
      supabaseAdmin: mock,
      input: {
        displayName: "Dr. Deepika Rao",
        primaryCategoryId: "cat-1",
        qualifications: "MBBS, MD (OBG)",
        registrationCouncil: "Karnataka Medical Council",
        registrationNumber: "KMC-98421",
        registrationState: "Karnataka",
        supportsOnline: true,
        supportsInPerson: true,
        yearsExperience: 12,
        languages: ["English", "Kannada"],
        verificationStatus: "verified",
        isPublished: true,
      },
      actorId: "superadmin",
    });
    assert.equal(createdRes.ok, true);
    assert.equal(createdRes.status, 201);
    assert.equal(createdRes.clinician.verification_status, "pending_verification");
    assert.equal(createdRes.clinician.is_published, false);

    // Reject duplicate registration number (case-insensitive)
    const dupRes = await createSuperadminClinicianProfile({
      supabaseAdmin: mock,
      input: {
        displayName: "Dr. Duplicate",
        primaryCategoryId: "cat-1",
        qualifications: "MBBS",
        registrationCouncil: "Karnataka Medical Council",
        registrationNumber: "kmc-98421",
        registrationState: "Karnataka",
        supportsOnline: true,
      },
    });
    assert.equal(dupRes.ok, false);
    assert.equal(dupRes.status, 409);

    // Pending clinician cannot be associated with clinic
    const preVerifyAssoc = await associateClinicianWithCareClinic({
      supabaseAdmin: mock,
      careClinicId: "cc-1",
      clinicianId: createdRes.clinician.id,
    });
    assert.equal(preVerifyAssoc.ok, false);
    assert.equal(preVerifyAssoc.status, 400);

    // Superadmin rejects clinician with reason
    const rejectMissingReason = await reviewClinicianVerification({
      supabaseAdmin: mock,
      clinicianId: createdRes.clinician.id,
      decision: "reject",
      notes: "",
    });
    assert.equal(rejectMissingReason.ok, false);
    assert.equal(rejectMissingReason.status, 400);

    const rejectedRes = await reviewClinicianVerification({
      supabaseAdmin: mock,
      clinicianId: createdRes.clinician.id,
      decision: "reject",
      notes: "Registration certificate scan unreadable",
    });
    assert.equal(rejectedRes.ok, true);
    assert.equal(rejectedRes.clinician.verification_status, "suspended");
    assert.equal(rejectedRes.clinician.is_published, false);

    // Rejected clinician cannot be associated
    const rejectedAssoc = await associateClinicianWithCareClinic({
      supabaseAdmin: mock,
      careClinicId: "cc-1",
      clinicianId: createdRes.clinician.id,
    });
    assert.equal(rejectedAssoc.ok, false);
    assert.equal(rejectedAssoc.status, 400);

    // Superadmin approves verification after credential review
    const approvedRes = await reviewClinicianVerification({
      supabaseAdmin: mock,
      clinicianId: createdRes.clinician.id,
      decision: "approve",
      notes: "Verified against KMC registry",
    });
    assert.equal(approvedRes.ok, true);
    assert.equal(approvedRes.clinician.verification_status, "verified");
    assert.equal(approvedRes.clinician.is_published, true);

    // Verified clinician can be associated with multiple clinics (one central profile)
    const assoc1 = await associateClinicianWithCareClinic({
      supabaseAdmin: mock,
      careClinicId: "cc-1",
      clinicianId: createdRes.clinician.id,
      roleLabel: "Lead Consultant",
    });
    const assoc2 = await associateClinicianWithCareClinic({
      supabaseAdmin: mock,
      careClinicId: "cc-2",
      clinicianId: createdRes.clinician.id,
      roleLabel: "Visiting Consultant",
    });
    assert.equal(assoc1.ok, true);
    assert.equal(assoc2.ok, true);

    // Existing Clinic Management catalog refreshes and shows the verified clinician
    const clinicsCatalog = await listSuperadminCareClinics({ supabaseAdmin: mock });
    assert.equal(clinicsCatalog.clinicianCatalog.length, 1);
    assert.equal(clinicsCatalog.clinicianCatalog[0].displayName, "Dr. Deepika Rao");

    const dirList = await listSuperadminClinicians({ supabaseAdmin: mock, filter: "verified" });
    assert.equal(dirList.clinicians.length, 1);
    assert.equal(dirList.clinicians[0].associatedClinicCount, 2);

    // Unverified clinicians excluded from patient discovery
    const discovery = await listPublishedClinicians({ supabaseAdmin: mock });
    assert.equal(discovery.clinicians.length, 0); // no active service assigned yet
  });

  it("keeps private verification documents behind short-lived Superadmin signed URLs and never public URLs", async () => {
    const mock = createInMemoryClinicianDb({
      clinician_verification_documents: [
        {
          id: "doc-uploaded",
          clinician_id: "clin-1",
          storage_bucket: "clinician-verification-docs",
          storage_object_path: "clin-1/kmc-certificate.pdf",
          document_type: "medical_registration",
          review_status: "pending",
        },
        {
          id: "doc-meta-only",
          clinician_id: "clin-1",
          storage_bucket: "clinician-verification-docs",
          storage_object_path: "pending-onboarding/clin-1/medical-registration",
          document_type: "medical_registration",
          review_status: "pending",
        },
      ],
    });

    const signedRes = await getSuperadminVerificationDocUrl({
      supabaseAdmin: mock,
      documentId: "doc-uploaded",
    });
    assert.equal(signedRes.ok, true);
    assert.equal(signedRes.expiresInSeconds, 60);
    assert.match(signedRes.signedUrl, /^https:\/\/signed\.example\/clinician-verification-docs\/clin-1\/kmc-certificate\.pdf\?exp=60$/);

    const metaRes = await getSuperadminVerificationDocUrl({
      supabaseAdmin: mock,
      documentId: "doc-meta-only",
    });
    assert.equal(metaRes.ok, false);
    assert.equal(metaRes.status, 404);
  });
});
