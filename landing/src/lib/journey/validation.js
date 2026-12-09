const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const ALLOWED_DOC_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export const MAX_DOC_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_DOC_TYPES = new Set([
  "lab_report",
  "ultrasound",
  "prescription",
  "consultation_note",
  "other",
]);

export const ALLOWED_FLOW_INTENSITIES = new Set([
  "light",
  "moderate",
  "heavy",
  "spotting",
]);

export function isValidIsoDate(val) {
  return typeof val === "string" && DATE_REGEX.test(val) && !Number.isNaN(Date.parse(val));
}

export function sanitizeFileName(name) {
  if (typeof name !== "string" || !name.trim()) return "document";
  return name
    .trim()
    .replace(/[^A-Za-z0-9._-]/g, "_")
    .replace(/_{2,}/g, "_")
    .slice(0, 100);
}

export function validateCyclePayload(body) {
  if (!body || typeof body !== "object") {
    return { ok: false, message: "Invalid cycle payload." };
  }
  if (!isValidIsoDate(body.period_start)) {
    return { ok: false, message: "Valid period start date (YYYY-MM-DD) is required." };
  }
  if (body.period_end) {
    if (!isValidIsoDate(body.period_end)) {
      return { ok: false, message: "Period end date must be YYYY-MM-DD." };
    }
    if (body.period_end < body.period_start) {
      return { ok: false, message: "Period end date cannot be earlier than start date." };
    }
  }
  if (body.flow_intensity && !ALLOWED_FLOW_INTENSITIES.has(body.flow_intensity)) {
    return { ok: false, message: "Invalid flow intensity." };
  }
  return {
    ok: true,
    value: {
      period_start: body.period_start,
      period_end: body.period_end || null,
      flow_intensity: body.flow_intensity || null,
      notes: typeof body.notes === "string" ? body.notes.trim().slice(0, 2000) : null,
    },
  };
}

export function validateJournalPayload(body) {
  if (!body || typeof body !== "object") {
    return { ok: false, message: "Invalid journal payload." };
  }
  if (!isValidIsoDate(body.entry_date)) {
    return { ok: false, message: "Valid entry date (YYYY-MM-DD) is required." };
  }
  let energy = null;
  if (body.energy_level !== undefined && body.energy_level !== null && body.energy_level !== "") {
    energy = Number(body.energy_level);
    if (!Number.isInteger(energy) || energy < 1 || energy > 5) {
      return { ok: false, message: "Energy level must be between 1 and 5." };
    }
  }
  const symptoms = Array.isArray(body.symptoms)
    ? body.symptoms
        .filter((s) => typeof s === "string" && s.trim())
        .map((s) => s.trim().slice(0, 50))
        .slice(0, 15)
    : [];

  return {
    ok: true,
    value: {
      entry_date: body.entry_date,
      symptoms,
      mood: typeof body.mood === "string" ? body.mood.trim().slice(0, 50) || null : null,
      energy_level: energy,
      notes: typeof body.notes === "string" ? body.notes.trim().slice(0, 4000) : null,
    },
  };
}

export function validateMedicationPayload(body) {
  if (!body || typeof body !== "object") {
    return { ok: false, message: "Invalid medication payload." };
  }
  const name = typeof body.medication_name === "string" ? body.medication_name.trim() : "";
  if (!name || name.length > 120) {
    return { ok: false, message: "Medication name is required (max 120 characters)." };
  }
  if (!isValidIsoDate(body.start_date)) {
    return { ok: false, message: "Valid start date (YYYY-MM-DD) is required." };
  }
  if (body.end_date) {
    if (!isValidIsoDate(body.end_date)) {
      return { ok: false, message: "End date must be YYYY-MM-DD." };
    }
    if (body.end_date < body.start_date) {
      return { ok: false, message: "End date cannot be earlier than start date." };
    }
  }
  const status = body.status === "completed" ? "completed" : "active";

  return {
    ok: true,
    value: {
      medication_name: name,
      dosage_text:
        typeof body.dosage_text === "string" ? body.dosage_text.trim().slice(0, 120) || null : null,
      schedule_notes:
        typeof body.schedule_notes === "string"
          ? body.schedule_notes.trim().slice(0, 200) || null
          : null,
      start_date: body.start_date,
      end_date: body.end_date || null,
      reminder_enabled: body.reminder_enabled === true,
      reminder_time:
        typeof body.reminder_time === "string"
          ? body.reminder_time.trim().slice(0, 20) || null
          : null,
      status,
      notes: typeof body.notes === "string" ? body.notes.trim().slice(0, 2000) || null : null,
    },
  };
}

