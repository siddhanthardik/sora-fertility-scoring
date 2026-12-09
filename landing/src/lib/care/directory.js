import {
  calculateAuthoritativeConsultationPricing,
  intervalsOverlapHalfOpen,
  sanitizePublicClinicianProfile,
  selectDeterministicActiveMembership,
} from "./foundation.js";

/**
 * Pure server-side Care Booking directory, availability, booking retrieval, and cancellation helpers.
 * - Never exposes `clinician_accounts`, `clinician_verification_documents`, `booking_clinical_notes`,
 *   `clinician_settlement_ledger`, or `clinician_blocked_slots.notes`.
 * - Handles unmigrated/unavailable Phase 10 tables gracefully (`unavailable: true`, status `503`).
 */

export function isSchemaUnavailableError(error) {
  const code = String(error?.code || "");
  const msg = String(error?.message || "");
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    /does not exist|schema cache|could not find the table/i.test(msg)
  );
}

function getTimezoneOffsetMs(utcDate, ianaTimezone) {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone: ianaTimezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const parts = Object.fromEntries(dtf.formatToParts(utcDate).map((p) => [p.type, p.value]));
  const asUtcMs = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second)
  );
  return asUtcMs - utcDate.getTime();
}

/**
 * Converts a clinician local wall date `YYYY-MM-DD` and seconds-since-midnight into a UTC Date.
 */
export function localWallTimeToUtcDate(dateIso, secondsSinceMidnight, ianaTimezone) {
  const [y, m, d] = dateIso.split("-").map(Number);
  const hh = Math.floor(secondsSinceMidnight / 3600);
  const mm = Math.floor((secondsSinceMidnight % 3600) / 60);
  const ss = secondsSinceMidnight % 60;
  const approxUtcMs = Date.UTC(y, m - 1, d, hh, mm, ss);
  const offset1 = getTimezoneOffsetMs(new Date(approxUtcMs), ianaTimezone);
  const candidate1 = new Date(approxUtcMs - offset1);
  const offset2 = getTimezoneOffsetMs(candidate1, ianaTimezone);
  return new Date(approxUtcMs - offset2);
}

function parseWallTimeToSeconds(timeStr) {
  const [hh = "0", mm = "0", ss = "0"] = String(timeStr || "00:00:00").split(":");
  return Number(hh) * 3600 + Number(mm) * 60 + Number(ss);
}

function formatLocalTimeLabel(isoString, timeZone) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(isoString));
}

