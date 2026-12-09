import {
  getCareBookingDisplayStatus,
  getClinicianAvailableSlots,
  isSchemaUnavailableError,
} from "./directory.js";

/**
 * Pure server-side helpers for the Clinic Portal (`/clinic`):
 * - Scopes all Care Booking queries strictly to `care_clinics` rows linked via `legacy_clinic_id = clinicId`.
 * - Never exposes `clinician_accounts`, `clinician_verification_documents`, `booking_clinical_notes`,
 *   `clinician_settlement_ledger`, or `clinician_blocked_slots.notes`.
 * - Never allows clinics to bypass clinician verification or mutate another clinic's data.
 */

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

async function resolveClinicCareIds(supabaseAdmin, clinicId) {
  const { data, error } = await supabaseAdmin
    .from("care_clinics")
    .select("id, slug, name, city, state, address_line, timezone, verification_status, is_published")
    .eq("legacy_clinic_id", clinicId);

  if (error) {
    if (isSchemaUnavailableError(error)) {
      return { ok: false, status: 503, unavailable: true, careClinics: [], careClinicIds: [] };
    }
    return { ok: false, status: 500, unavailable: false, error, careClinics: [], careClinicIds: [] };
  }

  const careClinics = data || [];
  return {
    ok: true,
    status: 200,
    unavailable: false,
    careClinics,
    careClinicIds: careClinics.map((c) => c.id),
  };
}

export async function getClinicDashboardSummary({
  supabaseAdmin,
  clinicId,
  now = new Date().toISOString(),
}) {
  if (!clinicId) {
    return { ok: false, status: 401, message: "Unauthorized" };
  }
  if (!supabaseAdmin) {
    return { ok: false, status: 503, unavailable: true, message: "Database service unavailable." };
  }

  const [leadsRes, settingsRes, careResolution] = await Promise.all([
    supabaseAdmin
      .from("leads")
      .select("id, name, email, phone, triage_tier, status, pdf_url, created_at, consultation_request, preferred_date, preferred_time, source, raw_data")
      .eq("clinic_id", clinicId)
      .order("created_at", { ascending: false }),
    supabaseAdmin
      .from("clinic_registry")
      .select("clinic_id, name, owner_name")
      .eq("clinic_id", clinicId)
      .maybeSingle(),
    resolveClinicCareIds(supabaseAdmin, clinicId),
  ]);

  if (leadsRes.error) {
    return { ok: false, status: 500, message: "Unable to load clinic leads." };
  }

  const leads = leadsRes.data || [];
  const totalLeads = leads.length;
  const newLeads = leads.filter((l) => (l.status || "new") === "new").length;
  const recentLeads = leads.slice(0, 5);

  let upcomingAppointmentsCount = 0;
  let pendingAppointmentsCount = 0;
  let upcomingAppointments = [];
  let careUnavailable = Boolean(careResolution.unavailable);
  let careNotLinked = false;

  if (careResolution.ok && careResolution.careClinicIds.length === 0) {
    careNotLinked = true;
  } else if (careResolution.ok && careResolution.careClinicIds.length > 0) {
    const bookingsResult = await listClinicCareBookings({
      supabaseAdmin,
      clinicId,
      filter: "upcoming",
      now,
      _resolvedCare: careResolution,
    });
    if (bookingsResult.unavailable) {
      careUnavailable = true;
    } else if (bookingsResult.ok) {
      upcomingAppointmentsCount = bookingsResult.counts.upcoming;
      pendingAppointmentsCount = bookingsResult.counts.pending;
      upcomingAppointments = bookingsResult.bookings.slice(0, 5);
    }
  }

  return {
    ok: true,
    status: 200,
    clinic: settingsRes.data || null,
    summary: {
      totalLeads,
      newLeads,
      upcomingAppointments: upcomingAppointmentsCount,
      pendingAppointments: pendingAppointmentsCount,
    },
    recentLeads,
    upcomingAppointments,
    careUnavailable,
    careNotLinked,
  };
}