export function validateAppointmentPayload(body) {
  if (!body || typeof body !== "object") {
    return { ok: false, message: "Invalid appointment payload." };
  }
  const doctor = typeof body.doctor_or_clinic === "string" ? body.doctor_or_clinic.trim() : "";
  if (!doctor || doctor.length > 160) {
    return { ok: false, message: "Doctor or clinic name is required." };
  }
  if (!body.appointment_at || Number.isNaN(Date.parse(body.appointment_at))) {
    return { ok: false, message: "Valid appointment date and time are required." };
  }
  const status = ["upcoming", "completed", "cancelled"].includes(body.status)
    ? body.status
    : "upcoming";

  return {
    ok: true,
    value: {
      appointment_at: new Date(body.appointment_at).toISOString(),
      doctor_or_clinic: doctor,
      location_or_link:
        typeof body.location_or_link === "string"
          ? body.location_or_link.trim().slice(0, 300) || null
          : null,
      notes: typeof body.notes === "string" ? body.notes.trim().slice(0, 2000) || null : null,
      status,
    },
  };
}

export function buildJourneyTimeline({
  cycles = [],
  journal = [],
  medications = [],
  documents = [],
  appointments = [],
}) {
  const events = [];

  for (const c of cycles) {
    events.push({
      id: `cycle-${c.id}`,
      type: "cycle",
      date: c.period_start,
      title: "Cycle Record",
      subtitle: c.period_end
        ? `${c.period_start} to ${c.period_end}`
        : `Started ${c.period_start}`,
      detail: c.flow_intensity ? `Flow: ${c.flow_intensity}` : c.notes || "",
    });
  }

  for (const j of journal) {
    const symptomCount = Array.isArray(j.symptoms) ? j.symptoms.length : 0;
    events.push({
      id: `journal-${j.id}`,
      type: "journal",
      date: j.entry_date,
      title: "Daily Journal Check-in",
      subtitle: [j.mood ? `Mood: ${j.mood}` : null, symptomCount ? `${symptomCount} symptom(s)` : null]
        .filter(Boolean)
        .join(" • ") || "Personal note",
      detail: j.notes || "",
    });
  }

  for (const m of medications) {
    events.push({
      id: `med-${m.id}`,
      type: "medication",
      date: m.start_date,
      title: `Medication: ${m.medication_name}`,
      subtitle: `${m.status === "completed" ? "Completed" : "Active"}${m.dosage_text ? ` • ${m.dosage_text}` : ""}`,
      detail: m.notes || "",
    });
  }

  for (const d of documents) {
    events.push({
      id: `doc-${d.id}`,
      type: "document",
      date: d.document_date || (d.created_at ? d.created_at.slice(0, 10) : ""),
      title: `Document: ${d.file_name}`,
      subtitle: d.document_type.replace(/_/g, " "),
      detail: d.notes || "",
    });
  }

  for (const a of appointments) {
    events.push({
      id: `appt-${a.id}`,
      type: "appointment",
      date: a.appointment_at ? a.appointment_at.slice(0, 10) : "",
      title: `Appointment: ${a.doctor_or_clinic}`,
      subtitle: `${a.status}${a.location_or_link ? ` • ${a.location_or_link}` : ""}`,
      detail: a.notes || "",
    });
  }

  return events.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
}

export const ALLOWED_FERTILITY_GOALS = new Set([
  "trying_to_conceive",
  "planning_future",
  "understanding_health",
  "tracking_pcos",
  "not_sure",
]);

export const ALLOWED_CYCLE_REGULARITY = new Set([
  "very_regular",
  "mostly_regular",
  "sometimes_irregular",
  "frequently_irregular",
  "not_sure",
]);