export async function listPublishedClinicians({
  supabaseAdmin,
  authenticatedUserId = null,
  categorySlug = "",
  mode = "",
  query = "",
  now = new Date().toISOString(),
}) {
  if (!supabaseAdmin) {
    return {
      ok: false,
      status: 503,
      unavailable: true,
      message: "Clinician directory service is unavailable.",
      clinicians: [],
      categories: [],
    };
  }

  const [catRes, profRes, svcRes, assignRes, assocRes, clinicRes, rulesRes] =
    await Promise.all([
      supabaseAdmin
        .from("professional_categories")
        .select("id, slug, name, description, is_medical, display_order")
        .eq("is_active", true)
        .order("display_order", { ascending: true }),
      supabaseAdmin
        .from("clinician_profiles")
        .select(
          "id, slug, display_name, designation, qualifications, registration_council, years_experience, primary_category_id, specialisations, expertise_areas, languages, bio, photo_url, city, state, supports_online, supports_in_person, default_duration_minutes, standard_fee_paise, member_fee_paise, currency, scheduling_timezone, verification_status, is_published"
        )
        .eq("verification_status", "verified")
        .eq("is_published", true)
        .order("years_experience", { ascending: false }),
      supabaseAdmin
        .from("consultation_services")
        .select(
          "id, slug, name, description, category_id, is_medical_consultation, duration_minutes, supports_online, supports_in_person, default_standard_fee_paise, default_member_fee_paise, currency, credit_eligible, cancellation_window_hours, min_notice_hours, buffer_minutes, status"
        )
        .eq("status", "active")
        .order("display_order", { ascending: true }),
      supabaseAdmin
        .from("clinician_service_assignments")
        .select(
          "id, clinician_id, service_id, standard_fee_paise, member_fee_paise, currency, duration_minutes, buffer_minutes, supports_online, supports_in_person, credit_eligible, cancellation_window_hours, min_notice_hours, is_active"
        )
        .eq("is_active", true),
      supabaseAdmin
        .from("clinician_clinic_associations")
        .select("clinician_id, care_clinic_id, role_label, is_primary, is_active")
        .eq("is_active", true),
      supabaseAdmin
        .from("care_clinics")
        .select("id, slug, name, city, state, address_line, map_url, checkin_instructions, timezone, verification_status, is_published")
        .eq("verification_status", "verified")
        .eq("is_published", true),
      supabaseAdmin
        .from("membership_consultation_benefit_rules")
        .select("*")
        .eq("is_active", true),
    ]);

  const firstErr =
    catRes.error ||
    profRes.error ||
    svcRes.error ||
    assignRes.error ||
    assocRes.error ||
    clinicRes.error ||
    rulesRes.error;

  if (firstErr) {
    if (isSchemaUnavailableError(firstErr)) {
      return {
        ok: false,
        status: 503,
        unavailable: true,
        message:
          "Clinician booking directory is not yet enabled in this environment.",
        clinicians: [],
        categories: [],
      };
    }
    return {
      ok: false,
      status: 500,
      unavailable: false,
      message: "Unable to load clinician directory.",
      clinicians: [],
      categories: [],
    };
  }

  let userMemberships = [];
  if (authenticatedUserId) {
    const { data: memRows } = await supabaseAdmin
      .from("user_memberships")
      .select("*, membership_plans(*)")
      .eq("user_id", authenticatedUserId);
    userMemberships = memRows || [];
  }

  const activeMembership = selectDeterministicActiveMembership(userMemberships, {
    now: new Date(now),
  });
  const categories = catRes.data || [];
  const categoryById = new Map(categories.map((c) => [c.id, c]));
  const serviceById = new Map((svcRes.data || []).map((s) => [s.id, s]));
  const clinicById = new Map((clinicRes.data || []).map((c) => [c.id, c]));
  const benefitRules = rulesRes.data || [];

  const q = String(query || "").trim().toLowerCase();
  const catFilter = String(categorySlug || "").trim().toLowerCase();
  const modeFilter = String(mode || "").trim().toLowerCase();

  const items = [];
  for (const rawProf of profRes.data || []) {
    const safeProf = sanitizePublicClinicianProfile(rawProf);
    if (!safeProf) continue;

    const category = categoryById.get(safeProf.primary_category_id) || null;
    if (catFilter && category?.slug !== catFilter) continue;
    if (modeFilter === "online" && !safeProf.supports_online) continue;
    if (modeFilter === "in_person" && !safeProf.supports_in_person) continue;

    const clinicianClinics = (assocRes.data || [])
      .filter((a) => a.clinician_id === safeProf.id)
      .map((a) => {
        const c = clinicById.get(a.care_clinic_id);
        return c
          ? {
              id: c.id,
              slug: c.slug,
              name: c.name,
              city: c.city,
              state: c.state,
              addressLine: c.address_line,
              mapUrl: c.map_url,
              checkinInstructions: c.checkin_instructions,
              roleLabel: a.role_label,
              isPrimary: a.is_primary,
            }
          : null;
      })
      .filter(Boolean);

    const clinicianServices = (assignRes.data || [])
      .filter((a) => a.clinician_id === safeProf.id)
      .map((assign) => {
        const svc = serviceById.get(assign.service_id);
        if (!svc) return null;
        let pricing;
        try {
          pricing = calculateAuthoritativeConsultationPricing({
            clinician: safeProf,
            service: svc,
            assignment: assign,
            userMemberships,
            benefitRules,
            now,
          });
        } catch {
          return null;
        }
        return {
          assignmentId: assign.id,
          serviceId: svc.id,
          slug: svc.slug,
          name: svc.name,
          description: svc.description,
          durationMinutes: assign.duration_minutes,
          supportsOnline: Boolean(safeProf.supports_online && svc.supports_online && assign.supports_online),
          supportsInPerson: Boolean(
            safeProf.supports_in_person && svc.supports_in_person && assign.supports_in_person
          ),
          creditEligible: Boolean(svc.credit_eligible && assign.credit_eligible),
          cancellationWindowHours:
            assign.cancellation_window_hours ?? svc.cancellation_window_hours ?? 24,
          standardFeePaise: pricing.standard_fee_paise,
          memberFeePaise: pricing.member_fee_paise,
          payablePaise: pricing.payable_paise,
          discountPaise: pricing.discount_paise,
          currency: pricing.currency,
          isActiveMember: pricing.is_active_member,
        };
      })
      .filter(Boolean);

    if (clinicianServices.length === 0) continue;
    if (!safeProf.supports_online && clinicianClinics.length === 0) continue;

    if (q) {
      const haystack = [
        safeProf.display_name,
        safeProf.designation,
        safeProf.qualifications,
        category?.name || "",
        safeProf.city,
        ...(Array.isArray(safeProf.specialisations) ? safeProf.specialisations : []),
        ...clinicianClinics.map((c) => `${c.name} ${c.city || ""}`),
        ...clinicianServices.map((s) => s.name),
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(q)) continue;
    }

    items.push({
      ...safeProf,
      category: category
        ? { id: category.id, slug: category.slug, name: category.name, isMedical: category.is_medical }
        : null,
      clinics: clinicianClinics,
      services: clinicianServices,
    });
  }

  return {
    ok: true,
    status: 200,
    unavailable: false,
    isActiveMember: Boolean(activeMembership),
    categories: categories.map((c) => ({
      id: c.id,
      slug: c.slug,
      name: c.name,
      isMedical: c.is_medical,
    })),
    clinicians: items,
  };
}