export async function listClinicCareBookings({
  supabaseAdmin,
  clinicId,
  filter = "upcoming",
  now = new Date().toISOString(),
  _resolvedCare = null,
}) {
  if (!clinicId) {
    return { ok: false, status: 401, message: "Unauthorized", bookings: [] };
  }
  if (!supabaseAdmin) {
    return { ok: false, status: 503, unavailable: true, message: "Database service unavailable.", bookings: [] };
  }

  const careResolution = _resolvedCare || (await resolveClinicCareIds(supabaseAdmin, clinicId));
  if (!careResolution.ok) {
    return {
      ok: false,
      status: careResolution.status,
      unavailable: careResolution.unavailable,
      message: careResolution.unavailable
        ? "Care Booking database tables are not yet available."
        : "Unable to load clinic care profile.",
      bookings: [],
      counts: { upcoming: 0, pending: 0, completed: 0, cancelled: 0 },
    };
  }

  if (careResolution.careClinicIds.length === 0) {
    return {
      ok: true,
      status: 200,
      unavailable: false,
      careNotLinked: true,
      bookings: [],
      counts: { upcoming: 0, pending: 0, completed: 0, cancelled: 0 },
    };
  }

  const { data: rows, error } = await supabaseAdmin
    .from("consultation_bookings")
    .select(
      "id, booking_ref, user_id, clinician_id, service_id, care_clinic_id, consultation_mode, slot_start_at, slot_end_at, clinician_timezone, consumer_timezone, status, reservation_expires_at, confirmed_at, completed_at, cancelled_at, cancellation_reason, payable_paise, currency, payment_status, credit_applied, checkin_status, created_at"
    )
    .in("care_clinic_id", careResolution.careClinicIds)
    .order("slot_start_at", { ascending: true });

  if (error) {
    if (isSchemaUnavailableError(error)) {
      return {
        ok: false,
        status: 503,
        unavailable: true,
        message: "Care Booking database tables are not yet available.",
        bookings: [],
        counts: { upcoming: 0, pending: 0, completed: 0, cancelled: 0 },
      };
    }
    return {
      ok: false,
      status: 500,
      unavailable: false,
      message: "Unable to load clinic appointments.",
      bookings: [],
      counts: { upcoming: 0, pending: 0, completed: 0, cancelled: 0 },
    };
  }

  const list = rows || [];
  if (list.length === 0) {
    return {
      ok: true,
      status: 200,
      unavailable: false,
      careNotLinked: false,
      bookings: [],
      counts: { upcoming: 0, pending: 0, completed: 0, cancelled: 0 },
    };
  }

  const clinicianIds = [...new Set(list.map((r) => r.clinician_id).filter(Boolean))];
  const serviceIds = [...new Set(list.map((r) => r.service_id).filter(Boolean))];
  const userIds = [...new Set(list.map((r) => r.user_id).filter(Boolean))];

  const [profRes, svcRes, catRes, patientRes] = await Promise.all([
    supabaseAdmin
      .from("clinician_profiles")
      .select("id, slug, display_name, designation, qualifications, primary_category_id")
      .in("id", clinicianIds),
    supabaseAdmin
      .from("consultation_services")
      .select("id, name, duration_minutes, cancellation_window_hours")
      .in("id", serviceIds),
    supabaseAdmin.from("professional_categories").select("id, name"),
    supabaseAdmin
      .from("consumer_profiles")
      .select("user_id, display_name")
      .in("user_id", userIds),
  ]);

  const profMap = new Map((profRes.data || []).map((p) => [p.id, p]));
  const svcMap = new Map((svcRes.data || []).map((s) => [s.id, s]));
  const catMap = new Map((catRes.data || []).map((c) => [c.id, c.name]));
  const clinicMap = new Map(careResolution.careClinics.map((c) => [c.id, c]));
  const patientMap = new Map((patientRes.data || []).map((p) => [p.user_id, p.display_name]));

  const nowMs = new Date(now).getTime();

  const mapped = list.map((b) => {
    const prof = profMap.get(b.clinician_id) || null;
    const svc = svcMap.get(b.service_id) || null;
    const clinic = b.care_clinic_id ? clinicMap.get(b.care_clinic_id) || null : null;
    const displayStatus = getCareBookingDisplayStatus(b, now);
    const startMs = new Date(b.slot_start_at).getTime();

    const isPending =
      (b.status === "reserved" || b.status === "pending_payment") &&
      displayStatus.key !== "cancelled" &&
      displayStatus.key !== "payment_failed";
    const isCancelledBucket =
      b.status === "cancelled" || b.status === "expired" || displayStatus.key === "cancelled";
    const isCompletedBucket = b.status === "completed";
    const isUpcomingBucket =
      !isCancelledBucket &&
      !isCompletedBucket &&
      (b.status === "confirmed" || isPending || startMs >= nowMs);

    return {
      id: b.id,
      bookingRef: b.booking_ref,
      patientName: patientMap.get(b.user_id) || "SORA Patient",
      status: b.status,
      displayStatus,
      paymentStatus: b.payment_status,
      consultationMode: b.consultation_mode,
      slotStartAt: b.slot_start_at,
      slotEndAt: b.slot_end_at,
      clinicianTimezone: b.clinician_timezone,
      consumerTimezone: b.consumer_timezone,
      confirmedAt: b.confirmed_at,
      completedAt: b.completed_at,
      cancelledAt: b.cancelled_at,
      cancellationReason: b.cancellation_reason,
      payablePaise: b.payable_paise,
      currency: b.currency,
      creditApplied: Boolean(b.credit_applied),
      checkinStatus: b.checkin_status,
      canCancel: b.status === "confirmed" || b.status === "reserved" || b.status === "pending_payment",
      _bucket: {
        upcoming: isUpcomingBucket,
        pending: isPending,
        completed: isCompletedBucket,
        cancelled: isCancelledBucket,
      },
      clinician: prof
        ? {
            id: prof.id,
            slug: prof.slug,
            displayName: prof.display_name,
            designation: prof.designation,
            qualifications: prof.qualifications,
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
          }
        : null,
    };
  });

  const counts = {
    upcoming: mapped.filter((b) => b._bucket.upcoming).length,
    pending: mapped.filter((b) => b._bucket.pending).length,
    completed: mapped.filter((b) => b._bucket.completed).length,
    cancelled: mapped.filter((b) => b._bucket.cancelled).length,
  };

  const normalizedFilter = String(filter || "upcoming").toLowerCase();
  const filtered = mapped
    .filter((b) => {
      if (normalizedFilter === "completed") return b._bucket.completed;
      if (normalizedFilter === "cancelled") return b._bucket.cancelled;
      if (normalizedFilter === "all") return true;
      return b._bucket.upcoming;
    })
    .map(({ _bucket, ...rest }) => rest);

  return {
    ok: true,
    status: 200,
    unavailable: false,
    careNotLinked: false,
    bookings: filtered,
    counts,
  };
}

