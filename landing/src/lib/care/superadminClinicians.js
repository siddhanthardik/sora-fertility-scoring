import { isSchemaUnavailableError } from "./directory.js";

/**
 * Superadmin Care Network Clinician Directory, Onboarding & Verification helpers:
 * - Central clinician identity in `clinician_profiles` (never duplicated per clinic).
 * - Medical registration metadata stored in `clinician_verification_documents` (strictly private).
 * - Newly created clinicians ALWAYS start as `pending_verification` with `is_published = false`.
 * - Only verified clinicians can be published or associated with clinics.
 * - Never exposes private verification documents publicly or uses `getPublicUrl`.
 */

function normalizeSlug(name) {
  const base = String(name || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(base) ? base : "clinician";
}

function normalizeRegNumber(value) {
  return String(value || "").trim().toUpperCase();
}

async function recordClinicianAudit(supabaseAdmin, { entityType = "clinician_profile", entityId, action, actorId, details }) {
  try {
    if (entityId) {
      await supabaseAdmin.from("care_audit_log").insert({
        entity_type: entityType,
        entity_id: entityId,
        action,
        actor_type: "superadmin",
        actor_id: actorId || "superadmin",
        details: details || {},
      });
    }
  } catch (err) {
    console.warn("care_audit_log insert skipped:", err?.message || err);
  }

  try {
    await supabaseAdmin.from("sora_events").insert({
      event_name: "admin_audit",
      metadata: {
        action,
        adminIdentity: actorId || "superadmin",
        targetType: entityType,
        targetId: entityId || "unknown",
        summary: details || {},
      },
    });
  } catch (err) {
    console.warn("sora_events admin_audit insert skipped:", err?.message || err);
  }
}

export async function listSuperadminClinicians({
  supabaseAdmin,
  filter = "all",
  query = "",
}) {
  if (!supabaseAdmin) {
    return { ok: false, status: 503, message: "Database client is not configured.", clinicians: [] };
  }

  const [profRes, catRes, docsRes, assocRes, clinicsRes, accRes] = await Promise.all([
    supabaseAdmin
      .from("clinician_profiles")
      .select(
        "id, slug, display_name, designation, qualifications, registration_council, years_experience, primary_category_id, languages, bio, state, supports_online, supports_in_person, scheduling_timezone, verification_status, is_published, created_at, updated_at"
      )
      .order("created_at", { ascending: false }),
    supabaseAdmin
      .from("professional_categories")
      .select("id, slug, name, is_medical, is_active, display_order")
      .eq("is_active", true)
      .order("display_order", { ascending: true }),
    supabaseAdmin
      .from("clinician_verification_documents")
      .select(
        "id, clinician_id, storage_bucket, storage_object_path, document_type, registration_number, issuing_authority, valid_until, review_status, review_notes, reviewed_by, reviewed_at, created_at"
      )
      .order("created_at", { ascending: false }),
    supabaseAdmin
      .from("clinician_clinic_associations")
      .select("id, clinician_id, care_clinic_id, role_label, is_primary, is_active"),
    supabaseAdmin
      .from("care_clinics")
      .select("id, name, city, verification_status, is_published"),
    supabaseAdmin
      .from("clinician_accounts")
      .select("clinician_id, account_status, last_login_at"),
  ]);

  const firstErr = profRes.error || catRes.error || docsRes.error || assocRes.error || clinicsRes.error;
  if (firstErr) {
    if (isSchemaUnavailableError(firstErr)) {
      return {
        ok: false,
        status: 503,
        unavailable: true,
        message: "Phase 10 Care Network tables are not yet migrated.",
        clinicians: [],
        categories: [],
        careClinics: [],
      };
    }
    return { ok: false, status: 500, message: "Unable to load clinician directory.", clinicians: [] };
  }

  const categories = catRes.data || [];
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const clinicMap = new Map((clinicsRes.data || []).map((c) => [c.id, c]));
  const accountMap = new Map((accRes.error ? [] : accRes.data || []).map((a) => [a.clinician_id, a]));

  const items = (profRes.data || []).map((p) => {
    const category = catMap.get(p.primary_category_id) || null;
    const docs = (docsRes.data || [])
      .filter((d) => d.clinician_id === p.id)
      .map((d) => ({
        id: d.id,
        documentType: d.document_type,
        registrationNumber: d.registration_number || "",
        issuingAuthority: d.issuing_authority || "",
        validUntil: d.valid_until || null,
        reviewStatus: d.review_status,
        reviewNotes: d.review_notes || "",
        reviewedBy: d.reviewed_by || "",
        reviewedAt: d.reviewed_at || null,
        hasUploadedFile: Boolean(
          d.storage_object_path && !String(d.storage_object_path).startsWith("pending-onboarding/")
        ),
        createdAt: d.created_at,
      }));

    const medDoc = docs.find((d) => d.documentType === "medical_registration") || null;
    const registrationNumber = medDoc?.registrationNumber || "";
    const isRejected =
      p.verification_status === "suspended" || docs.some((d) => d.reviewStatus === "rejected");

    const associatedClinics = (assocRes.data || [])
      .filter((a) => a.clinician_id === p.id)
      .map((a) => {
        const cc = clinicMap.get(a.care_clinic_id);
        if (!cc) return null;
        return {
          associationId: a.id,
          careClinicId: cc.id,
          name: cc.name,
          city: cc.city,
          roleLabel: a.role_label || "Consultant",
          isActive: Boolean(a.is_active),
          isPublished: Boolean(cc.is_published),
        };
      })
      .filter(Boolean);

    const account = accountMap.get(p.id) || null;

    return {
      id: p.id,
      slug: p.slug,
      displayName: p.display_name,
      designation: p.designation,
      qualifications: p.qualifications || "",
      registrationCouncil: p.registration_council || medDoc?.issuingAuthority || "",
      registrationNumber,
      registrationState: p.state || "",
      yearsExperience: p.years_experience ?? 0,
      primaryCategoryId: p.primary_category_id,
      specialization: category?.name || p.designation,
      languages: Array.isArray(p.languages) ? p.languages : ["English"],
      bio: p.bio || "",
      supportsOnline: Boolean(p.supports_online),
      supportsInPerson: Boolean(p.supports_in_person),
      schedulingTimezone: p.scheduling_timezone || "Asia/Kolkata",
      verificationStatus: p.verification_status,
      isPublished: Boolean(p.is_published),
      isRejected,
      verificationDocuments: docs,
      associatedClinics,
      associatedClinicCount: associatedClinics.filter((c) => c.isActive).length,
      accountStatus: account?.account_status || "not_provisioned",
      createdAt: p.created_at,
      updatedAt: p.updated_at,
    };
  });

  const summary = {
    total: items.length,
    pendingVerification: items.filter((i) => i.verificationStatus === "pending_verification").length,
    verified: items.filter((i) => i.verificationStatus === "verified").length,
    rejected: items.filter((i) => i.isRejected).length,
    inactive: items.filter(
      (i) => !i.isPublished || i.verificationStatus === "archived" || i.verificationStatus === "suspended"
    ).length,
  };

  const normalizedFilter = String(filter || "all").toLowerCase();
  const q = String(query || "").trim().toLowerCase();

  const filtered = items.filter((item) => {
    if (normalizedFilter === "pending_verification" && item.verificationStatus !== "pending_verification") {
      return false;
    }
    if (normalizedFilter === "verified" && item.verificationStatus !== "verified") {
      return false;
    }
    if (normalizedFilter === "rejected" && !item.isRejected) {
      return false;
    }
    if (
      normalizedFilter === "inactive" &&
      item.isPublished &&
      item.verificationStatus !== "archived" &&
      item.verificationStatus !== "suspended"
    ) {
      return false;
    }

    if (!q) return true;
    const haystack = [
      item.displayName,
      item.registrationNumber,
      item.specialization,
      item.designation,
      item.qualifications,
      item.registrationCouncil,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });

  return {
    ok: true,
    status: 200,
    unavailable: false,
    summary,
    clinicians: filtered,
    categories,
    careClinics: clinicsRes.data || [],
  };
}

export async function createSuperadminClinicianProfile({
  supabaseAdmin,
  input = {},
  actorId = "superadmin",
}) {
  if (!supabaseAdmin) {
    return { ok: false, status: 503, message: "Database client is not configured." };
  }

  const displayName = String(input.displayName ?? input.display_name ?? "").trim();
  const primaryCategoryId = String(input.primaryCategoryId ?? input.primary_category_id ?? "").trim();
  const qualifications = String(input.qualifications || "").trim();
  const registrationCouncil = String(input.registrationCouncil ?? input.registration_council ?? "").trim();
  const registrationNumber = String(input.registrationNumber ?? input.registration_number ?? "").trim();
  const registrationState = String(input.registrationState ?? input.registration_state ?? input.state ?? "").trim();
  const supportsOnline = Boolean(input.supportsOnline ?? input.supports_online);
  const supportsInPerson = Boolean(input.supportsInPerson ?? input.supports_in_person);

  if (displayName.length < 2) {
    return { ok: false, status: 400, message: "Full name must be at least 2 characters." };
  }
  if (!primaryCategoryId) {
    return { ok: false, status: 400, message: "Professional category / specialization is required." };
  }
  if (!qualifications) {
    return { ok: false, status: 400, message: "Qualifications are required." };
  }
  if (!registrationCouncil) {
    return { ok: false, status: 400, message: "Registration council is required." };
  }
  if (!registrationNumber) {
    return { ok: false, status: 400, message: "Medical registration number is required." };
  }
  if (!registrationState) {
    return { ok: false, status: 400, message: "Registration state is required." };
  }
  if (!supportsOnline && !supportsInPerson) {
    return { ok: false, status: 400, message: "Select at least one consultation mode (Online or In-Person)." };
  }

  const yearsRaw = input.yearsExperience ?? input.years_experience;
  const yearsExperience =
    yearsRaw === "" || yearsRaw === undefined || yearsRaw === null ? 0 : Number(yearsRaw);
  if (!Number.isInteger(yearsExperience) || yearsExperience < 0 || yearsExperience > 70) {
    return { ok: false, status: 400, message: "Years of experience must be an integer between 0 and 70." };
  }

  const bio = String(input.bio || "").trim();
  const languagesRaw = Array.isArray(input.languages)
    ? input.languages
    : String(input.languages || "English")
        .split(",")
        .map((l) => l.trim())
        .filter(Boolean);
  const languages = languagesRaw.length > 0 ? languagesRaw : ["English"];

  // Validate category exists
  const { data: category, error: catErr } = await supabaseAdmin
    .from("professional_categories")
    .select("id, name, is_active")
    .eq("id", primaryCategoryId)
    .maybeSingle();

  if (catErr) {
    if (isSchemaUnavailableError(catErr)) {
      return { ok: false, status: 503, unavailable: true, message: "Phase 10 Care Network tables are not yet migrated." };
    }
    return { ok: false, status: 500, message: "Unable to verify professional category." };
  }
  if (!category || !category.is_active) {
    return { ok: false, status: 400, message: "Selected professional category is invalid or inactive." };
  }

  // Prevent duplicate medical registration numbers (excluding rejected records)
  const normalizedReg = normalizeRegNumber(registrationNumber);
  const { data: existingDocs, error: regCheckErr } = await supabaseAdmin
    .from("clinician_verification_documents")
    .select("id, clinician_id, registration_number, review_status")
    .eq("document_type", "medical_registration");

  if (regCheckErr) {
    return { ok: false, status: 500, message: "Unable to check duplicate medical registration." };
  }

  const dupDoc = (existingDocs || []).find(
    (d) => d.review_status !== "rejected" && normalizeRegNumber(d.registration_number) === normalizedReg
  );
  if (dupDoc) {
    return {
      ok: false,
      status: 409,
      message: "A clinician with this medical registration number already exists.",
    };
  }

  let slug = normalizeSlug(displayName);
  const { data: existingSlug } = await supabaseAdmin
    .from("clinician_profiles")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();
  if (existingSlug) {
    slug = `${slug}-${Date.now().toString(36).slice(-5)}`;
  }

  const designation = String(input.designation || category.name || "Specialist").trim();

  // NEVER auto-verify: always pending_verification & is_published: false
  const { data: created, error: insertErr } = await supabaseAdmin
    .from("clinician_profiles")
    .insert({
      slug,
      display_name: displayName,
      designation,
      qualifications,
      registration_council: registrationCouncil,
      years_experience: yearsExperience,
      primary_category_id: primaryCategoryId,
      languages,
      bio,
      state: registrationState,
      supports_online: supportsOnline,
      supports_in_person: supportsInPerson,
      default_duration_minutes: 30,
      standard_fee_paise: 0,
      member_fee_paise: 0,
      currency: "INR",
      scheduling_timezone: "Asia/Kolkata",
      verification_status: "pending_verification",
      is_published: false,
    })
    .select("*")
    .single();

  if (insertErr) {
    if (insertErr.code === "23505") {
      return { ok: false, status: 409, message: "A clinician profile with this slug already exists." };
    }
    return { ok: false, status: 500, message: insertErr.message || "Unable to create clinician profile." };
  }

  const { data: docRow, error: docErr } = await supabaseAdmin
    .from("clinician_verification_documents")
    .insert({
      clinician_id: created.id,
      storage_bucket: "clinician-verification-docs",
      storage_object_path: `pending-onboarding/${created.id}/medical-registration`,
      document_type: "medical_registration",
      registration_number: registrationNumber,
      issuing_authority: registrationCouncil,
      review_status: "pending",
    })
    .select("*")
    .single();

  if (docErr) {
    return { ok: false, status: 500, message: docErr.message || "Unable to save registration record." };
  }

  await recordClinicianAudit(supabaseAdmin, {
    entityType: "clinician_profile",
    entityId: created.id,
    action: "clinician_profile_created",
    actorId,
    details: {
      display_name: created.display_name,
      registration_council: registrationCouncil,
      registration_number: registrationNumber,
      verification_status: "pending_verification",
    },
  });

  return { ok: true, status: 201, clinician: created, verificationDocument: docRow };
}

export async function reviewClinicianVerification({
  supabaseAdmin,
  clinicianId,
  decision,
  notes = "",
  isPublished,
  actorId = "superadmin",
}) {
  if (!supabaseAdmin) {
    return { ok: false, status: 503, message: "Database client is not configured." };
  }
  const cleanId = String(clinicianId || "").trim();
  const cleanDecision = String(decision || "").trim().toLowerCase();
  const cleanNotes = String(notes || "").trim();

  if (!cleanId) {
    return { ok: false, status: 400, message: "Clinician ID is required." };
  }
  if (cleanDecision !== "approve" && cleanDecision !== "reject") {
    return { ok: false, status: 400, message: "Decision must be 'approve' or 'reject'." };
  }
  if (cleanDecision === "reject" && !cleanNotes) {
    return { ok: false, status: 400, message: "A rejection reason is required." };
  }

  const [{ data: clinician, error: profErr }, { data: docs, error: docsErr }] = await Promise.all([
    supabaseAdmin.from("clinician_profiles").select("*").eq("id", cleanId).maybeSingle(),
    supabaseAdmin
      .from("clinician_verification_documents")
      .select("*")
      .eq("clinician_id", cleanId),
  ]);

  if (profErr || docsErr) {
    const err = profErr || docsErr;
    if (isSchemaUnavailableError(err)) {
      return { ok: false, status: 503, unavailable: true, message: "Phase 10 Care Network tables are not yet migrated." };
    }
    return { ok: false, status: 500, message: "Unable to load clinician verification details." };
  }
  if (!clinician) {
    return { ok: false, status: 404, message: "Clinician profile not found." };
  }

  const medDocs = (docs || []).filter((d) => d.document_type === "medical_registration");
  if (cleanDecision === "approve" && !medDocs.some((d) => String(d.registration_number || "").trim())) {
    return {
      ok: false,
      status: 400,
      message: "Medical registration number is required before approving clinician verification.",
    };
  }

  const nowIso = new Date().toISOString();
  const nextDocStatus = cleanDecision === "approve" ? "approved" : "rejected";
  const nextProfileStatus = cleanDecision === "approve" ? "verified" : "suspended";
  const nextPublished = cleanDecision === "approve" ? (typeof isPublished === "boolean" ? isPublished : true) : false;

  if ((docs || []).length > 0) {
    await supabaseAdmin
      .from("clinician_verification_documents")
      .update({
        review_status: nextDocStatus,
        review_notes: cleanNotes || (cleanDecision === "approve" ? "Verified by Superadmin" : ""),
        reviewed_by: actorId,
        reviewed_at: nowIso,
      })
      .eq("clinician_id", cleanId);
  }

  const { data: updated, error: updateErr } = await supabaseAdmin
    .from("clinician_profiles")
    .update({
      verification_status: nextProfileStatus,
      is_published: nextPublished,
    })
    .eq("id", cleanId)
    .select("*")
    .single();

  if (updateErr) {
    return { ok: false, status: 500, message: updateErr.message || "Unable to update verification status." };
  }

  await recordClinicianAudit(supabaseAdmin, {
    entityType: "clinician_profile",
    entityId: cleanId,
    action:
      cleanDecision === "approve" ? "clinician_verification_approved" : "clinician_verification_rejected",
    actorId,
    details: {
      verification_status: nextProfileStatus,
      is_published: nextPublished,
      reason: cleanNotes || null,
    },
  });

  return { ok: true, status: 200, clinician: updated };
}

export async function getSuperadminVerificationDocUrl({
  supabaseAdmin,
  documentId,
}) {
  if (!supabaseAdmin) {
    return { ok: false, status: 503, message: "Database client is not configured." };
  }
  const cleanDocId = String(documentId || "").trim();
  if (!cleanDocId) {
    return { ok: false, status: 400, message: "Document ID is required." };
  }

  const { data: doc, error } = await supabaseAdmin
    .from("clinician_verification_documents")
    .select("id, storage_bucket, storage_object_path")
    .eq("id", cleanDocId)
    .maybeSingle();

  if (error) {
    return { ok: false, status: 500, message: "Unable to load verification document." };
  }
  if (!doc) {
    return { ok: false, status: 404, message: "Verification document not found." };
  }
  if (!doc.storage_object_path || String(doc.storage_object_path).startsWith("pending-onboarding/")) {
    return { ok: false, status: 404, message: "No uploaded credential file is attached to this record yet." };
  }

  const { data: signed, error: signErr } = await supabaseAdmin.storage
    .from(doc.storage_bucket || "clinician-verification-docs")
    .createSignedUrl(doc.storage_object_path, 60);

  if (signErr || !signed?.signedUrl) {
    return { ok: false, status: 500, message: "Unable to generate signed verification document URL." };
  }

  return { ok: true, status: 200, signedUrl: signed.signedUrl, expiresInSeconds: 60 };
}