function formatCalendarDateInTimezone(utcDate, timeZone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(utcDate);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

function computeDaySlotsFromFetchedData({
  dateIso,
  service,
  assignment,
  rules,
  blocked,
  activeBookings,
  consultationMode,
  careClinicId,
  tz,
  nowMs,
}) {
  const [y, m, d] = dateIso.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const matchingRules = (rules || []).filter((r) => {
    if (r.day_of_week !== dow) return false;
    if (r.consultation_mode !== "both" && r.consultation_mode !== consultationMode) return false;
    if (consultationMode === "in_person" && careClinicId && r.care_clinic_id !== careClinicId) {
      return false;
    }
    return true;
  });

  const durationSec = assignment.duration_minutes * 60;
  const serviceBufferMins = Math.max(assignment.buffer_minutes || 0, service.buffer_minutes || 0);
  const serviceNoticeHours = assignment.min_notice_hours ?? service.min_notice_hours ?? 2;

  const slots = [];
  for (const rule of matchingRules) {
    const startSec = parseWallTimeToSeconds(rule.start_time);
    const endSec = parseWallTimeToSeconds(rule.end_time);
    const stepSec = Math.max(durationSec, (rule.slot_duration_minutes || assignment.duration_minutes) * 60);
    const ruleBufferMins = Math.max(serviceBufferMins, rule.buffer_minutes || 0);
    const minNoticeMs = Math.max(serviceNoticeHours, rule.min_notice_hours ?? 0) * 3600_000;
    const maxAdvanceMs = (rule.advance_booking_days ?? 30) * 86400_000;
    const breaks = Array.isArray(rule.break_ranges) ? rule.break_ranges : [];

    for (let s = startSec; s + durationSec <= endSec; s += stepSec) {
      const e = s + durationSec;
      const overlapsBreak = breaks.some((br) => {
        const bStart = parseWallTimeToSeconds(br.start);
        const bEnd = parseWallTimeToSeconds(br.end);
        return bStart < e && bEnd > s;
      });
      if (overlapsBreak) continue;

      const slotStartUtc = localWallTimeToUtcDate(dateIso, s, tz);
      const slotEndUtc = localWallTimeToUtcDate(dateIso, e, tz);
      const actualDurationSec = (slotEndUtc.getTime() - slotStartUtc.getTime()) / 1000;
      if (actualDurationSec !== durationSec) continue; // skip DST spring-forward/fall-back anomaly

      if (slotStartUtc.getTime() < nowMs + minNoticeMs) continue;
      if (slotStartUtc.getTime() > nowMs + maxAdvanceMs) continue;

      const startIso = slotStartUtc.toISOString();
      const endIso = slotEndUtc.toISOString();

      const isBlocked = blocked.some((blk) =>
        intervalsOverlapHalfOpen(blk.starts_at, blk.ends_at, startIso, endIso)
      );
      if (isBlocked) continue;

      const hasBookingConflict = activeBookings.some((bk) => {
        if (intervalsOverlapHalfOpen(bk.slot_start_at, bk.slot_end_at, startIso, endIso)) {
          return true;
        }
        const effectiveBuffer = Math.max(bk.booked_buffer_minutes || 0, ruleBufferMins);
        if (effectiveBuffer <= 0) return false;
        const bufStart = new Date(new Date(bk.slot_start_at).getTime() - effectiveBuffer * 60_000).toISOString();
        const bufEnd = new Date(new Date(bk.slot_end_at).getTime() + effectiveBuffer * 60_000).toISOString();
        return intervalsOverlapHalfOpen(bufStart, bufEnd, startIso, endIso);
      });
      if (hasBookingConflict) continue;

      slots.push({
        slotStartAt: startIso,
        slotEndAt: endIso,
        labelClinician: formatLocalTimeLabel(startIso, tz),
        clinicianTimezone: tz,
      });
    }
  }
  return slots;
}

export async function getClinicianAvailableSlots({
  supabaseAdmin,
  clinicianId,
  serviceId,
  consultationMode = "online",
  careClinicId = null,
  dateIso,
  now = new Date().toISOString(),
}) {
  if (!supabaseAdmin) {
    return { ok: false, status: 503, unavailable: true, message: "Availability service unavailable.", slots: [] };
  }
  if (!clinicianId || !serviceId || !/^\d{4}-\d{2}-\d{2}$/.test(String(dateIso || ""))) {
    return { ok: false, status: 400, message: "Valid clinicianId, serviceId, and date (YYYY-MM-DD) are required.", slots: [] };
  }
  if (!["online", "in_person"].includes(consultationMode)) {
    return { ok: false, status: 400, message: "Consultation mode must be online or in_person.", slots: [] };
  }

  const [profRes, svcRes, assignRes, rulesRes] = await Promise.all([
    supabaseAdmin
      .from("clinician_profiles")
      .select("id, scheduling_timezone, supports_online, supports_in_person, verification_status, is_published")
      .eq("id", clinicianId)
      .eq("verification_status", "verified")
      .eq("is_published", true)
      .maybeSingle(),
    supabaseAdmin
      .from("consultation_services")
      .select("id, duration_minutes, buffer_minutes, min_notice_hours, supports_online, supports_in_person, status")
      .eq("id", serviceId)
      .eq("status", "active")
      .maybeSingle(),
    supabaseAdmin
      .from("clinician_service_assignments")
      .select("id, duration_minutes, buffer_minutes, min_notice_hours, supports_online, supports_in_person, is_active")
      .eq("clinician_id", clinicianId)
      .eq("service_id", serviceId)
      .eq("is_active", true)
      .maybeSingle(),
    supabaseAdmin
      .from("clinician_availability_rules")
      .select("id, care_clinic_id, consultation_mode, day_of_week, start_time, end_time, slot_duration_minutes, buffer_minutes, break_ranges, advance_booking_days, min_notice_hours, is_active")
      .eq("clinician_id", clinicianId)
      .eq("is_active", true),
  ]);

  const firstErr = profRes.error || svcRes.error || assignRes.error || rulesRes.error;
  if (firstErr) {
    if (isSchemaUnavailableError(firstErr)) {
      return { ok: false, status: 503, unavailable: true, message: "Availability engine is not yet enabled.", slots: [] };
    }
    return { ok: false, status: 500, message: "Unable to load clinician availability.", slots: [] };
  }

  const clinician = profRes.data;
  const service = svcRes.data;
  const assignment = assignRes.data;
  if (!clinician || !service || !assignment) {
    return { ok: false, status: 404, message: "Clinician or active service not found.", slots: [] };
  }

  const tz = clinician.scheduling_timezone || "Asia/Kolkata";
  const dayStartUtc = localWallTimeToUtcDate(dateIso, 0, tz);
  const dayEndUtc = localWallTimeToUtcDate(dateIso, 86400, tz);
  const windowStartIso = new Date(dayStartUtc.getTime() - 4 * 3600_000).toISOString();
  const windowEndIso = new Date(dayEndUtc.getTime() + 4 * 3600_000).toISOString();

  // Select ONLY timing columns — NEVER expose clinician_blocked_slots.notes or other consumers' booking data
  const [blockedRes, bookingsRes] = await Promise.all([
    supabaseAdmin
      .from("clinician_blocked_slots")
      .select("starts_at, ends_at")
      .eq("clinician_id", clinicianId)
      .lt("starts_at", windowEndIso)
      .gt("ends_at", windowStartIso),
    supabaseAdmin
      .from("consultation_bookings")
      .select("slot_start_at, slot_end_at, booked_buffer_minutes, status, reservation_expires_at")
      .eq("clinician_id", clinicianId)
      .in("status", ["reserved", "pending_payment", "confirmed"])
      .lt("slot_start_at", windowEndIso)
      .gt("slot_end_at", windowStartIso),
  ]);

  if (blockedRes.error || bookingsRes.error) {
    return { ok: false, status: 500, message: "Unable to check slot conflicts.", slots: [] };
  }

  const nowMs = new Date(now).getTime();
  const activeBookings = (bookingsRes.data || []).filter((b) => {
    if (b.status === "confirmed") return true;
    return !b.reservation_expires_at || new Date(b.reservation_expires_at).getTime() > nowMs;
  });
  const blocked = blockedRes.data || [];

  const slots = computeDaySlotsFromFetchedData({
    dateIso,
    service,
    assignment,
    rules: rulesRes.data || [],
    blocked,
    activeBookings,
    consultationMode,
    careClinicId,
    tz,
    nowMs,
  });

  return {
    ok: true,
    status: 200,
    unavailable: false,
    timezone: tz,
    date: dateIso,
    durationMinutes: assignment.duration_minutes,
    slots,
  };
}

export async function getClinicianMonthlyAvailability({
  supabaseAdmin,
  clinicianId,
  serviceId,
  consultationMode = "online",
  careClinicId = null,
  monthIso,
  now = new Date().toISOString(),
}) {
  if (!supabaseAdmin) {
    return { ok: false, status: 503, unavailable: true, message: "Availability service unavailable.", availableDates: [], days: [] };
  }
  if (!clinicianId || !serviceId || !/^\d{4}-\d{2}$/.test(String(monthIso || ""))) {
    return {
      ok: false,
      status: 400,
      message: "Valid clinicianId, serviceId, and month (YYYY-MM) are required.",
      availableDates: [],
      days: [],
    };
  }
  if (!["online", "in_person"].includes(consultationMode)) {
    return { ok: false, status: 400, message: "Consultation mode must be online or in_person.", availableDates: [], days: [] };
  }

  const [profRes, svcRes, assignRes, rulesRes] = await Promise.all([
    supabaseAdmin
      .from("clinician_profiles")
      .select("id, scheduling_timezone, supports_online, supports_in_person, verification_status, is_published")
      .eq("id", clinicianId)
      .eq("verification_status", "verified")
      .eq("is_published", true)
      .maybeSingle(),
    supabaseAdmin
      .from("consultation_services")
      .select("id, duration_minutes, buffer_minutes, min_notice_hours, supports_online, supports_in_person, status")
      .eq("id", serviceId)
      .eq("status", "active")
      .maybeSingle(),
    supabaseAdmin
      .from("clinician_service_assignments")
      .select("id, duration_minutes, buffer_minutes, min_notice_hours, supports_online, supports_in_person, is_active")
      .eq("clinician_id", clinicianId)
      .eq("service_id", serviceId)
      .eq("is_active", true)
      .maybeSingle(),
    supabaseAdmin
      .from("clinician_availability_rules")
      .select("id, care_clinic_id, consultation_mode, day_of_week, start_time, end_time, slot_duration_minutes, buffer_minutes, break_ranges, advance_booking_days, min_notice_hours, is_active")
      .eq("clinician_id", clinicianId)
      .eq("is_active", true),
  ]);

  const firstErr = profRes.error || svcRes.error || assignRes.error || rulesRes.error;
  if (firstErr) {
    if (isSchemaUnavailableError(firstErr)) {
      return { ok: false, status: 503, unavailable: true, message: "Availability engine is not yet enabled.", availableDates: [], days: [] };
    }
    return { ok: false, status: 500, message: "Unable to load monthly availability.", availableDates: [], days: [] };
  }

  const clinician = profRes.data;
  const service = svcRes.data;
  const assignment = assignRes.data;
  if (!clinician || !service || !assignment) {
    return { ok: false, status: 404, message: "Clinician or active service not found.", availableDates: [], days: [] };
  }

  const tz = clinician.scheduling_timezone || "Asia/Kolkata";
  const [year, month] = monthIso.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const firstDayIso = `${monthIso}-01`;
  const lastDayIso = `${monthIso}-${String(daysInMonth).padStart(2, "0")}`;

  const monthStartUtc = localWallTimeToUtcDate(firstDayIso, 0, tz);
  const monthEndUtc = localWallTimeToUtcDate(lastDayIso, 86400, tz);
  const windowStartIso = new Date(monthStartUtc.getTime() - 4 * 3600_000).toISOString();
  const windowEndIso = new Date(monthEndUtc.getTime() + 4 * 3600_000).toISOString();

  const [blockedRes, bookingsRes] = await Promise.all([
    supabaseAdmin
      .from("clinician_blocked_slots")
      .select("starts_at, ends_at")
      .eq("clinician_id", clinicianId)
      .lt("starts_at", windowEndIso)
      .gt("ends_at", windowStartIso),
    supabaseAdmin
      .from("consultation_bookings")
      .select("slot_start_at, slot_end_at, booked_buffer_minutes, status, reservation_expires_at")
      .eq("clinician_id", clinicianId)
      .in("status", ["reserved", "pending_payment", "confirmed"])
      .lt("slot_start_at", windowEndIso)
      .gt("slot_end_at", windowStartIso),
  ]);

  if (blockedRes.error || bookingsRes.error) {
    return { ok: false, status: 500, message: "Unable to check monthly slot conflicts.", availableDates: [], days: [] };
  }

  const nowDate = new Date(now);
  const nowMs = nowDate.getTime();
  const todayDate = formatCalendarDateInTimezone(nowDate, tz);
  const activeBookings = (bookingsRes.data || []).filter((b) => {
    if (b.status === "confirmed") return true;
    return !b.reservation_expires_at || new Date(b.reservation_expires_at).getTime() > nowMs;
  });
  const blocked = blockedRes.data || [];

  const days = [];
  const availableDates = [];
  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateIso = `${monthIso}-${String(day).padStart(2, "0")}`;
    const isPast = dateIso < todayDate;
    if (isPast) {
      days.push({ date: dateIso, isPast: true, available: false, slotCount: 0 });
      continue;
    }
    const daySlots = computeDaySlotsFromFetchedData({
      dateIso,
      service,
      assignment,
      rules: rulesRes.data || [],
      blocked,
      activeBookings,
      consultationMode,
      careClinicId,
      tz,
      nowMs,
    });
    const available = daySlots.length > 0;
    if (available) availableDates.push(dateIso);
    days.push({ date: dateIso, isPast: false, available, slotCount: daySlots.length });
  }

  const matchingModeRules = (rulesRes.data || []).filter((r) => {
    if (r.consultation_mode !== "both" && r.consultation_mode !== consultationMode) return false;
    if (consultationMode === "in_person" && careClinicId && r.care_clinic_id !== careClinicId) {
      return false;
    }
    return true;
  });

  return {
    ok: true,
    status: 200,
    unavailable: false,
    timezone: tz,
    month: monthIso,
    todayDate,
    durationMinutes: assignment.duration_minutes,
    hasConfiguredRules: matchingModeRules.length > 0,
    availableDates,
    days,
  };
}