export const ALLOWED_PERIOD_DURATIONS = new Set([
  "1_3",
  "4_5",
  "6_7",
  "more_than_7",
  "varies",
  "dont_know",
]);

export function isValidCalendarIsoDate(val) {
  if (!isValidIsoDate(val)) return false;
  const [y, m, d] = val.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function shouldShowFertilityOnboarding(profile) {
  if (!profile) return true;
  if (profile.fertility_onboarding_completed === true) return false;
  if (profile.fertility_onboarding_deferred_at) return false;
  return true;
}

function parseOptionalCycleDays(raw, fieldLabel) {
  if (raw === undefined || raw === null || raw === "") {
    return { ok: true, value: null };
  }
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 14 || num > 90) {
    return {
      ok: false,
      message: `${fieldLabel} must be a whole number between 14 and 90 days.`,
    };
  }
  return { ok: true, value: num };
}

function parseOptionalBool(raw) {
  if (raw === undefined || raw === null || raw === "") return null;
  if (typeof raw === "boolean") return raw;
  return null;
}

export function validateFertilityProfilePayload(body, todayIso = new Date().toISOString().slice(0, 10)) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, message: "Invalid fertility profile payload." };
  }

  let fertility_goal = null;
  if (body.fertility_goal !== undefined && body.fertility_goal !== null && body.fertility_goal !== "") {
    if (!ALLOWED_FERTILITY_GOALS.has(body.fertility_goal)) {
      return { ok: false, message: "Invalid fertility goal selection." };
    }
    fertility_goal = body.fertility_goal;
  }

  let last_period_start = null;
  if (body.last_period_start !== undefined && body.last_period_start !== null && body.last_period_start !== "") {
    if (!isValidCalendarIsoDate(body.last_period_start)) {
      return { ok: false, message: "Last period start must be a valid calendar date (YYYY-MM-DD)." };
    }
    if (todayIso && body.last_period_start > todayIso) {
      return { ok: false, message: "Last period start date cannot be in the future." };
    }
    last_period_start = body.last_period_start;
  }

  const usualRes = parseOptionalCycleDays(body.usual_cycle_length, "Usual cycle length");
  if (!usualRes.ok) return usualRes;

  const shortRes = parseOptionalCycleDays(body.shortest_cycle_length, "Shortest cycle length");
  if (!shortRes.ok) return shortRes;

  const longRes = parseOptionalCycleDays(body.longest_cycle_length, "Longest cycle length");
  if (!longRes.ok) return longRes;

  if (
    shortRes.value !== null &&
    longRes.value !== null &&
    longRes.value < shortRes.value
  ) {
    return {
      ok: false,
      message: "Longest cycle length cannot be shorter than shortest cycle length.",
    };
  }

  let cycle_regularity = null;
  if (body.cycle_regularity !== undefined && body.cycle_regularity !== null && body.cycle_regularity !== "") {
    if (!ALLOWED_CYCLE_REGULARITY.has(body.cycle_regularity)) {
      return { ok: false, message: "Invalid cycle regularity selection." };
    }
    cycle_regularity = body.cycle_regularity;
  }

  let usual_period_duration = null;
  if (body.usual_period_duration !== undefined && body.usual_period_duration !== null && body.usual_period_duration !== "") {
    if (!ALLOWED_PERIOD_DURATIONS.has(body.usual_period_duration)) {
      return { ok: false, message: "Invalid period duration selection." };
    }
    usual_period_duration = body.usual_period_duration;
  }

  return {
    ok: true,
    value: {
      fertility_goal,
      last_period_start,
      usual_cycle_length: usualRes.value,
      shortest_cycle_length: shortRes.value,
      longest_cycle_length: longRes.value,
      cycle_regularity,
      usual_period_duration,
      tracks_ovulation_tests: parseOptionalBool(body.tracks_ovulation_tests),
      tracks_basal_temperature: parseOptionalBool(body.tracks_basal_temperature),
      tracks_cervical_mucus: parseOptionalBool(body.tracks_cervical_mucus),
      tracks_symptoms: parseOptionalBool(body.tracks_symptoms),
      fertility_onboarding_version: 1,
    },
  };
}
