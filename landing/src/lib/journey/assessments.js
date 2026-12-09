export const ASSESSMENT_VERSIONS = {
  fertility: "1.0",
  pcos: "1.0",
};

export const ALLOWED_ASSESSMENT_TYPES = new Set(["fertility", "pcos"]);

export function summarizeAssessmentResult(type, snapshot = {}) {
  if (type === "pcos") {
    const cat = snapshot.category || "PCOS Screening Completed";
    const dominant = snapshot.dominantPatternText
      ? String(snapshot.dominantPatternText).split(":")[0]
      : "";
    return dominant ? `${cat} — ${dominant}` : cat;
  }

  const catMap = {
    low: "Low Concern Profile",
    moderate: "Moderate Consideration Profile",
    high: "Priority Clinical Review Suggested",
  };
  const catLabel = catMap[snapshot.category] || snapshot.category || "Fertility Review Completed";
  const red = Number(snapshot.redCount || 0);
  const amber = Number(snapshot.amberCount || 0);
  if (red > 0 || amber > 0) {
    return `${catLabel} (${red} priority, ${amber} moderate factor${amber === 1 ? "" : "s"})`;
  }
  return catLabel;
}

export function areAssessmentVersionsCompatible(a, b) {
  if (!a || !b) return false;
  if (a.assessment_type !== b.assessment_type) return false;
  const majorA = String(a.assessment_version || "1.0").split(".")[0];
  const majorB = String(b.assessment_version || "1.0").split(".")[0];
  return majorA === majorB;
}

export function validateAssessmentSavePayload(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, message: "Invalid assessment payload." };
  }

  const assessment_type =
    typeof body.assessment_type === "string" ? body.assessment_type.trim().toLowerCase() : "";
  if (!ALLOWED_ASSESSMENT_TYPES.has(assessment_type)) {
    return { ok: false, message: "Assessment type must be 'fertility' or 'pcos'." };
  }

  const assessment_version =
    typeof body.assessment_version === "string" && body.assessment_version.trim()
      ? body.assessment_version.trim().slice(0, 20)
      : ASSESSMENT_VERSIONS[assessment_type];

  const answers =
    body.answers && typeof body.answers === "object" && !Array.isArray(body.answers)
      ? body.answers
      : null;
  if (!answers) {
    return { ok: false, message: "Assessment answers object is required." };
  }

  const result_snapshot =
    body.result_snapshot &&
    typeof body.result_snapshot === "object" &&
    !Array.isArray(body.result_snapshot)
      ? body.result_snapshot
      : null;
  if (!result_snapshot) {
    return { ok: false, message: "Assessment result snapshot is required." };
  }

  const rawSummary =
    typeof body.result_summary === "string" && body.result_summary.trim()
      ? body.result_summary.trim()
      : summarizeAssessmentResult(assessment_type, result_snapshot);

  const submission_key =
    typeof body.submission_key === "string" && body.submission_key.trim()
      ? body.submission_key.trim().slice(0, 120)
      : null;

  const completed_at =
    typeof body.completed_at === "string" && !Number.isNaN(Date.parse(body.completed_at))
      ? new Date(body.completed_at).toISOString()
      : new Date().toISOString();

  return {
    ok: true,
    value: {
      assessment_type,
      assessment_version,
      submission_key,
      answers,
      result_snapshot,
      result_summary: rawSummary.slice(0, 500),
      completed_at,
    },
  };
}

function inDateRange(isoDate, fromDate, toDate) {
  if (!isoDate) return false;
  const d = String(isoDate).slice(0, 10);
  if (fromDate && d < fromDate) return false;
  if (toDate && d > toDate) return false;
  return true;
}

export function buildConsolidatedHealthReport({
  profile = null,
  assessments = [],
  cycles = [],
  journal = [],
  medications = [],
  documents = [],
  appointments = [],
  fromDate = "",
  toDate = "",
  sections = [
    "assessments",
    "cycles",
    "journal",
    "medications",
    "documents",
    "appointments",
  ],
  generatedAt = new Date().toISOString(),
} = {}) {
  const included = new Set(Array.isArray(sections) ? sections : []);

  const filteredAssessments = included.has("assessments")
    ? assessments.filter((a) => inDateRange(a.completed_at, fromDate, toDate))
    : [];
  const filteredCycles = included.has("cycles")
    ? cycles.filter((c) => inDateRange(c.period_start, fromDate, toDate))
    : [];
  const filteredJournal = included.has("journal")
    ? journal.filter((j) => inDateRange(j.entry_date, fromDate, toDate))
    : [];
  const filteredMedications = included.has("medications")
    ? medications.filter((m) => inDateRange(m.start_date, fromDate, toDate))
    : [];
  const filteredDocuments = included.has("documents")
    ? documents.filter((d) => inDateRange(d.document_date || d.created_at, fromDate, toDate))
    : [];
  const filteredAppointments = included.has("appointments")
    ? appointments.filter((a) => inDateRange(a.appointment_at, fromDate, toDate))
    : [];

  return {
    generatedAt,
    dateRange: { fromDate: fromDate || null, toDate: toDate || null },
    includedSections: Array.from(included),
    profileSummary: profile
      ? {
          displayName: profile.display_name || null,
          fertilityGoal: profile.fertility_goal || null,
          usualCycleLength: profile.usual_cycle_length || null,
          cycleRegularity: profile.cycle_regularity || null,
        }
      : null,
    fertilityAssessments: filteredAssessments.filter((a) => a.assessment_type === "fertility"),
    pcosAssessments: filteredAssessments.filter((a) => a.assessment_type === "pcos"),
    cycles: filteredCycles,
    journal: filteredJournal,
    medications: filteredMedications,
    documents: filteredDocuments,
    appointments: filteredAppointments,
    disclaimer:
      "This personal health report compiles your self-recorded logs and educational assessment snapshots. It is not a medical diagnosis and should be reviewed with a qualified healthcare clinician.",
  };
}