export function getCareBookingDisplayStatus(booking, now = new Date().toISOString()) {
  if (!booking) return { key: "unknown", label: "Unknown", tone: "neutral" };
  const isExpiredHold =
    ["reserved", "pending_payment"].includes(booking.status) &&
    booking.reservation_expires_at &&
    new Date(booking.reservation_expires_at).getTime() <= new Date(now).getTime();

  if (booking.status === "confirmed") {
    return { key: "confirmed", label: "Confirmed", tone: "sage" };
  }
  if (booking.status === "completed") {
    return { key: "completed", label: "Completed", tone: "sage" };
  }
  if (booking.status === "cancelled") {
    return { key: "cancelled", label: "Cancelled", tone: "neutral" };
  }
  if (booking.status === "expired" || isExpiredHold) {
    if (booking.payment_status === "failed") {
      return { key: "payment_failed", label: "Payment Failed", tone: "danger" };
    }
    return { key: "expired", label: "Reservation Expired", tone: "neutral" };
  }
  if (booking.payment_status === "failed") {
    return { key: "payment_failed", label: "Payment Failed", tone: "danger" };
  }
  return { key: "awaiting_payment", label: "Awaiting Payment", tone: "rose" };
}

export async function listConsumerCareBookings({
  supabaseAdmin,
  authenticatedUserId,
  now = new Date().toISOString(),
}) {
  if (!authenticatedUserId) {
    return { ok: false, status: 401, message: "Authentication required.", bookings: [] };
  }
  if (!supabaseAdmin) {
    return { ok: false, status: 503, unavailable: true, message: "Bookings service unavailable.", bookings: [] };
  }

  const { data: rows, error } = await supabaseAdmin
    .from("consultation_bookings")
    .select(
      "id, booking_ref, user_id, clinician_id, service_id, care_clinic_id, consultation_mode, slot_start_at, slot_end_at, clinician_timezone, consumer_timezone, status, reservation_expires_at, confirmed_at, completed_at, standard_fee_paise, member_fee_paise, applied_base_fee_paise, discount_paise, credit_applied, tax_paise, payable_paise, currency, payment_status, patient_reason, patient_questions, cancelled_at, cancellation_reason, created_at"
    )
    .eq("user_id", authenticatedUserId)
    .order("slot_start_at", { ascending: false });

  if (error) {
    if (isSchemaUnavailableError(error)) {
      return {
        ok: false,
        status: 503,
        unavailable: true,
        message: "Care booking records are not yet enabled in this environment.",
        bookings: [],
      };
    }
    return { ok: false, status: 500, message: "Unable to load your bookings.", bookings: [] };
  }

  const list = rows || [];
  if (list.length === 0) {
    return { ok: true, status: 200, unavailable: false, bookings: [] };
  }

  const clinicianIds = [...new Set(list.map((r) => r.clinician_id).filter(Boolean))];
  const serviceIds = [...new Set(list.map((r) => r.service_id).filter(Boolean))];
  const clinicIds = [...new Set(list.map((r) => r.care_clinic_id).filter(Boolean))];

  const [profRes, svcRes, clinicRes, catRes] = await Promise.all([
    supabaseAdmin
      .from("clinician_profiles")
      .select("id, slug, display_name, designation, qualifications, photo_url, primary_category_id")
      .in("id", clinicianIds),
    supabaseAdmin
      .from("consultation_services")
      .select("id, name, duration_minutes, cancellation_window_hours")
      .in("id", serviceIds),
    clinicIds.length > 0
      ? supabaseAdmin
          .from("care_clinics")
          .select("id, name, city, state, address_line, map_url, checkin_instructions")
          .in("id", clinicIds)
      : Promise.resolve({ data: [] }),
    supabaseAdmin.from("professional_categories").select("id, name"),
  ]);

  const profMap = new Map((profRes.data || []).map((p) => [p.id, p]));
  const svcMap = new Map((svcRes.data || []).map((s) => [s.id, s]));
  const clinicMap = new Map((clinicRes.data || []).map((c) => [c.id, c]));
  const catMap = new Map((catRes.data || []).map((c) => [c.id, c.name]));

  const bookings = list.map((b) => {
    const prof = profMap.get(b.clinician_id) || null;
    const svc = svcMap.get(b.service_id) || null;
    const clinic = b.care_clinic_id ? clinicMap.get(b.care_clinic_id) || null : null;
    const statusInfo = getCareBookingDisplayStatus(b, now);

    return {
      id: b.id,
      bookingRef: b.booking_ref,
      status: b.status,
      displayStatus: statusInfo,
      paymentStatus: b.payment_status,
      consultationMode: b.consultation_mode,
      slotStartAt: b.slot_start_at,
      slotEndAt: b.slot_end_at,
      clinicianTimezone: b.clinician_timezone,
      consumerTimezone: b.consumer_timezone,
      reservationExpiresAt: b.reservation_expires_at,
      confirmedAt: b.confirmed_at,
      cancelledAt: b.cancelled_at,
      cancellationReason: b.cancellation_reason,
      payablePaise: b.payable_paise,
      currency: b.currency,
      creditApplied: Boolean(b.credit_applied),
      patientReason: b.patient_reason || "",
      patientQuestions: b.patient_questions || "",
      clinician: prof
        ? {
            id: prof.id,
            slug: prof.slug,
            displayName: prof.display_name,
            designation: prof.designation,
            qualifications: prof.qualifications,
            photoUrl: prof.photo_url,
            specialization: catMap.get(prof.primary_category_id) || prof.designation,
          }
        : null,
      service: svc
        ? {
            id: svc.id,
            name: svc.name,
            durationMinutes: svc.duration_minutes,
            cancellationWindowHours: svc.cancellation_window_hours,
          }
        : null,
      clinic: clinic
        ? {
            id: clinic.id,
            name: clinic.name,
            city: clinic.city,
            state: clinic.state,
            addressLine: clinic.address_line,
            mapUrl: clinic.map_url,
            checkinInstructions: clinic.checkin_instructions,
          }
        : null,
    };
  });

  return { ok: true, status: 200, unavailable: false, bookings };
}

