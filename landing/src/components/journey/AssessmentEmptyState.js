"use client";

import { ClipboardCheck } from "lucide-react";

export default function AssessmentEmptyState({
  title = "No assessments completed yet",
  description = "Complete a guided Fertility or PCOS Assessment above to save your private result snapshot and track changes over time.",
  action,
}) {
  return (
    <div
      style={{
        textAlign: "center",
        padding: "32px 20px",
        borderRadius: "14px",
        background: "#FAF7F2",
        border: "1px dashed #D8CEBE",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "10px",
      }}
    >
      <div
        style={{
          width: "46px",
          height: "46px",
          borderRadius: "50%",
          background: "#F8ECEE",
          color: "#B85D6F",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <ClipboardCheck size={22} aria-hidden="true" />
      </div>
      <h3 style={{ margin: 0, fontFamily: "var(--font-display, Georgia, serif)", fontSize: "1.1rem", color: "#3C1628" }}>
        {title}
      </h3>
      <p style={{ margin: 0, maxWidth: "460px", fontSize: "0.86rem", color: "#5C5658", lineHeight: 1.55 }}>
        {description}
      </p>
      {action && <div style={{ marginTop: "6px" }}>{action}</div>}
    </div>
  );
}