export async function cancelClinicCareBooking({
  supabaseAdmin,
  clinicId,
  bookingId,
  reason = "Cancelled by clinic",
}) {
  if (!clinicId) {
    return { ok: false, status: 401, message: "Unauthorized" };
  }
  if (!supabaseAdmin) {
    return { ok: false, status: 503, unavailable: true, message: "Database service unavailable." };
  }
  if (!bookingId) {
    return { ok: false, status: 400, message: "Booking ID is required." };
  }

  const careResolution = await resolveClinicCareIds(supabaseAdmin, clinicId);
  if (!careResolution.ok) {
    return {
      ok: false,
      status: careResolution.status,
      message: careResolution.unavailable
        ? "Care Booking database tables are not yet available."
        : "Unable to verify clinic authorization.",
    };
  }

  const { data: booking, error: fetchErr } = await supabaseAdmin
    .from("consultation_bookings")
    .select("id, care_clinic_id, status")
    .eq("id", bookingId)
    .maybeSingle();

  if (fetchErr) {
    if (isSchemaUnavailableError(fetchErr)) {
      return { ok: false, status: 503, message: "Care Booking database tables are not yet available." };
    }
    return { ok: false, status: 500, message: "Unable to verify booking ownership." };
  }
  if (!booking) {
    return { ok: false, status: 404, message: "Appointment not found." };
  }
  if (!booking.care_clinic_id || !careResolution.careClinicIds.includes(booking.care_clinic_id)) {
    return { ok: false, status: 403, message: "You are not authorized to manage this appointment." };
  }

  if (booking.status === "completed" || booking.status === "expired") {
    return { ok: false, status: 409, message: "This appointment can no longer be cancelled." };
  }

  const { data: updated, error: rpcErr } = await supabaseAdmin.rpc(
    "cancel_consultation_booking",
    {
      p_booking_id: bookingId,
      p_actor_type: "clinician",
      p_actor_id: clinicId,
      p_reason: String(reason || "Cancelled by clinic").trim().slice(0, 300),
    }
  );

  if (rpcErr) {
    return { ok: false, status: 409, message: "Unable to cancel this appointment." };
  }

  return { ok: true, status: 200, booking: updated };
}

