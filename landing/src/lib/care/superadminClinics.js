import { isSchemaUnavailableError } from "./directory.js";
import { assertValidIanaTimezone } from "./foundation.js";

/**
 * Superadmin Care Network Clinic Linking helpers:
 * - Connects existing `clinic_registry` accounts to Phase 10 `care_clinics` via `legacy_clinic_id`.
 * - Enforces uniqueness on `legacy_clinic_id`, validates `clinic_registry` existence,
 *   enforces `is_published => verification_status === 'verified'`, and records audit logs.
 * - Never creates duplicate `clinic_registry` rows or exposes service-role keys.
 */

const VALID_VERIFICATION_STATUSES = new Set([
  "draft",
  "pending_verification",
  "verified",
  "suspended",
  "archived",
]);

function normalizeSlug(raw, fallbackId) {
  const base = String(raw || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (base && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(base)) {
    return base;
  }
  const suffix = String(fallbackId || "clinic")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `clinic-${suffix || "sora"}`;
}

async function recordSuperadminCareAudit(supabaseAdmin, { entityId, action, actorId, details }) {
  try {
    if (entityId) {
      await supabaseAdmin.from("care_audit_log").insert({
        entity_type: "care_clinic",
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
        targetType: "care_clinic",
        targetId: entityId || details?.legacy_clinic_id || "unknown",
        summary: details || {},
      },
    });
  } catch (err) {
    console.warn("sora_events admin_audit insert skipped:", err?.message || err);
  }
}

function validateCareClinicPayload(input = {}, { isCreate = false } = {}) {
  const name = String(input.name || "").trim();
  const city = String(input.city || "").trim();
  const addressLine = String(input.address_line ?? input.addressLine ?? "").trim();
  const state = String(input.state || "").trim();
  const country = String(input.country || "IN").trim().toUpperCase();
  const postalCode = input.postal_code ?? input.postalCode ?? null;
  const mapUrlRaw = String(input.map_url ?? input.mapUrl ?? "").trim();
  const checkinInstructions = String(input.checkin_instructions ?? input.checkinInstructions ?? "").trim();
  const timezone = String(input.timezone || "Asia/Kolkata").trim();
  const verificationStatus = String(
    input.verification_status ?? input.verificationStatus ?? (isCreate ? "verified" : "pending_verification")
  ).trim();
  const isPublished = Boolean(input.is_published ?? input.isPublished ?? false);

  if (name.length < 2) {
    return { ok: false, message: "Care clinic name must be at least 2 characters." };
  }
  if (city.length < 2) {
    return { ok: false, message: "City must be at least 2 characters." };
  }
  if (addressLine.length < 3) {
    return { ok: false, message: "Address must be at least 3 characters." };
  }
  if (!/^[A-Z]{2}$/.test(country)) {
    return { ok: false, message: "Country must be a 2-letter ISO code (e.g., IN)." };
  }
  if (mapUrlRaw && !/^https:\/\//i.test(mapUrlRaw)) {
    return { ok: false, message: "Map URL must begin with https://." };
  }
  try {
    assertValidIanaTimezone(timezone, "timezone");
  } catch (err) {
    return { ok: false, message: err.message || "Invalid IANA timezone." };
  }
  if (!VALID_VERIFICATION_STATUSES.has(verificationStatus)) {
    return { ok: false, message: "Invalid verification status." };
  }
  if (isPublished && verificationStatus !== "verified") {
    return {
      ok: false,
      message: "A Care Network clinic must have verification_status = 'verified' before it can be published.",
    };
  }

  return {
    ok: true,
    values: {
      name,
      city,
      state,
      country,
      postal_code: postalCode ? String(postalCode).trim() : null,
      address_line: addressLine,
      map_url: mapUrlRaw || null,
      checkin_instructions: checkinInstructions,
      timezone,
      verification_status: verificationStatus,
      is_published: isPublished,
    },
  };
}

export async function listSuperadminCareClinics({
  supabaseAdmin,
  filter = "all",
  query = "",
}) {
  if (!supabaseAdmin) {
    return { ok: false, status: 503, message: "Database client is not configured.", clinics: [] };
  }

  const { data: registryRows, error: regErr } = await supabaseAdmin
    .from("clinic_registry")
    .select("clinic_id, name, owner_name, owner_email, notification_email, status, plan, verification_status, created_at")
    .order("created_at", { ascending: false });

  if (regErr) {
    return { ok: false, status: 500, message: "Unable to load clinic_registry accounts.", clinics: [] };
  }

  const [careRes, assocRes, profRes, catRes, assignRes, svcRes, bookingsRes, rulesRes] = await Promise.all([
    supabaseAdmin
      .from("care_clinics")
      .select(
        "id, slug, name, legacy_clinic_id, city, state, country, postal_code, address_line, map_url, checkin_instructions, timezone, verification_status, is_published, created_at, updated_at"
      ),
    supabaseAdmin
      .from("clinician_clinic_associations")
      .select("id, clinician_id, care_clinic_id, role_label, is_primary, is_active"),
    supabaseAdmin
      .from("clinician_profiles")
      .select(
        "id, slug, display_name, designation, qualifications, primary_category_id, supports_online, supports_in_person, scheduling_timezone, verification_status, is_published"
      )
      .order("display_name", { ascending: true }),
    supabaseAdmin.from("professional_categories").select("id, name"),
    supabaseAdmin
      .from("clinician_service_assignments")
      .select(
        "id, clinician_id, service_id, standard_fee_paise, member_fee_paise, currency, duration_minutes, buffer_minutes, supports_online, supports_in_person, credit_eligible, is_active"
      ),
    supabaseAdmin
      .from("consultation_services")
      .select(
        "id, slug, name, category_id, duration_minutes, buffer_minutes, supports_online, supports_in_person, default_standard_fee_paise, default_member_fee_paise, currency, credit_eligible, status"
      )
      .eq("status", "active")
      .order("display_order", { ascending: true }),
    supabaseAdmin
      .from("consultation_bookings")
      .select("id, care_clinic_id, status"),
    supabaseAdmin
      .from("clinician_availability_rules")
      .select("id, clinician_id, care_clinic_id, is_active")
      .eq("is_active", true),
  ]);

  const careUnavailable = Boolean(careRes.error && isSchemaUnavailableError(careRes.error));
  if (careRes.error && !careUnavailable) {
    return { ok: false, status: 500, message: "Unable to load Care Network clinics.", clinics: [] };
  }

  const careList = careUnavailable ? [] : careRes.data || [];
  const assocList = careUnavailable || assocRes.error ? [] : assocRes.data || [];
  const profList = careUnavailable || profRes.error ? [] : profRes.data || [];
  const catList = careUnavailable || catRes.error ? [] : catRes.data || [];
  const assignList = careUnavailable || assignRes.error ? [] : assignRes.data || [];
  const svcList = careUnavailable || svcRes.error ? [] : svcRes.data || [];
  const bookingList = careUnavailable || bookingsRes.error ? [] : bookingsRes.data || [];
  const rulesList = careUnavailable || rulesRes.error ? [] : rulesRes.data || [];

  const careByLegacyId = new Map();
  for (const cc of careList) {
    if (cc.legacy_clinic_id && !careByLegacyId.has(cc.legacy_clinic_id)) {
      careByLegacyId.set(cc.legacy_clinic_id, cc);
    }
  }

  const profMap = new Map(profList.map((p) => [p.id, p]));
  const catMap = new Map(catList.map((c) => [c.id, c.name]));
  const svcMap = new Map(svcList.map((s) => [s.id, s]));

  const clinicianCatalog = profList.map((p) => ({
    id: p.id,
    slug: p.slug,
    displayName: p.display_name,
    designation: p.designation,
    qualifications: p.qualifications || "",
    specialization: catMap.get(p.primary_category_id) || p.designation,
    verificationStatus: p.verification_status,
    isPublished: Boolean(p.is_published),
    supportsOnline: Boolean(p.supports_online),
    supportsInPerson: Boolean(p.supports_in_person),
    schedulingTimezone: p.scheduling_timezone || "Asia/Kolkata",
  }));

  const serviceCatalog = svcList.map((s) => ({
    id: s.id,
    slug: s.slug,
    name: s.name,
    durationMinutes: s.duration_minutes,
    bufferMinutes: s.buffer_minutes || 0,
    supportsOnline: Boolean(s.supports_online),
    supportsInPerson: Boolean(s.supports_in_person),
    defaultStandardFeePaise: s.default_standard_fee_paise,
    defaultMemberFeePaise: s.default_member_fee_paise,
    currency: s.currency || "INR",
    creditEligible: Boolean(s.credit_eligible),
  }));

  const items = (registryRows || []).map((reg) => {
    const cc = careByLegacyId.get(reg.clinic_id) || null;
    const clinicAssocs = cc ? assocList.filter((a) => a.care_clinic_id === cc.id) : [];

    const clinicians = clinicAssocs
      .map((a) => {
        const p = profMap.get(a.clinician_id);
        if (!p) return null;
        const ruleCount = rulesList.filter(
          (r) => r.clinician_id === p.id && (!r.care_clinic_id || r.care_clinic_id === cc?.id)
        ).length;
        return {
          associationId: a.id,
          id: p.id,
          displayName: p.display_name,
          designation: p.designation,
          specialization: catMap.get(p.primary_category_id) || p.designation,
          verificationStatus: p.verification_status,
          isPublished: Boolean(p.is_published),
          roleLabel: a.role_label || "Consultant",
          isPrimary: Boolean(a.is_primary),
          isActive: Boolean(a.is_active),
          availabilityRuleCount: ruleCount,
        };
      })
      .filter(Boolean);

    const clinicianIds = new Set(clinicians.map((c) => c.id));
    const serviceMap = new Map();
    const serviceAssignments = [];
    for (const assign of assignList) {
      if (!clinicianIds.has(assign.clinician_id)) continue;
      const svc = svcMap.get(assign.service_id);
      const prof = profMap.get(assign.clinician_id);
      if (!svc) continue;
      serviceAssignments.push({
        assignmentId: assign.id,
        clinicianId: assign.clinician_id,
        clinicianName: prof?.display_name || "Clinician",
        serviceId: svc.id,
        serviceName: svc.name,
        standardFeePaise: assign.standard_fee_paise,
        memberFeePaise: assign.member_fee_paise,
        currency: assign.currency || "INR",
        durationMinutes: assign.duration_minutes,
        supportsOnline: Boolean(assign.supports_online),
        supportsInPerson: Boolean(assign.supports_in_person),
        creditEligible: Boolean(assign.credit_eligible),
        isActive: Boolean(assign.is_active),
      });
      if (assign.is_active && !serviceMap.has(svc.id)) {
        serviceMap.set(svc.id, {
          id: svc.id,
          name: svc.name,
          durationMinutes: svc.duration_minutes,
        });
      }
    }

    const bookingCount = cc ? bookingList.filter((b) => b.care_clinic_id === cc.id).length : 0;
    const isRegistryActive = reg.status === "active" || reg.status === "trial";
    const isInactive = !isRegistryActive || (cc ? !cc.is_published : false);

    return {
      clinicId: reg.clinic_id,
      name: reg.name,
      ownerName: reg.owner_name || "",
      ownerEmail: reg.owner_email || "",
      notificationEmail: reg.notification_email || "",
      status: reg.status || "active",
      plan: reg.plan || "starter",
      registryVerificationStatus: reg.verification_status || "verified",
      createdAt: reg.created_at,
      linked: Boolean(cc),
      careClinic: cc
        ? {
            id: cc.id,
            slug: cc.slug,
            name: cc.name,
            legacyClinicId: cc.legacy_clinic_id,
            city: cc.city,
            state: cc.state,
            country: cc.country,
            postalCode: cc.postal_code,
            addressLine: cc.address_line,
            mapUrl: cc.map_url,
            checkinInstructions: cc.checkin_instructions,
            timezone: cc.timezone,
            verificationStatus: cc.verification_status,
            isPublished: Boolean(cc.is_published),
            updatedAt: cc.updated_at,
          }
        : null,
      associatedClinicianCount: clinicians.filter((c) => c.isActive).length,
      associatedClinicians: clinicians,
      assignedServices: Array.from(serviceMap.values()),
      serviceAssignments,
      bookingCount,
      isInactive,
    };
  });

  const summary = {
    total: items.length,
    linked: items.filter((i) => i.linked).length,
    notLinked: items.filter((i) => !i.linked).length,
    inactive: items.filter((i) => i.isInactive).length,
  };

  const normalizedFilter = String(filter || "all").toLowerCase();
  const q = String(query || "").trim().toLowerCase();

  const filtered = items.filter((item) => {
    if (normalizedFilter === "linked" && !item.linked) return false;
    if ((normalizedFilter === "not_linked" || normalizedFilter === "not-linked") && item.linked) return false;
    if (normalizedFilter === "inactive" && !item.isInactive) return false;

    if (!q) return true;
    return (
      item.name?.toLowerCase().includes(q) ||
      item.clinicId?.toLowerCase().includes(q) ||
      item.ownerName?.toLowerCase().includes(q) ||
      item.careClinic?.city?.toLowerCase().includes(q)
    );
  });

  return {
    ok: true,
    status: 200,
    careUnavailable,
    summary,
    clinics: filtered,
    clinicianCatalog,
    serviceCatalog,
  };
}

export async function createCareNetworkClinicLink({
  supabaseAdmin,
  legacyClinicId,
  input = {},
  actorId = "superadmin",
}) {
  if (!supabaseAdmin) {
    return { ok: false, status: 503, message: "Database client is not configured." };
  }

  const cleanLegacyId = String(legacyClinicId || "").trim();
  if (!cleanLegacyId) {
    return { ok: false, status: 400, message: "Existing clinic_id is required." };
  }

  const { data: regClinic, error: regErr } = await supabaseAdmin
    .from("clinic_registry")
    .select("clinic_id, name, status")
    .eq("clinic_id", cleanLegacyId)
    .maybeSingle();

  if (regErr) {
    return { ok: false, status: 500, message: "Unable to verify clinic_registry record." };
  }
  if (!regClinic) {
    return { ok: false, status: 404, message: "Referenced clinic_registry account does not exist." };
  }

  const { data: existingLink, error: existingErr } = await supabaseAdmin
    .from("care_clinics")
    .select("id, slug, name, legacy_clinic_id")
    .eq("legacy_clinic_id", cleanLegacyId)
    .maybeSingle();

  if (existingErr) {
    if (isSchemaUnavailableError(existingErr)) {
      return { ok: false, status: 503, unavailable: true, message: "Phase 10 Care Network tables are not yet migrated." };
    }
    return { ok: false, status: 500, message: "Unable to check existing Care Network links." };
  }
  if (existingLink) {
    return {
      ok: false,
      status: 409,
      message: "This clinic is already linked to a Care Network profile.",
      existingCareClinic: existingLink,
    };
  }

  const validated = validateCareClinicPayload(
    {
      ...input,
      name: input.name || regClinic.name,
    },
    { isCreate: true }
  );
  if (!validated.ok) {
    return { ok: false, status: 400, message: validated.message };
  }

  let slug = normalizeSlug(input.slug || validated.values.name, cleanLegacyId);
  const { data: slugCollision } = await supabaseAdmin
    .from("care_clinics")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();
  if (slugCollision) {
    slug = normalizeSlug(`${slug}-${cleanLegacyId.slice(-4)}`, cleanLegacyId);
  }

  const { data: created, error: insertErr } = await supabaseAdmin
    .from("care_clinics")
    .insert({
      slug,
      legacy_clinic_id: cleanLegacyId,
      ...validated.values,
    })
    .select("*")
    .single();

  if (insertErr) {
    if (insertErr.code === "23505") {
      return { ok: false, status: 409, message: "A Care Network clinic with this link or slug already exists." };
    }
    return { ok: false, status: 500, message: insertErr.message || "Unable to create Care Network profile." };
  }

  await recordSuperadminCareAudit(supabaseAdmin, {
    entityId: created.id,
    action: "care_clinic_linked",
    actorId,
    details: {
      legacy_clinic_id: cleanLegacyId,
      name: created.name,
      city: created.city,
      verification_status: created.verification_status,
      is_published: created.is_published,
    },
  });

  return { ok: true, status: 201, careClinic: created };
}

export async function updateCareNetworkClinicProfile({
  supabaseAdmin,
  careClinicId,
  input = {},
  actorId = "superadmin",
}) {
  if (!supabaseAdmin) {
    return { ok: false, status: 503, message: "Database client is not configured." };
  }

  const cleanId = String(careClinicId || "").trim();
  if (!cleanId) {
    return { ok: false, status: 400, message: "Care Clinic ID is required." };
  }

  const { data: existing, error: fetchErr } = await supabaseAdmin
    .from("care_clinics")
    .select("*")
    .eq("id", cleanId)
    .maybeSingle();

  if (fetchErr) {
    if (isSchemaUnavailableError(fetchErr)) {
      return { ok: false, status: 503, unavailable: true, message: "Phase 10 Care Network tables are not yet migrated." };
    }
    return { ok: false, status: 500, message: "Unable to load Care Network profile." };
  }
  if (!existing) {
    return { ok: false, status: 404, message: "Care Network clinic profile not found." };
  }

  const merged = {
    name: input.name ?? existing.name,
    city: input.city ?? existing.city,
    state: input.state ?? existing.state,
    country: input.country ?? existing.country,
    postal_code: input.postal_code ?? input.postalCode ?? existing.postal_code,
    address_line: input.address_line ?? input.addressLine ?? existing.address_line,
    map_url: input.map_url ?? input.mapUrl ?? existing.map_url,
    checkin_instructions:
      input.checkin_instructions ?? input.checkinInstructions ?? existing.checkin_instructions,
    timezone: input.timezone ?? existing.timezone,
    verification_status:
      input.verification_status ?? input.verificationStatus ?? existing.verification_status,
    is_published:
      typeof (input.is_published ?? input.isPublished) === "boolean"
        ? input.is_published ?? input.isPublished
        : existing.is_published,
  };

  const validated = validateCareClinicPayload(merged, { isCreate: false });
  if (!validated.ok) {
    return { ok: false, status: 400, message: validated.message };
  }

  const { data: updated, error: updateErr } = await supabaseAdmin
    .from("care_clinics")
    .update(validated.values)
    .eq("id", cleanId)
    .select("*")
    .single();

  if (updateErr) {
    return { ok: false, status: 500, message: updateErr.message || "Unable to update Care Network profile." };
  }

  const action =
    existing.is_published !== updated.is_published
      ? updated.is_published
        ? "care_clinic_activated"
        : "care_clinic_deactivated"
      : "care_clinic_updated";

  await recordSuperadminCareAudit(supabaseAdmin, {
    entityId: updated.id,
    action,
    actorId,
    details: {
      legacy_clinic_id: updated.legacy_clinic_id,
      name: updated.name,
      verification_status: updated.verification_status,
      is_published: updated.is_published,
    },
  });

  return { ok: true, status: 200, careClinic: updated };
}

export async function associateClinicianWithCareClinic({
  supabaseAdmin,
  careClinicId,
  clinicianId,
  roleLabel = "Consultant",
  isPrimary = false,
  actorId = "superadmin",
}) {
  if (!supabaseAdmin) {
    return { ok: false, status: 503, message: "Database client is not configured." };
  }
  const cleanClinicId = String(careClinicId || "").trim();
  const cleanClinicianId = String(clinicianId || "").trim();
  if (!cleanClinicId || !cleanClinicianId) {
    return { ok: false, status: 400, message: "Care Clinic ID and Clinician ID are required." };
  }

  const [{ data: careClinic, error: ccErr }, { data: clinician, error: profErr }] = await Promise.all([
    supabaseAdmin.from("care_clinics").select("id, name, legacy_clinic_id").eq("id", cleanClinicId).maybeSingle(),
    supabaseAdmin
      .from("clinician_profiles")
      .select("id, display_name, verification_status, is_published")
      .eq("id", cleanClinicianId)
      .maybeSingle(),
  ]);

  if (ccErr || profErr) {
    const err = ccErr || profErr;
    if (isSchemaUnavailableError(err)) {
      return { ok: false, status: 503, unavailable: true, message: "Phase 10 Care Network tables are not yet migrated." };
    }
    return { ok: false, status: 500, message: "Unable to validate clinic or clinician." };
  }

  if (!careClinic) {
    return { ok: false, status: 404, message: "Care Network clinic not found." };
  }
  if (!clinician) {
    return { ok: false, status: 404, message: "Clinician profile not found." };
  }
  if (clinician.verification_status !== "verified") {
    return {
      ok: false,
      status: 400,
      message: "Only genuinely verified clinicians can be associated with a Care Network clinic.",
    };
  }

  const { data: existingAssoc, error: assocErr } = await supabaseAdmin
    .from("clinician_clinic_associations")
    .select("id, is_active, is_primary, role_label")
    .eq("clinician_id", cleanClinicianId)
    .eq("care_clinic_id", cleanClinicId)
    .maybeSingle();

  if (assocErr) {
    return { ok: false, status: 500, message: "Unable to check existing clinician associations." };
  }
  if (existingAssoc && existingAssoc.is_active) {
    return { ok: false, status: 409, message: "This clinician is already actively associated with this clinic." };
  }

  const cleanRole = String(roleLabel || "Consultant").trim() || "Consultant";
  let savedAssoc;
  if (existingAssoc && !existingAssoc.is_active) {
    const { data: reactivated, error: reactErr } = await supabaseAdmin
      .from("clinician_clinic_associations")
      .update({
        is_active: true,
        role_label: cleanRole,
      })
      .eq("id", existingAssoc.id)
      .select("*")
      .single();
    if (reactErr) {
      return { ok: false, status: 500, message: reactErr.message || "Unable to reactivate association." };
    }
    savedAssoc = reactivated;
  } else {
    const { data: inserted, error: insertErr } = await supabaseAdmin
      .from("clinician_clinic_associations")
      .insert({
        clinician_id: cleanClinicianId,
        care_clinic_id: cleanClinicId,
        role_label: cleanRole,
        is_primary: Boolean(isPrimary),
        is_active: true,
      })
      .select("*")
      .single();
    if (insertErr) {
      if (insertErr.code === "23505") {
        return { ok: false, status: 409, message: "Duplicate clinician-clinic association." };
      }
      return { ok: false, status: 500, message: insertErr.message || "Unable to associate clinician." };
    }
    savedAssoc = inserted;
  }

  await recordSuperadminCareAudit(supabaseAdmin, {
    entityId: cleanClinicId,
    action: "clinician_clinic_associated",
    actorId,
    details: {
      care_clinic_id: cleanClinicId,
      clinician_id: cleanClinicianId,
      clinician_name: clinician.display_name,
      association_id: savedAssoc.id,
    },
  });

  return { ok: true, status: 201, association: savedAssoc };
}

export async function updateClinicianClinicAssociation({
  supabaseAdmin,
  associationId,
  isActive,
  roleLabel,
  actorId = "superadmin",
}) {
  if (!supabaseAdmin) {
    return { ok: false, status: 503, message: "Database client is not configured." };
  }
  const cleanId = String(associationId || "").trim();
  if (!cleanId) {
    return { ok: false, status: 400, message: "Association ID is required." };
  }

  const { data: existing, error: fetchErr } = await supabaseAdmin
    .from("clinician_clinic_associations")
    .select("*")
    .eq("id", cleanId)
    .maybeSingle();

  if (fetchErr) {
    return { ok: false, status: 500, message: "Unable to load clinician association." };
  }
  if (!existing) {
    return { ok: false, status: 404, message: "Clinician association not found." };
  }

  const updates = {};
  if (typeof isActive === "boolean") updates.is_active = isActive;
  if (typeof roleLabel === "string" && roleLabel.trim()) updates.role_label = roleLabel.trim();

  if (Object.keys(updates).length === 0) {
    return { ok: false, status: 400, message: "No valid association updates provided." };
  }

  const { data: updated, error: updateErr } = await supabaseAdmin
    .from("clinician_clinic_associations")
    .update(updates)
    .eq("id", cleanId)
    .select("*")
    .single();

  if (updateErr) {
    return { ok: false, status: 500, message: updateErr.message || "Unable to update association." };
  }

  await recordSuperadminCareAudit(supabaseAdmin, {
    entityId: existing.care_clinic_id,
    action: updated.is_active ? "clinician_association_activated" : "clinician_association_deactivated",
    actorId,
    details: {
      association_id: updated.id,
      clinician_id: existing.clinician_id,
      is_active: updated.is_active,
    },
  });

  return { ok: true, status: 200, association: updated };
}

export async function assignConsultationServiceToClinician({
  supabaseAdmin,
  careClinicId,
  clinicianId,
  serviceId,
  standardFeePaise,
  memberFeePaise,
  currency = "INR",
  supportsOnline = true,
  supportsInPerson = true,
  durationMinutes,
  bufferMinutes,
  creditEligible,
  actorId = "superadmin",
}) {
  if (!supabaseAdmin) {
    return { ok: false, status: 503, message: "Database client is not configured." };
  }
  const cleanClinicId = String(careClinicId || "").trim();
  const cleanClinicianId = String(clinicianId || "").trim();
  const cleanServiceId = String(serviceId || "").trim();
  if (!cleanClinicId || !cleanClinicianId || !cleanServiceId) {
    return { ok: false, status: 400, message: "Clinic, clinician, and service IDs are required." };
  }

  const [assocRes, profRes, svcRes] = await Promise.all([
    supabaseAdmin
      .from("clinician_clinic_associations")
      .select("id, is_active")
      .eq("care_clinic_id", cleanClinicId)
      .eq("clinician_id", cleanClinicianId)
      .maybeSingle(),
    supabaseAdmin
      .from("clinician_profiles")
      .select("id, display_name, verification_status")
      .eq("id", cleanClinicianId)
      .maybeSingle(),
    supabaseAdmin
      .from("consultation_services")
      .select(
        "id, name, duration_minutes, buffer_minutes, supports_online, supports_in_person, currency, credit_eligible, status"
      )
      .eq("id", cleanServiceId)
      .maybeSingle(),
  ]);

  if (assocRes.error || profRes.error || svcRes.error) {
    const err = assocRes.error || profRes.error || svcRes.error;
    if (isSchemaUnavailableError(err)) {
      return { ok: false, status: 503, unavailable: true, message: "Phase 10 Care Network tables are not yet migrated." };
    }
    return { ok: false, status: 500, message: "Unable to validate clinician service assignment." };
  }

  if (!profRes.data || profRes.data.verification_status !== "verified") {
    return { ok: false, status: 400, message: "Only verified clinicians can receive service assignments." };
  }
  if (!assocRes.data || !assocRes.data.is_active) {
    return { ok: false, status: 400, message: "Clinician must be actively associated with this clinic first." };
  }
  if (!svcRes.data || svcRes.data.status !== "active") {
    return { ok: false, status: 404, message: "Active consultation service not found." };
  }

  const stdFee = Number(standardFeePaise);
  const memFee = Number(memberFeePaise);
  const cleanCurrency = String(currency || svcRes.data.currency || "INR").trim().toUpperCase();
  if (!Number.isInteger(stdFee) || stdFee < 0) {
    return { ok: false, status: 400, message: "Standard fee (paise) must be a non-negative integer." };
  }
  if (!Number.isInteger(memFee) || memFee < 0 || memFee > stdFee) {
    return { ok: false, status: 400, message: "Member fee (paise) must be between 0 and standard fee." };
  }
  if (!/^[A-Z]{3}$/.test(cleanCurrency)) {
    return { ok: false, status: 400, message: "Currency must be a 3-letter ISO code (e.g., INR)." };
  }

  const onlineOk = Boolean(supportsOnline);
  const inPersonOk = Boolean(supportsInPerson);
  if (!onlineOk && !inPersonOk) {
    return { ok: false, status: 400, message: "At least one consultation mode (online or in-person) must be enabled." };
  }

  const { data: existingAssign, error: existErr } = await supabaseAdmin
    .from("clinician_service_assignments")
    .select("id, is_active")
    .eq("clinician_id", cleanClinicianId)
    .eq("service_id", cleanServiceId)
    .maybeSingle();

  if (existErr) {
    return { ok: false, status: 500, message: "Unable to check existing service assignments." };
  }
  if (existingAssign && existingAssign.is_active) {
    return { ok: false, status: 409, message: "This consultation service is already actively assigned to this clinician." };
  }

  const payload = {
    standard_fee_paise: stdFee,
    member_fee_paise: memFee,
    currency: cleanCurrency,
    duration_minutes: Number.isInteger(Number(durationMinutes))
      ? Number(durationMinutes)
      : svcRes.data.duration_minutes,
    buffer_minutes: Number.isInteger(Number(bufferMinutes))
      ? Number(bufferMinutes)
      : svcRes.data.buffer_minutes || 0,
    supports_online: onlineOk,
    supports_in_person: inPersonOk,
    credit_eligible:
      typeof creditEligible === "boolean" ? creditEligible : Boolean(svcRes.data.credit_eligible),
    is_active: true,
  };

  let saved;
  if (existingAssign && !existingAssign.is_active) {
    const { data: reactivated, error: reactErr } = await supabaseAdmin
      .from("clinician_service_assignments")
      .update(payload)
      .eq("id", existingAssign.id)
      .select("*")
      .single();
    if (reactErr) {
      return { ok: false, status: 500, message: reactErr.message || "Unable to reactivate service assignment." };
    }
    saved = reactivated;
  } else {
    const { data: inserted, error: insertErr } = await supabaseAdmin
      .from("clinician_service_assignments")
      .insert({
        clinician_id: cleanClinicianId,
        service_id: cleanServiceId,
        ...payload,
      })
      .select("*")
      .single();
    if (insertErr) {
      if (insertErr.code === "23505") {
        return { ok: false, status: 409, message: "Duplicate consultation service assignment." };
      }
      return { ok: false, status: 500, message: insertErr.message || "Unable to assign consultation service." };
    }
    saved = inserted;
  }

  await recordSuperadminCareAudit(supabaseAdmin, {
    entityId: cleanClinicId,
    action: "consultation_service_assigned",
    actorId,
    details: {
      care_clinic_id: cleanClinicId,
      clinician_id: cleanClinicianId,
      service_id: cleanServiceId,
      service_name: svcRes.data.name,
      assignment_id: saved.id,
      standard_fee_paise: stdFee,
      member_fee_paise: memFee,
      currency: cleanCurrency,
    },
  });

  return { ok: true, status: 201, assignment: saved };
}

export async function updateClinicianServiceAssignment({
  supabaseAdmin,
  assignmentId,
  isActive,
  careClinicId = null,
  actorId = "superadmin",
}) {
  if (!supabaseAdmin) {
    return { ok: false, status: 503, message: "Database client is not configured." };
  }
  const cleanId = String(assignmentId || "").trim();
  if (!cleanId || typeof isActive !== "boolean") {
    return { ok: false, status: 400, message: "Assignment ID and isActive boolean are required." };
  }

  const { data: existing, error: fetchErr } = await supabaseAdmin
    .from("clinician_service_assignments")
    .select("*")
    .eq("id", cleanId)
    .maybeSingle();

  if (fetchErr) {
    return { ok: false, status: 500, message: "Unable to load service assignment." };
  }
  if (!existing) {
    return { ok: false, status: 404, message: "Service assignment not found." };
  }

  const { data: updated, error: updateErr } = await supabaseAdmin
    .from("clinician_service_assignments")
    .update({ is_active: isActive })
    .eq("id", cleanId)
    .select("*")
    .single();

  if (updateErr) {
    return { ok: false, status: 500, message: updateErr.message || "Unable to update service assignment." };
  }

  await recordSuperadminCareAudit(supabaseAdmin, {
    entityId: careClinicId || existing.id,
    action: isActive
      ? "consultation_service_assignment_activated"
      : "consultation_service_assignment_deactivated",
    actorId,
    details: {
      assignment_id: updated.id,
      clinician_id: existing.clinician_id,
      service_id: existing.service_id,
      is_active: updated.is_active,
    },
  });

  return { ok: true, status: 200, assignment: updated };
}
