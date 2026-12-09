import { isSchemaUnavailableError } from "./directory.js";

/**
 * Superadmin Consultation Service Catalogue helpers:
 * - Manages `consultation_services` (create, edit, activate, deactivate).
 * - Never deletes services referenced by clinician assignments or historical bookings.
 * - Never invents non-zero fees or bypasses `consultation_services` constraints.
 */

const VALID_STATUSES = new Set(["draft", "active", "archived"]);

function normalizeSlug(name) {
  const base = String(name || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(base) ? base : "consultation-service";
}

async function recordServiceAudit(supabaseAdmin, { entityId, action, actorId, details }) {
  try {
    if (entityId) {
      await supabaseAdmin.from("care_audit_log").insert({
        entity_type: "consultation_service",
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
        targetType: "consultation_service",
        targetId: entityId || "unknown",
        summary: details || {},
      },
    });
  } catch (err) {
    console.warn("sora_events admin_audit insert skipped:", err?.message || err);
  }
}

export async function listSuperadminConsultationServices({
  supabaseAdmin,
  filter = "all",
  query = "",
}) {
  if (!supabaseAdmin) {
    return { ok: false, status: 503, message: "Database client is not configured.", services: [] };
  }

  const [svcRes, catRes, assignRes] = await Promise.all([
    supabaseAdmin
      .from("consultation_services")
      .select(
        "id, slug, name, description, category_id, is_medical_consultation, duration_minutes, supports_online, supports_in_person, default_standard_fee_paise, default_member_fee_paise, currency, credit_eligible, cancellation_window_hours, min_notice_hours, buffer_minutes, status, display_order, created_at, updated_at"
      )
      .order("display_order", { ascending: true }),
    supabaseAdmin
      .from("professional_categories")
      .select("id, slug, name, is_medical, is_active, display_order")
      .eq("is_active", true)
      .order("display_order", { ascending: true }),
    supabaseAdmin
      .from("clinician_service_assignments")
      .select("id, service_id, is_active"),
  ]);

  const firstErr = svcRes.error || catRes.error;
  if (firstErr) {
    if (isSchemaUnavailableError(firstErr)) {
      return {
        ok: false,
        status: 503,
        unavailable: true,
        message: "Phase 10 Care Network tables are not yet migrated.",
        services: [],
        categories: [],
      };
    }
    return { ok: false, status: 500, message: "Unable to load consultation services.", services: [] };
  }

  const categories = catRes.data || [];
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const assigns = assignRes.error ? [] : assignRes.data || [];

  const items = (svcRes.data || []).map((s) => {
    const category = catMap.get(s.category_id) || null;
    const svcAssigns = assigns.filter((a) => a.service_id === s.id);
    return {
      id: s.id,
      slug: s.slug,
      name: s.name,
      description: s.description || "",
      categoryId: s.category_id,
      categoryName: category?.name || "Uncategorized",
      isMedicalConsultation: Boolean(s.is_medical_consultation),
      durationMinutes: s.duration_minutes,
      supportsOnline: Boolean(s.supports_online),
      supportsInPerson: Boolean(s.supports_in_person),
      defaultStandardFeePaise: s.default_standard_fee_paise,
      defaultMemberFeePaise: s.default_member_fee_paise,
      currency: s.currency || "INR",
      creditEligible: Boolean(s.credit_eligible),
      status: s.status,
      assignmentCount: svcAssigns.filter((a) => a.is_active).length,
      totalAssignmentCount: svcAssigns.length,
      createdAt: s.created_at,
      updatedAt: s.updated_at,
    };
  });

  const normalizedFilter = String(filter || "all").toLowerCase();
  const q = String(query || "").trim().toLowerCase();

  const filtered = items.filter((item) => {
    if (normalizedFilter === "active" && item.status !== "active") return false;
    if (normalizedFilter === "inactive" && item.status === "active") return false;
    if (!q) return true;
    const haystack = [item.name, item.categoryName, item.description, item.status].join(" ").toLowerCase();
    return haystack.includes(q);
  });

  return {
    ok: true,
    status: 200,
    unavailable: false,
    services: filtered,
    categories,
  };
}

export async function createSuperadminConsultationService({
  supabaseAdmin,
  input = {},
  actorId = "superadmin",
}) {
  if (!supabaseAdmin) {
    return { ok: false, status: 503, message: "Database client is not configured." };
  }

  const name = String(input.name || "").trim();
  const categoryId = String(input.categoryId ?? input.category_id ?? "").trim();
  const description = String(input.description || "").trim();
  const durationMinutes = Number(input.durationMinutes ?? input.duration_minutes);
  const supportsOnline = Boolean(input.supportsOnline ?? input.supports_online);
  const supportsInPerson = Boolean(input.supportsInPerson ?? input.supports_in_person);
  const status = String(input.status || "draft").trim().toLowerCase();

  if (name.length < 2) {
    return { ok: false, status: 400, message: "Service name must be at least 2 characters." };
  }
  if (!categoryId) {
    return { ok: false, status: 400, message: "Professional category is required." };
  }
  if (!Number.isInteger(durationMinutes) || durationMinutes < 10 || durationMinutes > 180) {
    return { ok: false, status: 400, message: "Duration must be an integer between 10 and 180 minutes." };
  }
  if (!supportsOnline && !supportsInPerson) {
    return { ok: false, status: 400, message: "Select at least one supported consultation mode (Online or In-Person)." };
  }
  if (!VALID_STATUSES.has(status)) {
    return { ok: false, status: 400, message: "Status must be 'draft', 'active', or 'archived'." };
  }

  const defaultStd = Number(input.defaultStandardFeePaise ?? input.default_standard_fee_paise ?? 0);
  const defaultMem = Number(input.defaultMemberFeePaise ?? input.default_member_fee_paise ?? 0);
  const currency = String(input.currency || "INR").trim().toUpperCase();
  if (!Number.isInteger(defaultStd) || defaultStd < 0) {
    return { ok: false, status: 400, message: "Default standard fee must be a non-negative integer (paise)." };
  }
  if (!Number.isInteger(defaultMem) || defaultMem < 0 || defaultMem > defaultStd) {
    return { ok: false, status: 400, message: "Default member fee must be between 0 and standard fee." };
  }
  if (!/^[A-Z]{3}$/.test(currency)) {
    return { ok: false, status: 400, message: "Currency must be a 3-letter ISO code." };
  }

  const { data: category, error: catErr } = await supabaseAdmin
    .from("professional_categories")
    .select("id, name, is_medical, is_active")
    .eq("id", categoryId)
    .maybeSingle();

  if (catErr) {
    if (isSchemaUnavailableError(catErr)) {
      return { ok: false, status: 503, unavailable: true, message: "Phase 10 Care Network tables are not yet migrated." };
    }
    return { ok: false, status: 500, message: "Unable to validate professional category." };
  }
  if (!category || !category.is_active) {
    return { ok: false, status: 400, message: "Selected professional category is invalid or inactive." };
  }

  // Prevent duplicate active service with same normalized name in the same category
  const { data: existingServices, error: dupErr } = await supabaseAdmin
    .from("consultation_services")
    .select("id, name, category_id, status");

  if (dupErr) {
    return { ok: false, status: 500, message: "Unable to check duplicate consultation services." };
  }

  const normalizedName = name.toLowerCase();
  const duplicate = (existingServices || []).find(
    (s) =>
      s.status !== "archived" &&
      s.category_id === categoryId &&
      String(s.name || "").trim().toLowerCase() === normalizedName
  );
  if (duplicate) {
    return {
      ok: false,
      status: 409,
      message: "A consultation service with this name already exists in the selected category.",
    };
  }

  let slug = normalizeSlug(name);
  const { data: slugMatch } = await supabaseAdmin
    .from("consultation_services")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();
  if (slugMatch) {
    slug = `${slug}-${Date.now().toString(36).slice(-5)}`;
  }

  const { data: created, error: insertErr } = await supabaseAdmin
    .from("consultation_services")
    .insert({
      slug,
      name,
      description,
      category_id: categoryId,
      is_medical_consultation: Boolean(category.is_medical),
      duration_minutes: durationMinutes,
      supports_online: supportsOnline,
      supports_in_person: supportsInPerson,
      default_standard_fee_paise: defaultStd,
      default_member_fee_paise: defaultMem,
      currency,
      credit_eligible: Boolean(input.creditEligible ?? input.credit_eligible ?? false),
      status,
    })
    .select("*")
    .single();

  if (insertErr) {
    if (insertErr.code === "23505") {
      return { ok: false, status: 409, message: "A consultation service with this slug already exists." };
    }
    return { ok: false, status: 500, message: insertErr.message || "Unable to create consultation service." };
  }

  await recordServiceAudit(supabaseAdmin, {
    entityId: created.id,
    action: "consultation_service_created",
    actorId,
    details: {
      name: created.name,
      category_id: created.category_id,
      duration_minutes: created.duration_minutes,
      status: created.status,
    },
  });

  return { ok: true, status: 201, service: created };
}

export async function updateSuperadminConsultationService({
  supabaseAdmin,
  serviceId,
  input = {},
  actorId = "superadmin",
}) {
  if (!supabaseAdmin) {
    return { ok: false, status: 503, message: "Database client is not configured." };
  }
  const cleanId = String(serviceId || "").trim();
  if (!cleanId) {
    return { ok: false, status: 400, message: "Service ID is required." };
  }

  const { data: existing, error: fetchErr } = await supabaseAdmin
    .from("consultation_services")
    .select("*")
    .eq("id", cleanId)
    .maybeSingle();

  if (fetchErr) {
    if (isSchemaUnavailableError(fetchErr)) {
      return { ok: false, status: 503, unavailable: true, message: "Phase 10 Care Network tables are not yet migrated." };
    }
    return { ok: false, status: 500, message: "Unable to load consultation service." };
  }
  if (!existing) {
    return { ok: false, status: 404, message: "Consultation service not found." };
  }

  const name = String(input.name ?? existing.name).trim();
  const categoryId = String(input.categoryId ?? input.category_id ?? existing.category_id).trim();
  const description = String(input.description ?? existing.description ?? "").trim();
  const durationMinutes = Number(input.durationMinutes ?? input.duration_minutes ?? existing.duration_minutes);
  const supportsOnline = Boolean(input.supportsOnline ?? input.supports_online ?? existing.supports_online);
  const supportsInPerson = Boolean(
    input.supportsInPerson ?? input.supports_in_person ?? existing.supports_in_person
  );
  const status = String(input.status ?? existing.status).trim().toLowerCase();

  if (name.length < 2) {
    return { ok: false, status: 400, message: "Service name must be at least 2 characters." };
  }
  if (!Number.isInteger(durationMinutes) || durationMinutes < 10 || durationMinutes > 180) {
    return { ok: false, status: 400, message: "Duration must be an integer between 10 and 180 minutes." };
  }
  if (!supportsOnline && !supportsInPerson) {
    return { ok: false, status: 400, message: "Select at least one supported consultation mode (Online or In-Person)." };
  }
  if (!VALID_STATUSES.has(status)) {
    return { ok: false, status: 400, message: "Status must be 'draft', 'active', or 'archived'." };
  }

  const { data: updated, error: updateErr } = await supabaseAdmin
    .from("consultation_services")
    .update({
      name,
      category_id: categoryId,
      description,
      duration_minutes: durationMinutes,
      supports_online: supportsOnline,
      supports_in_person: supportsInPerson,
      status,
    })
    .eq("id", cleanId)
    .select("*")
    .single();

  if (updateErr) {
    return { ok: false, status: 500, message: updateErr.message || "Unable to update consultation service." };
  }

  const action =
    existing.status !== updated.status
      ? updated.status === "active"
        ? "consultation_service_activated"
        : "consultation_service_deactivated"
      : "consultation_service_updated";

  await recordServiceAudit(supabaseAdmin, {
    entityId: updated.id,
    action,
    actorId,
    details: {
      name: updated.name,
      previous_status: existing.status,
      status: updated.status,
      duration_minutes: updated.duration_minutes,
    },
  });

  return { ok: true, status: 200, service: updated };
}
