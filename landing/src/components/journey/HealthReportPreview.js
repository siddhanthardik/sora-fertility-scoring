"use client";

import { ShieldCheck } from "lucide-react";
import { formatDisplayDate } from "@/lib/journey/analytics";

export default function HealthReportPreview({ report }) {
  if (!report) return null;

  const included = new Set(report.includedSections || []);
  const generatedLabel = report.generatedAt
    ? new Date(report.generatedAt).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "—";

  const sectionCard = (title, content) => (
    <section
      style={{
        padding: "16px 18px",
        borderRadius: "12px",
        background: "#FAF7F2",
        border: "1px solid #EFE7DE",
        display: "grid",
        gap: "8px",
      }}
    >
      <h3 style={{ margin: 0, fontFamily: "var(--font-display, Georgia, serif)", fontSize: "1.06rem", color: "#3C1628" }}>
        {title}
      </h3>
      {content}
    </section>
  );

  return (
    <article
      aria-label="Health Report Preview"
      style={{
        background: "#FFFFFF",
        border: "1px solid #E9E2D9",
        borderRadius: "18px",
        padding: "26px",
        display: "grid",
        gap: "18px",
      }}
    >
      <header style={{ borderBottom: "1px solid #EFE7DE", paddingBottom: "14px", display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", flexWrap: "wrap" }}>
        <div>
          <span style={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "#B85D6F" }}>
            SORA Personal Health Report
          </span>
          <h2 style={{ margin: "4px 0 2px", fontFamily: "var(--font-display, Georgia, serif)", fontSize: "1.4rem", color: "#3C1628" }}>
            {report.profileSummary?.displayName || "Personal Reproductive Health Summary"}
          </h2>
          <p style={{ margin: 0, fontSize: "0.8rem", color: "#5C5658" }}>
            Generated: {generatedLabel}
            {report.dateRange?.fromDate || report.dateRange?.toDate
              ? ` • Range: ${
                  report.dateRange.fromDate ? formatDisplayDate(report.dateRange.fromDate) : "Start"
                } to ${
                  report.dateRange.toDate ? formatDisplayDate(report.dateRange.toDate) : "Present"
                }`
              : " • All recorded dates"}
          </p>
        </div>
      </header>

      {included.has("assessments") &&
        sectionCard(
          "Fertility & PCOS Assessments",
          report.fertilityAssessments.length === 0 && report.pcosAssessments.length === 0 ? (
            <p style={{ margin: 0, fontSize: "0.84rem", color: "#7D7075" }}>No records available.</p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "0.86rem", color: "#3C1628", lineHeight: 1.6 }}>
              {[...report.fertilityAssessments, ...report.pcosAssessments].map((a) => (
                <li key={a.id}>
                  <strong>{a.assessment_type === "pcos" ? "PCOS Assessment" : "Fertility Assessment"}</strong>{" "}
                  ({formatDisplayDate(String(a.completed_at || "").slice(0, 10))}, v{a.assessment_version}): {a.result_summary}
                </li>
              ))}
            </ul>
          )
        )}

      {included.has("cycles") &&
        sectionCard(
          `Menstrual & Cycle History (${report.cycles.length})`,
          report.cycles.length === 0 ? (
            <p style={{ margin: 0, fontSize: "0.84rem", color: "#7D7075" }}>No records available.</p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "0.86rem", color: "#3C1628", lineHeight: 1.6 }}>
              {report.cycles.map((c) => (
                <li key={c.id}>
                  <strong>{formatDisplayDate(c.period_start)}</strong>
                  {c.period_end ? ` – ${formatDisplayDate(c.period_end)}` : ""}
                  {c.flow_intensity ? ` • Flow: ${c.flow_intensity}` : ""}
                  {c.notes ? ` — ${c.notes}` : ""}
                </li>
              ))}
            </ul>
          )
        )}

      {included.has("journal") &&
        sectionCard(
          `Journal & Symptom Observations (${report.journal.length})`,
          report.journal.length === 0 ? (
            <p style={{ margin: 0, fontSize: "0.84rem", color: "#7D7075" }}>No records available.</p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "0.86rem", color: "#3C1628", lineHeight: 1.6 }}>
              {report.journal.map((j) => (
                <li key={j.id}>
                  <strong>{formatDisplayDate(j.entry_date)}</strong>
                  {j.mood ? ` • Mood: ${j.mood}` : ""}
                  {j.energy_level ? ` • Energy: ${j.energy_level}/5` : ""}
                  {Array.isArray(j.symptoms) && j.symptoms.length > 0 ? ` • ${j.symptoms.join(", ")}` : ""}
                </li>
              ))}
            </ul>
          )
        )}

      {included.has("medications") &&
        sectionCard(
          `Medications & Supplements (${report.medications.length})`,
          report.medications.length === 0 ? (
            <p style={{ margin: 0, fontSize: "0.84rem", color: "#7D7075" }}>No records available.</p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "0.86rem", color: "#3C1628", lineHeight: 1.6 }}>
              {report.medications.map((m) => (
                <li key={m.id}>
                  <strong>{m.medication_name}</strong> ({m.status})
                  {m.dosage_text ? ` • ${m.dosage_text}` : ""}
                  {m.start_date ? ` • Started ${formatDisplayDate(m.start_date)}` : ""}
                </li>
              ))}
            </ul>
          )
        )}

      {included.has("documents") &&
        sectionCard(
          `Health Documents (${report.documents.length})`,
          report.documents.length === 0 ? (
            <p style={{ margin: 0, fontSize: "0.84rem", color: "#7D7075" }}>No records available.</p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "0.86rem", color: "#3C1628", lineHeight: 1.6 }}>
              {report.documents.map((d) => (
                <li key={d.id}>
                  <strong>{d.file_name}</strong> ({String(d.document_type || "").replace(/_/g, " ")})
                  {d.document_date ? ` • ${formatDisplayDate(d.document_date)}` : ""}
                </li>
              ))}
            </ul>
          )
        )}

      {included.has("appointments") &&
        sectionCard(
          `Appointment History (${report.appointments.length})`,
          report.appointments.length === 0 ? (
            <p style={{ margin: 0, fontSize: "0.84rem", color: "#7D7075" }}>No records available.</p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "0.86rem", color: "#3C1628", lineHeight: 1.6 }}>
              {report.appointments.map((a) => (
                <li key={a.id}>
                  <strong>{a.doctor_or_clinic}</strong> ({a.status}) •{" "}
                  {formatDisplayDate(String(a.appointment_at || "").slice(0, 10))}
                </li>
              ))}
            </ul>
          )
        )}

      <footer
        style={{
          padding: "12px 14px",
          borderRadius: "10px",
          background: "#FAF7F2",
          border: "1px solid #E9E2D9",
          fontSize: "0.78rem",
          color: "#5C5658",
          display: "flex",
          alignItems: "center",
          gap: "8px",
        }}
      >
        <ShieldCheck size={15} color="#5E7C6B" style={{ flexShrink: 0 }} aria-hidden="true" />
        <span>{report.disclaimer}</span>
      </footer>
    </article>
  );
}