export async function listClinicClinicians({
  supabaseAdmin,
  clinicId,
}) {
  if (!clinicId) {
    return { ok: false, status: 401, message: "Unauthorized", clinicians: [] };
  }
  if (!supabaseAdmin) {
    return { ok: false, status: 503, unavailable: true, message: "Database service unavailable.", clinicians: [] };
  }

  const careResolution = await resolveClinicCareIds(supabaseAdmin, clinicId);
  if (!careResolution.ok) {
    return {
      ok: false,
      status: careResolution.status,
      unavailable: careResolution.unavailable,
      message: careResolution.unavailable
        ? "Care Booking database tables are not yet available."
        : "Unable to load clinic care profile.",
      clinicians: [],
    };
  }

  if (careResolution.careClinicIds.length === 0) {
    return {
      ok: true,
      status: 200,
      unavailable: false,
      careNotLinked: true,
      clinicians: [],
      careClinics: [],
    };
  }

  const { data: assocRows, error: assocErr } = await supabaseAdmin
    .from("clinician_clinic_associations")
    .select("id, clinician_id, care_clinic_id, role_label, is_primary, is_active, created_at")
    .in("care_clinic_id", careResolution.careClinicIds);

  if (assocErr) {
    if (isSchemaUnavailableError(assocErr)) {
      return {
        ok: false,
        status: 503,
        unavailable: true,
        message: "Care Booking database tables are not yet available.",
        clinicians: [],
      };
    }
    return { ok: false, status: 500, message: "Unable to load clinic clinicians.", clinicians: [] };
  }

  const associations = assocRows || [];
  if (associations.length === 0) {
    return {
      ok: true,
      status: 200,
      unavailable: false,
      careNotLinked: false,
      clinicians: [],
      careClinics: careResolution.careClinics,
    };
  }

  const clinicianIds = [...new Set(associations.map((a) => a.clinician_id))];
  const [profRes, catRes, assignRes, svcRes, rulesRes] = await Promise.all([
    supabaseAdmin
      .from("clinician_profiles")
      .select(
        "id, slug, display_name, designation, qualifications, years_experience, primary_category_id, specialisations, languages, photo_url, supports_online, supports_in_person, scheduling_timezone, verification_status, is_published"
      )
      .in("id", clinicianIds),
    supabaseAdmin.from("professional_categories").select("id, name"),
    supabaseAdmin
      .from("clinician_service_assignments")
      .select("id, clinician_id, service_id, standard_fee_paise, member_fee_paise, supports_online, supports_in_person, is_active")
      .in("clinician_id", clinicianIds)
      .eq("is_active", true),
    supabaseAdmin
      .from("consultation_services")
      .select("id, name, duration_minutes, status")
      .eq("status", "active"),
    supabaseAdmin
      .from("clinician_availability_rules")
      .select("id, clinician_id, care_clinic_id, consultation_mode, day_of_week, start_time, end_time, slot_duration_minutes, buffer_minutes, is_active")
      .in("clinician_id", clinicianIds)
      .eq("is_active", true),
  ]);

  const profMap = new Map((profRes.data || []).map((p) => [p.id, p]));
  const catMap = new Map((catRes.data || []).map((c) => [c.id, c.name]));
  const svcMap = new Map((svcRes.data || []).map((s) => [s.id, s]));
  const clinicMap = new Map(careResolution.careClinics.map((c) => [c.id, c]));

  const clinicians = associations
    .map((assoc) => {
      const prof = profMap.get(assoc.clinician_id);
      if (!prof) return null;

      const services = (assignRes.data || [])
        .filter((a) => a.clinician_id === prof.id && svcMap.has(a.service_id))
        .map((a) => {
          const svc = svcMap.get(a.service_id);
          return {
            assignmentId: a.id,
            serviceId: svc.id,
            name: svc.name,
            durationMinutes: svc.duration_minutes,
            standardFeePaise: a.standard_fee_paise,
            memberFeePaise: a.member_fee_paise,
            supportsOnline: a.supports_online,
            supportsInPerson: a.supports_in_person,
          };
        });

      const rules = (rulesRes.data || [])
        .filter(
          (r) =>
            r.clinician_id === prof.id &&
            (!r.care_clinic_id || careResolution.careClinicIds.includes(r.care_clinic_id))
        )
        .sort((a, b) => a.day_of_week - b.day_of_week || String(a.start_time).localeCompare(String(b.start_time)))
        .map((r) => ({
          id: r.id,
          dayOfWeek: r.day_of_week,
          dayName: DAY_NAMES[r.day_of_week] || `Day ${r.day_of_week}`,
          startTime: String(r.start_time || "").slice(0, 5),
          endTime: String(r.end_time || "").slice(0, 5),
          consultationMode: r.consultation_mode,
          slotDurationMinutes: r.slot_duration_minutes,
          bufferMinutes: r.buffer_minutes,
        }));

      const clinic = clinicMap.get(assoc.care_clinic_id) || null;
      const modes = [];
      if (prof.supports_online) modes.push("online");
      if (prof.supports_in_person) modes.push("in_person");

      return {
        associationId: assoc.id,
        associationActive: Boolean(assoc.is_active),
        roleLabel: assoc.role_label || "Consultant",
        isPrimary: Boolean(assoc.is_primary),
        id: prof.id,
        slug: prof.slug,
        displayName: prof.display_name,
        designation: prof.designation,
        qualifications: prof.qualifications,
        yearsExperience: prof.years_experience,
        specialization: catMap.get(prof.primary_category_id) || prof.designation,
        specialisations: prof.specialisations || [],
        languages: prof.languages || [],
        photoUrl: prof.photo_url,
        verificationStatus: prof.verification_status,
        isPublished: Boolean(prof.is_published),
        schedulingTimezone: prof.scheduling_timezone || "Asia/Kolkata",
        consultationModes: modes,
        services,
        weeklySchedule: rules,
        availabilityStatus:
          prof.verification_status !== "verified"
            ? "Verification Pending"
            : !assoc.is_active
              ? "Paused at Clinic"
              : rules.length > 0
                ? "Schedule Active"
                : "No Schedule Configured",
        clinic: clinic ? { id: clinic.id, name: clinic.name, city: clinic.city } : null,
      };
    })
    .filter(Boolean);

  return {
    ok: true,
    status: 200,
    unavailable: false,
    careNotLinked: false,
    clinicians,
    careClinics: careResolution.careClinics,
  };
}

