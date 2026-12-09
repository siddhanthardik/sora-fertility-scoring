import {
  getClinicianAvailableSlots,
  getClinicianMonthlyAvailability,
  isSchemaUnavailableError,
  localWallTimeToUtcDate,
} from "./directory.js";
import {
  intervalsOverlapHalfOpen,
  validateClinicianAvailabilityRuleset,
} from "./foundation.js";

/**
 * Pure server-side helpers for Clinician Availability Management:
 * - Strict ownership: always scoped to authenticated `clinicianId`.
 * - Enforces `verification_status === 'verified'` before any schedule mutation.
 * - Reuses `validateClinicianAvailabilityRuleset`, `getClinicianMonthlyAvailability`,
 *   and `getClinicianAvailableSlots` without duplicating scheduling math.
 * - Never allows changes that silently conflict with confirmed bookings.
 */

function normalizeTimeToHms(value) {
  const raw = String(value || "").trim();
  const match = raw.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return null;
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  const ss = Number(match[3] || "0");
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59 || ss < 0 || ss > 59) return null;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:00`;
}

function getLocalDowAndTime(isoInstant, tz) {
  const dtf = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const parts = Object.fromEntries(dtf.formatToParts(new Date(isoInstant)).map((p) => [p.type, p.value]));
  const dowMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const sec = Number(parts.hour) * 3600 + Number(parts.minute) * 60 + Number(parts.second);
  return { dow: dowMap[parts.weekday], sec };
}

function parseHmsToSec(hms) {
  const [h = 0, m = 0, s = 0] = String(hms || "00:00:00").split(":").map(Number);
  return h * 3600 + m * 60 + s;
}

async function recordClinicianAvailabilityAudit(supabaseAdmin, { entityType = "availability_rule", entityId, action, clinicianId, details }) {
  try {
    if (entityId) {
      await supabaseAdmin.from("care_audit_log").insert({
        entity_type: entityType,
        entity_id: entityId,
        action,
        actor_type: "clinician",
        actor_id: clinicianId,
        details: details || {},
      });
    }
  } catch (err) {
    console.warn("care_audit_log insert skipped:", err?.message || err);
  }
}

export async function getClinicianAvailabilityWorkspace({
  supabaseAdmin,
  clinicianId,
  monthIso = "",
  dateIso = "",
  now = new Date().toISOString(),
}) {
  if (!clinicianId) {
    return { ok: false, status: 401, message: "Clinician authentication required." };
  }
  if (!supabaseAdmin) {
    return { ok: false, status: 503, unavailable: true, message: "Database service unavailable." };
  }

  const [profRes, assocRes, assignRes, rulesRes, blockedRes, bookingsRes] = await Promise.all([
    supabaseAdmin
      .from("clinician_profiles")
      .select(
        "id, display_name, designation, scheduling_timezone, supports_online, supports_in_person, verification_status, is_published"
      )
      .eq("id", clinicianId)
      .maybeSingle(),
    supabaseAdmin
      .from("clinician_clinic_associations")
      .select("id, care_clinic_id, role_label, is_primary, is_active")
      .eq("clinician_id", clinicianId)
      .eq("is_active", true),
    supabaseAdmin
      .from("clinician_service_assignments")
      .select("id, service_id, duration_minutes, supports_online, supports_in_person, is_active")
      .eq("clinician_id", clinicianId)
      .eq("is_active", true),
    supabaseAdmin
      .from("clinician_availability_rules")
      .select("*")
      .eq("clinician_id", clinicianId)
      .eq("is_active", true)
      .order("day_of_week", { ascending: true }),
    supabaseAdmin
      .from("clinician_blocked_slots")
      .select("id, starts_at, ends_at, reason_type, notes, created_at")
      .eq("clinician_id", clinicianId)
      .order("starts_at", { ascending: true }),
    supabaseAdmin
      .from("consultation_bookings")
      .select("id, slot_start_at, slot_end_at, status")
      .eq("clinician_id", clinicianId)
      .eq("status", "confirmed")
      .gte("slot_start_at", now),
  ]);

  const firstErr = profRes.error || assocRes.error || assignRes.error || rulesRes.error || blockedRes.error;
  if (firstErr) {
    if (isSchemaUnavailableError(firstErr)) {
      return { ok: false, status: 503, unavailable: true, message: "Phase 10 Care Network tables are not yet migrated." };
    }
    return { ok: false, status: 500, message: "Unable to load clinician availability workspace." };
  }

  const profile = profRes.data;
  if (!profile) {
    return { ok: false, status: 404, message: "Clinician profile not found." };
  }
  if (profile.verification_status !== "verified") {
    return { ok: false, status: 403, message: "Only verified clinicians can manage availability." };
  }

  const clinicIds = (assocRes.data || []).map((a) => a.care_clinic_id).filter(Boolean);
  const serviceIds = (assignRes.data || []).map((a) => a.service_id).filter(Boolean);

  const [clinicsRes, servicesRes] = await Promise.all([
    clinicIds.length > 0
      ? supabaseAdmin.from("care_clinics").select("id, name, city").in("id", clinicIds)
      : Promise.resolve({ data: [] }),
    serviceIds.length > 0
      ? supabaseAdmin.from("consultation_services").select("id, name, status").in("id", serviceIds).eq("status", "active")
      : Promise.resolve({ data: [] }),
  ]);

  const previewService = (servicesRes.data || [])[0] || null;
  let monthlyPreview = null;
  let daySlotsPreview = null;

  if (previewService && monthIso && /^\d{4}-\d{2}$/.test(monthIso)) {
    const firstAssign = (assignRes.data || []).find((a) => a.service_id === previewService.id);
    const previewMode = firstAssign?.supports_online ? "online" : "in_person";
    monthlyPreview = await getClinicianMonthlyAvailability({
      supabaseAdmin,
      clinicianId,
      serviceId: previewService.id,
      consultationMode: previewMode,
      careClinicId: previewMode === "in_person" ? clinicIds[0] || null : null,
      monthIso,
      now,
    });
    if (dateIso && /^\d{4}-\d{2}-\d{2}$/.test(dateIso)) {
      daySlotsPreview = await getClinicianAvailableSlots({
        supabaseAdmin,
        clinicianId,
        serviceId: previewService.id,
        consultationMode: previewMode,
        careClinicId: previewMode === "in_person" ? clinicIds[0] || null : null,
        dateIso,
        now,
      });
    }
  }

  return {
    ok: true,
    status: 200,
    clinician: {
      id: profile.id,
      displayName: profile.display_name,
      designation: profile.designation,
      schedulingTimezone: profile.scheduling_timezone || "Asia/Kolkata",
      supportsOnline: Boolean(profile.supports_online),
      supportsInPerson: Boolean(profile.supports_in_person),
      verificationStatus: profile.verification_status,
      isPublished: Boolean(profile.is_published),
    },
    clinics: clinicsRes.data || [],
    services: servicesRes.data || [],
    rules: rulesRes.data || [],
    blockedSlots: blockedRes.data || [],
    upcomingConfirmedCount: (bookingsRes.data || []).length,
    monthlyPreview,
    daySlotsPreview,
  };
}

export async function saveClinicianWeeklySchedule({
  supabaseAdmin,
  clinicianId,
  rules = [],
  now = new Date().toISOString(),
}) {
  if (!clinicianId) {
    return { ok: false, status: 401, message: "Clinician authentication required." };
  }
  if (!supabaseAdmin) {
    return { ok: false, status: 503, unavailable: true, message: "Database service unavailable." };
  }
  if (!Array.isArray(rules)) {
    return { ok: false, status: 400, message: "Rules array is required." };
  }

  const [{ data: profile, error: profErr }, { data: assocRows }, { data: confirmedBookings }] = await Promise.all([
    supabaseAdmin
      .from("clinician_profiles")
      .select("id, scheduling_timezone, verification_status")
      .eq("id", clinicianId)
      .maybeSingle(),
    supabaseAdmin
      .from("clinician_clinic_associations")
      .select("care_clinic_id, is_active")
      .eq("clinician_id", clinicianId)
      .eq("is_active", true),
    supabaseAdmin
      .from("consultation_bookings")
      .select("id, booking_ref, slot_start_at, slot_end_at, consultation_mode, care_clinic_id")
      .eq("clinician_id", clinicianId)
      .eq("status", "confirmed")
      .gte("slot_start_at", now),
  ]);

  if (profErr) {
    return { ok: false, status: 500, message: "Unable to verify clinician profile." };
  }
  if (!profile || profile.verification_status !== "verified") {
    return { ok: false, status: 403, message: "Only verified clinicians can manage their schedule." };
  }

  const activeClinicIds = new Set((assocRows || []).map((a) => a.care_clinic_id));
  const sanitizedRules = [];

  for (const raw of rules) {
    const dow = Number(raw.day_of_week ?? raw.dayOfWeek);
    if (!Number.isInteger(dow) || dow < 0 || dow > 6) {
      return { ok: false, status: 400, message: "Invalid day_of_week (must be 0..6)." };
    }

    const startTime = normalizeTimeToHms(raw.start_time ?? raw.startTime);
    const endTime = normalizeTimeToHms(raw.end_time ?? raw.endTime);
    if (!startTime || !endTime) {
      return { ok: false, status: 400, message: "Valid start_time and end_time (HH:MM) are required." };
    }

    const mode = String(raw.consultation_mode ?? raw.consultationMode ?? "online").trim();
    if (!["online", "in_person", "both"].includes(mode)) {
      return { ok: false, status: 400, message: "Invalid consultation_mode." };
    }

    const careClinicId = raw.care_clinic_id ?? raw.careClinicId ?? null;
    if (mode !== "online") {
      if (!careClinicId || !activeClinicIds.has(careClinicId)) {
        return {
          ok: false,
          status: 400,
          message: "An active clinic association is required for in-person or hybrid schedule rules.",
        };
      }
    }

    const slotDuration = Number(raw.slot_duration_minutes ?? raw.slotDurationMinutes ?? 30);
    if (!Number.isInteger(slotDuration) || slotDuration < 10 || slotDuration > 180) {
      return { ok: false, status: 400, message: "Slot duration must be between 10 and 180 minutes." };
    }

    const bufferMinutes = Number(raw.buffer_minutes ?? raw.bufferMinutes ?? 0);
    if (!Number.isInteger(bufferMinutes) || bufferMinutes < 0 || bufferMinutes > 120) {
      return { ok: false, status: 400, message: "Buffer minutes must be between 0 and 120." };
    }

    const rawBreaks = Array.isArray(raw.break_ranges ?? raw.breakRanges)
      ? raw.break_ranges ?? raw.breakRanges
      : [];
    const normalizedBreaks = rawBreaks.map((br) => ({
      start: normalizeTimeToHms(br.start),
      end: normalizeTimeToHms(br.end),
    }));
    if (normalizedBreaks.some((b) => !b.start || !b.end)) {
      return { ok: false, status: 400, message: "Break start and end times must be valid HH:MM values." };
    }

    sanitizedRules.push({
      clinician_id: clinicianId,
      care_clinic_id: mode === "online" ? null : careClinicId,
      consultation_mode: mode,
      day_of_week: dow,
      start_time: startTime,
      end_time: endTime,
      slot_duration_minutes: slotDuration,
      buffer_minutes: bufferMinutes,
      break_ranges: normalizedBreaks,
      advance_booking_days: Number.isInteger(Number(raw.advance_booking_days))
        ? Number(raw.advance_booking_days)
        : 30,
      min_notice_hours: Number.isInteger(Number(raw.min_notice_hours))
        ? Number(raw.min_notice_hours)
        : 2,
      is_active: true,
    });
  }

  try {
    validateClinicianAvailabilityRuleset(sanitizedRules);
  } catch (err) {
    return {
      ok: false,
      status: 400,
      message: `Invalid schedule configuration: ${err.message}`,
    };
  }

  // Ensure upcoming confirmed bookings are never silently invalidated by the new weekly schedule
  const tz = profile.scheduling_timezone || "Asia/Kolkata";
  for (const bk of confirmedBookings || []) {
    const startWall = getLocalDowAndTime(bk.slot_start_at, tz);
    const endWall = getLocalDowAndTime(bk.slot_end_at, tz);
    const covered = sanitizedRules.some((r) => {
      if (r.day_of_week !== startWall.dow) return false;
      if (r.consultation_mode !== "both" && r.consultation_mode !== bk.consultation_mode) return false;
      if (bk.consultation_mode === "in_person" && bk.care_clinic_id && r.care_clinic_id !== bk.care_clinic_id) {
        return false;
      }
      const rStart = parseHmsToSec(r.start_time);
      const rEnd = parseHmsToSec(r.end_time);
      return startWall.sec >= rStart && endWall.sec <= rEnd;
    });
    if (!covered) {
      return {
        ok: false,
        status: 409,
        message: `Cannot remove or narrow hours covering confirmed booking ${bk.booking_ref}. Cancel or complete the booking first.`,
      };
    }
  }

  // Replace rules scoped strictly to authenticated clinicianId
  const { error: delErr } = await supabaseAdmin
    .from("clinician_availability_rules")
    .delete()
    .eq("clinician_id", clinicianId);

  if (delErr) {
    return { ok: false, status: 500, message: "Unable to update weekly schedule." };
  }

  let savedRules = [];
  if (sanitizedRules.length > 0) {
    const { data: inserted, error: insErr } = await supabaseAdmin
      .from("clinician_availability_rules")
      .insert(sanitizedRules)
      .select("*");

    if (insErr) {
      return { ok: false, status: 500, message: insErr.message || "Unable to save weekly schedule." };
    }
    savedRules = inserted || [];
  }

  await recordClinicianAvailabilityAudit(supabaseAdmin, {
    entityType: "availability_rule",
    entityId: savedRules[0]?.id || clinicianId,
    action: "clinician_weekly_schedule_saved",
    clinicianId,
    details: { rule_count: savedRules.length },
  });

  return { ok: true, status: 200, rules: savedRules };
}

export async function createClinicianBlockedSlot({
  supabaseAdmin,
  clinicianId,
  dateIso,
  startTime = "00:00",
  endTime = "23:59",
  reasonType = "blocked",
  notes = "",
  now = new Date().toISOString(),
}) {
  if (!clinicianId) {
    return { ok: false, status: 401, message: "Clinician authentication required." };
  }
  if (!supabaseAdmin) {
    return { ok: false, status: 503, unavailable: true, message: "Database service unavailable." };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateIso || ""))) {
    return { ok: false, status: 400, message: "Valid date (YYYY-MM-DD) is required." };
  }
  if (!["holiday", "leave", "blocked"].includes(reasonType)) {
    return { ok: false, status: 400, message: "Reason type must be holiday, leave, or blocked." };
  }

  const startHms = normalizeTimeToHms(startTime);
  const endHms = normalizeTimeToHms(endTime);
  if (!startHms || !endHms || parseHmsToSec(endHms) <= parseHmsToSec(startHms)) {
    return { ok: false, status: 400, message: "End time must be after start time." };
  }

  const { data: profile, error: profErr } = await supabaseAdmin
    .from("clinician_profiles")
    .select("id, scheduling_timezone, verification_status")
    .eq("id", clinicianId)
    .maybeSingle();

  if (profErr) {
    return { ok: false, status: 500, message: "Unable to verify clinician profile." };
  }
  if (!profile || profile.verification_status !== "verified") {
    return { ok: false, status: 403, message: "Only verified clinicians can block dates." };
  }

  const tz = profile.scheduling_timezone || "Asia/Kolkata";
  const startsAt = localWallTimeToUtcDate(dateIso, parseHmsToSec(startHms), tz).toISOString();
  const endsAt = localWallTimeToUtcDate(dateIso, parseHmsToSec(endHms), tz).toISOString();

  if (new Date(endsAt).getTime() <= new Date(now).getTime()) {
    return { ok: false, status: 400, message: "Cannot block a time window in the past." };
  }

  // Prevent silently invalidating confirmed bookings
  const { data: confirmedBookings, error: bkErr } = await supabaseAdmin
    .from("consultation_bookings")
    .select("id, booking_ref, slot_start_at, slot_end_at")
    .eq("clinician_id", clinicianId)
    .eq("status", "confirmed")
    .gte("slot_end_at", startsAt);

  if (bkErr) {
    return { ok: false, status: 500, message: "Unable to check confirmed booking conflicts." };
  }

  const conflict = (confirmedBookings || []).find((b) =>
    intervalsOverlapHalfOpen(b.slot_start_at, b.slot_end_at, startsAt, endsAt)
  );
  if (conflict) {
    return {
      ok: false,
      status: 409,
      message: `This date/time overlaps confirmed booking ${conflict.booking_ref}.`,
    };
  }

  const { data: created, error: insErr } = await supabaseAdmin
    .from("clinician_blocked_slots")
    .insert({
      clinician_id: clinicianId,
      starts_at: startsAt,
      ends_at: endsAt,
      reason_type: reasonType,
      notes: String(notes || "").trim() || null,
      created_by_actor_type: "clinician",
    })
    .select("*")
    .single();

  if (insErr) {
    return { ok: false, status: 500, message: insErr.message || "Unable to create blocked slot." };
  }

  await recordClinicianAvailabilityAudit(supabaseAdmin, {
    entityType: "availability_rule",
    entityId: created.id,
    action: "clinician_blocked_slot_created",
    clinicianId,
    details: { dateIso, reason_type: reasonType },
  });

  return { ok: true, status: 201, blockedSlot: created };
}

export async function deleteClinicianBlockedSlot({
  supabaseAdmin,
  clinicianId,
  blockId,
}) {
  if (!clinicianId) {
    return { ok: false, status: 401, message: "Clinician authentication required." };
  }
  if (!supabaseAdmin) {
    return { ok: false, status: 503, unavailable: true, message: "Database service unavailable." };
  }
  if (!blockId) {
    return { ok: false, status: 400, message: "Blocked slot ID is required." };
  }

  const { data: block, error: fetchErr } = await supabaseAdmin
    .from("clinician_blocked_slots")
    .select("id, clinician_id")
    .eq("id", blockId)
    .maybeSingle();

  if (fetchErr) {
    return { ok: false, status: 500, message: "Unable to load blocked slot." };
  }
  if (!block) {
    return { ok: false, status: 404, message: "Blocked slot not found." };
  }
  if (block.clinician_id !== clinicianId) {
    return { ok: false, status: 403, message: "You are not authorized to remove another clinician's block." };
  }

  const { error: delErr } = await supabaseAdmin
    .from("clinician_blocked_slots")
    .delete()
    .eq("id", blockId)
    .eq("clinician_id", clinicianId);

  if (delErr) {
    return { ok: false, status: 500, message: "Unable to remove blocked slot." };
  }

  await recordClinicianAvailabilityAudit(supabaseAdmin, {
    entityType: "availability_rule",
    entityId: blockId,
    action: "clinician_blocked_slot_removed",
    clinicianId,
    details: { block_id: blockId },
  });

  return { ok: true, status: 200 };
}
