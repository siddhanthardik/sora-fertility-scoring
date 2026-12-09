"use client";

import Link from "next/link";
import { ArrowRight, Printer, ShieldCheck, Stethoscope } from "lucide-react";

export default function AssessmentResultSummary({ record, onClose }) {
  if (!record) return null;

  const isPcos = record.assessment_type === "pcos";
  const snap = record.result_snapshot || {};
  const completedLabel = record.completed_at
    ? new Date(record.completed_at).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "—";

  const observations = isPcos
    ? Array.isArray(snap.contributingFactors)
      ? snap.contributingFactors
      : []
    : Array.isArray(snap.flaggedFactors)
    ? snap.flaggedFactors.map((f) => (typeof f === "string" ? f : f.label || f.factor || JSON.stringify(f)))
    : Array.isArray(snap.triggers)
    ? snap.triggers
    : [];

  const nextSteps = isPcos
    ? Array.isArray(snap.actionPlan)
      ? snap.actionPlan.map((a) => `${a.week}: ${a.task}`)
      : []
    : snap.recommendation
    ? [snap.recommendation]
    : [];

  const discussionTopics = isPcos
    ? Array.isArray(snap.suggestedTests)
      ? snap.suggestedTests
      : []
    : [
        "Cycle regularity and ovulation timing",
        "Personal medical & reproductive history",
        "Whether baseline hormone or ovarian reserve testing is appropriate",
      ];

  return (
    <div style={{ display: "grid", gap: "16px", fontSize: "0.88rem", color: "#242124" }}>
      <div
        style={{
          padding: "14px 16px",
          borderRadius: "12px",
          background: isPcos ? "#EDF2EE" : "#F8ECEE",
          border: `1px solid ${isPcos ? "#C6D8CC" : "#E8C9CF"}`,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "6px" }}>
          <span style={{ fontSize: "0.74rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: isPcos ? "#436150" : "#9C4355" }}>
            {isPcos ? "PCOS Screening & Educational Insight" : "Fertility Educational Insight"}
          </span>
          <span style={{ fontSize: "0.74rem", color: "#5C5658", fontWeight: 600 }}>
            {completedLabel} • Version {record.assessment_version || "1.0"}
          </span>
        </div>
        <div style={{ fontFamily: "var(--font-display, Georgia, serif)", fontSize: "1.2rem", fontWeight: 700, color: "#3C1628" }}>
          {record.result_summary}
        </div>
      </div>

      {/* Explanation */}
      <div style={{ lineHeight: 1.6, color: "#4A4346" }}>
        {isPcos
          ? snap.dominantPatternText || snap.fertilityImpact || "Review these screening observations with a qualified clinician."
          : snap.detailedMeaning || snap.recommendation || "This educational summary highlights factors from your questionnaire to support clinical conversations."}
      </div>

      {/* Observations */}
      {observations.length > 0 && (
        <div style={{ padding: "12px 14px", borderRadius: "12px", background: "#FAF7F2", border: "1px solid #EFE7DE" }}>
          <strong style={{ color: "#3C1628", display: "block", marginBottom: "6px" }}>
            Relevant Observations
          </strong>
          <ul style={{ margin: 0, paddingLeft: "18px", color: "#5C5658", lineHeight: 1.55 }}>
            {observations.map((obs, i) => (
              <li key={`${obs}-${i}`}>{obs}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Next Steps */}
      {nextSteps.length > 0 && (
        <div style={{ padding: "12px 14px", borderRadius: "12px", background: "#FAF7F2", border: "1px solid #EFE7DE" }}>
          <strong style={{ color: "#3C1628", display: "block", marginBottom: "6px" }}>
            Suggested Next Steps
          </strong>
          <ul style={{ margin: 0, paddingLeft: "18px", color: "#5C5658", lineHeight: 1.55 }}>
            {nextSteps.map((step, i) => (
              <li key={`${step}-${i}`}>{step}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Doctor Discussion Topics */}
      <div style={{ padding: "12px 14px", borderRadius: "12px", background: "#FFFFFF", border: "1px solid #E9E2D9" }}>
        <strong style={{ color: "#3C1628", display: "flex", alignItems: "center", gap: "6px", marginBottom: "6px" }}>
          <Stethoscope size={15} color="#B85D6F" aria-hidden="true" />
          Topics to Discuss With Your Clinician
        </strong>
        <ul style={{ margin: 0, paddingLeft: "18px", color: "#5C5658", lineHeight: 1.55 }}>
          {discussionTopics.map((topic) => (
            <li key={topic}>{topic}</li>
          ))}
        </ul>
      </div>

      {/* Explicit Non-Diagnostic Disclaimer */}
      <div
        style={{
          padding: "10px 12px",
          borderRadius: "10px",
          background: "#FAF7F2",
          border: "1px solid #E9E2D9",
          fontSize: "0.78rem",
          color: "#5C5658",
          display: "flex",
          alignItems: "flex-start",
          gap: "8px",
        }}
      >
        <ShieldCheck size={15} color="#5E7C6B" style={{ flexShrink: 0, marginTop: "2px" }} aria-hidden="true" />
        <span>
          {isPcos
            ? "Screening & educational information only: this assessment cannot confirm or exclude PCOS. Clinical evaluation by a qualified healthcare professional is required."
            : "Educational insights only: a questionnaire cannot establish whether you are fertile or infertile and is not a medical diagnosis."}
        </span>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "10px", paddingTop: "6px" }}>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => window.print()}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 14px",
              borderRadius: "9px",
              border: "1px solid #D6CCC0",
              background: "#FFFFFF",
              color: "#3C1628",
              fontWeight: 600,
              fontSize: "0.82rem",
              cursor: "pointer",
            }}
          >
            <Printer size={14} aria-hidden="true" /> Print Report
          </button>
          <Link
            href="/my-journey/health-report"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 14px",
              borderRadius: "9px",
              border: "1px solid #D6CCC0",
              background: "#FAF7F2",
              color: "#3C1628",
              fontWeight: 600,
              fontSize: "0.82rem",
              textDecoration: "none",
            }}
          >
            Full Health Report <ArrowRight size={13} />
          </Link>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: "8px 16px",
              borderRadius: "9px",
              border: "none",
              background: "#3C1628",
              color: "#FFFFFF",
              fontWeight: 600,
              fontSize: "0.82rem",
              cursor: "pointer",
            }}
          >
            Close
          </button>
        )}
      </div>
    </div>
  );
}