export async function toggleClinicClinicianAssociation({
  supabaseAdmin,
  clinicId,
  associationId,
  isActive,
}) {
  if (!clinicId) {
    return { ok: false, status: 401, message: "Unauthorized" };
  }
  if (!supabaseAdmin) {
    return { ok: false, status: 503, unavailable: true, message: "Database service unavailable." };
  }
  if (!associationId || typeof isActive !== "boolean") {
    return { ok: false, status: 400, message: "Valid associationId and isActive boolean are required." };
  }

  const careResolution = await resolveClinicCareIds(supabaseAdmin, clinicId);
  if (!careResolution.ok) {
    return {
      ok: false,
      status: careResolution.status,
      message: careResolution.unavailable
        ? "Care Booking database tables are not yet available."
        : "Unable to verify clinic authorization.",
    };
  }

  const { data: assoc, error: fetchErr } = await supabaseAdmin
    .from("clinician_clinic_associations")
    .select("id, care_clinic_id, is_active")
    .eq("id", associationId)
    .maybeSingle();

  if (fetchErr) {
    return { ok: false, status: 500, message: "Unable to verify clinician association." };
  }
  if (!assoc) {
    return { ok: false, status: 404, message: "Clinician association not found." };
  }
  if (!careResolution.careClinicIds.includes(assoc.care_clinic_id)) {
    return { ok: false, status: 403, message: "You are not authorized to modify this clinician association." };
  }

  const { data: updated, error: updateErr } = await supabaseAdmin
    .from("clinician_clinic_associations")
    .update({ is_active: isActive })
    .eq("id", associationId)
    .eq("care_clinic_id", assoc.care_clinic_id)
    .select("id, is_active")
    .single();

  if (updateErr) {
    return { ok: false, status: 500, message: "Unable to update clinician association status." };
  }

  return { ok: true, status: 200, association: updated };
}

export async function getClinicClinicianAvailabilityPreview({
  supabaseAdmin,
  clinicId,
  clinicianId,
  serviceId,
  date,
  mode = "in_person",
}) {
  if (!clinicId) {
    return { ok: false, status: 401, message: "Unauthorized", slots: [] };
  }
  if (!supabaseAdmin) {
    return { ok: false, status: 503, unavailable: true, message: "Database service unavailable.", slots: [] };
  }

  const careResolution = await resolveClinicCareIds(supabaseAdmin, clinicId);
  if (!careResolution.ok) {
    return { ok: false, status: careResolution.status, message: "Unable to verify clinic.", slots: [] };
  }

  const { data: assoc } = await supabaseAdmin
    .from("clinician_clinic_associations")
    .select("id, care_clinic_id")
    .eq("clinician_id", clinicianId)
    .in("care_clinic_id", careResolution.careClinicIds)
    .maybeSingle();

  if (!assoc) {
    return { ok: false, status: 403, message: "Clinician is not associated with your clinic.", slots: [] };
  }

  return getClinicianAvailableSlots({
    supabaseAdmin,
    clinicianId,
    serviceId,
    dateIso: date,
    mode,
    careClinicId: mode === "in_person" ? assoc.care_clinic_id : null,
  });
}
