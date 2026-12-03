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
