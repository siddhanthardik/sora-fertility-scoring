"use client";

import { Download, Printer, RefreshCw } from "lucide-react";

const SECTION_OPTIONS = [
  { id: "assessments", label: "Fertility & PCOS Assessments" },
  { id: "cycles", label: "Menstrual & Cycle History" },
  { id: "journal", label: "Journal & Symptom Observations" },
  { id: "medications", label: "Medications & Supplements" },
  { id: "documents", label: "Health Documents" },
  { id: "appointments", label: "Appointment History" },
];

export default function HealthReportBuilder({
  fromDate,
  toDate,
  selectedSections,
  onFromDateChange,
  onToDateChange,
  onToggleSection,
  onRefresh,
  onDownloadJson,
  loading,
}) {
  return (
    <section
      aria-label="Configure Health Report"
      style={{
        background: "#FFFFFF",
        border: "1px solid #E9E2D9",
        borderRadius: "16px",
        padding: "20px",
        display: "grid",
        gap: "16px",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
        <div>
          <h2 style={{ margin: 0, fontFamily: "var(--font-display, Georgia, serif)", fontSize: "1.15rem", color: "#3C1628" }}>
            Customise Your Health Report
          </h2>
          <p style={{ margin: "3px 0 0", fontSize: "0.82rem", color: "#5C5658" }}>
            Select a date range and sections to compile from your recorded SORA data.
          </p>
        </div>

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 14px",
              borderRadius: "9px",
              border: "1px solid #D6CCC0",
              background: "#FAF7F2",
              color: "#3C1628",
              fontSize: "0.82rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <RefreshCw size={14} aria-hidden="true" />
            {loading ? "Updating..." : "Update Preview"}
          </button>
          <button
            type="button"
            onClick={onDownloadJson}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 14px",
              borderRadius: "9px",
              border: "1px solid #D6CCC0",
              background: "#FFFFFF",
              color: "#3C1628",
              fontSize: "0.82rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <Download size={14} aria-hidden="true" /> Download JSON
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 16px",
              borderRadius: "9px",
              border: "none",
              background: "#3C1628",
              color: "#FFFFFF",
              fontSize: "0.82rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <Printer size={14} aria-hidden="true" /> Print / Save PDF
          </button>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "12px" }}>
        <div>
          <label htmlFor="report-from" style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, color: "#5C5658", marginBottom: "5px" }}>
            From Date (Optional)
          </label>
          <input
            id="report-from"
            type="date"
            value={fromDate}
            onChange={(e) => onFromDateChange(e.target.value)}
            style={{ width: "100%", padding: "9px 11px", borderRadius: "9px", border: "1px solid #D6CCC0", fontSize: "0.86rem", boxSizing: "border-box" }}
          />
        </div>
        <div>
          <label htmlFor="report-to" style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, color: "#5C5658", marginBottom: "5px" }}>
            To Date (Optional)
          </label>
          <input
            id="report-to"
            type="date"
            value={toDate}
            onChange={(e) => onToDateChange(e.target.value)}
            style={{ width: "100%", padding: "9px 11px", borderRadius: "9px", border: "1px solid #D6CCC0", fontSize: "0.86rem", boxSizing: "border-box" }}
          />
        </div>
      </div>

      <div>
        <div style={{ fontSize: "0.78rem", fontWeight: 600, color: "#5C5658", marginBottom: "8px" }}>
          Included Sections
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
          {SECTION_OPTIONS.map((sec) => {
            const checked = selectedSections.includes(sec.id);
            return (
              <label
                key={sec.id}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "6px 12px",
                  borderRadius: "999px",
                  border: checked ? "1px solid #B85D6F" : "1px solid #E9E2D9",
                  background: checked ? "#F8ECEE" : "#FAF7F2",
                  color: "#3C1628",
                  fontSize: "0.8rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleSection(sec.id)}
                />
                {sec.label}
              </label>
            );
          })}
        </div>
      </div>
    </section>
  );
}