export async function cancelConsumerCareBooking({
  supabaseAdmin,
  authenticatedUserId,
  bookingId,
  reason = "Cancelled by patient",
}) {
  if (!authenticatedUserId) {
    return { ok: false, status: 401, message: "Authentication required." };
  }
  if (!supabaseAdmin) {
    return { ok: false, status: 503, message: "Database service unavailable." };
  }
  if (!bookingId) {
    return { ok: false, status: 400, message: "Booking ID is required." };
  }

  const { data: booking, error: fetchErr } = await supabaseAdmin
    .from("consultation_bookings")
    .select("id, user_id, status")
    .eq("id", bookingId)
    .maybeSingle();

  if (fetchErr) {
    return { ok: false, status: 500, message: "Unable to verify booking ownership." };
  }
  if (!booking) {
    return { ok: false, status: 404, message: "Booking not found." };
  }
  if (booking.user_id !== authenticatedUserId) {
    return { ok: false, status: 403, message: "You are not authorized to cancel this booking." };
  }

  const { data: updated, error: rpcErr } = await supabaseAdmin.rpc(
    "cancel_consultation_booking",
    {
      p_booking_id: bookingId,
      p_actor_type: "consumer",
      p_actor_id: authenticatedUserId,
      p_reason: String(reason || "Cancelled by patient").trim().slice(0, 300),
    }
  );

  if (rpcErr) {
    return { ok: false, status: 409, message: "This booking can no longer be cancelled." };
  }

  return { ok: true, status: 200, booking: updated };
}
