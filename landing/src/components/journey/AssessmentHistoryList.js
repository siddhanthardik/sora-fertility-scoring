"use client";

import { Eye, RotateCcw } from "lucide-react";
import AssessmentEmptyState from "@/components/journey/AssessmentEmptyState";
import { areAssessmentVersionsCompatible } from "@/lib/journey/assessments";

export default function AssessmentHistoryList({
  results = [],
  filter = "all",
  onFilterChange,
  onViewResult,
  onRetake,
}) {
  const filtered = results.filter((r) =>
    filter === "all" ? true : r.assessment_type === filter
  );

  // Check if multiple results exist with incompatible versions
  const hasIncompatibleVersions =
    filtered.length >= 2 &&
    filtered.some((item, idx) =>
      idx > 0 &&
      item.assessment_type === filtered[0].assessment_type &&
      !areAssessmentVersionsCompatible(item, filtered[0])
    );

  return (
    <section
      aria-label="My Assessment History"
      style={{
        background: "#FFFFFF",
        border: "1px solid #E9E2D9",
        borderRadius: "18px",
        padding: "22px",
        display: "flex",
        flexDirection: "column",
        gap: "16px",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
        <div>
          <h2
            style={{
              margin: 0,
              fontFamily: "var(--font-display, Georgia, serif)",
              fontSize: "1.2rem",
              color: "#3C1628",
            }}
          >
            My Assessment History ({filtered.length})
          </h2>
          <p style={{ margin: "2px 0 0", fontSize: "0.82rem", color: "#5C5658" }}>
            Chronological record of your saved Fertility and PCOS assessment snapshots.
          </p>
        </div>

        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }} role="group" aria-label="Filter assessment history">
          {[
            { id: "all", label: "All assessments" },
            { id: "fertility", label: "Fertility" },
            { id: "pcos", label: "PCOS" },
          ].map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onFilterChange?.(tab.id)}
                aria-pressed={active}
                style={{
                  padding: "6px 12px",
                  borderRadius: "999px",
                  border: active ? "1px solid #B85D6F" : "1px solid #E9E2D9",
                  background: active ? "#F8ECEE" : "#FAF7F2",
                  color: "#3C1628",
                  fontSize: "0.78rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {hasIncompatibleVersions && (
        <div style={{ padding: "10px 12px", borderRadius: "10px", background: "#FAF7F2", border: "1px solid #E9E2D9", fontSize: "0.78rem", color: "#5C5658" }}>
          Note: Results from different assessment versions use updated scoring criteria and cannot be directly compared numerically.
        </div>
      )}

      {filtered.length === 0 ? (
        <AssessmentEmptyState />
      ) : (
        <div style={{ display: "grid", gap: "10px" }}>
          {filtered.map((item) => {
            const isPcos = item.assessment_type === "pcos";
            const dateLabel = item.completed_at
              ? new Date(item.completed_at).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })
              : "—";

            return (
              <div
                key={item.id}
                style={{
                  padding: "14px 16px",
                  borderRadius: "12px",
                  background: "#FAF7F2",
                  border: "1px solid #EFE7DE",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "14px",
                  flexWrap: "wrap",
                }}
              >
                <div style={{ display: "grid", gap: "4px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <strong style={{ color: "#3C1628", fontSize: "0.95rem" }}>
                      {isPcos ? "PCOS Assessment" : "Fertility Assessment"}
                    </strong>
                    <span
                      style={{
                        fontSize: "0.7rem",
                        fontWeight: 700,
                        padding: "2px 8px",
                        borderRadius: "999px",
                        background: isPcos ? "#EDF2EE" : "#F8ECEE",
                        color: isPcos ? "#436150" : "#9C4355",
                      }}
                    >
                      v{item.assessment_version || "1.0"}
                    </span>
                    <span style={{ fontSize: "0.78rem", color: "#7D7075" }}>{dateLabel}</span>
                  </div>
                  <div style={{ fontSize: "0.86rem", color: "#4A4346" }}>
                    {item.result_summary}
                  </div>
                </div>

                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    onClick={() => onViewResult?.(item)}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                      padding: "7px 12px",
                      borderRadius: "9px",
                      border: "1px solid #D6CCC0",
                      background: "#FFFFFF",
                      color: "#3C1628",
                      fontSize: "0.8rem",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    <Eye size={14} aria-hidden="true" /> View Result
                  </button>
                  <button
                    type="button"
                    onClick={() => onRetake?.(item.assessment_type)}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                      padding: "7px 12px",
                      borderRadius: "9px",
                      border: "1px solid #E8C9CF",
                      background: "#F8ECEE",
                      color: "#9C4355",
                      fontSize: "0.8rem",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    <RotateCcw size={13} aria-hidden="true" /> Retake
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
