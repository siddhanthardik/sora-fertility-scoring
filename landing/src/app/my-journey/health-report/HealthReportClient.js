"use client";

import { useState } from "react";
import { AlertBanner, JourneyPageHeader } from "@/components/journey/JourneyPrimitives";
import HealthReportBuilder from "@/components/journey/HealthReportBuilder";
import HealthReportPreview from "@/components/journey/HealthReportPreview";

const ALL_SECTIONS = [
  "assessments",
  "cycles",
  "journal",
  "medications",
  "documents",
  "appointments",
];

export default function HealthReportClient({ initialReport }) {
  const [report, setReport] = useState(initialReport);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [selectedSections, setSelectedSections] = useState(ALL_SECTIONS);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const toggleSection = (secId) => {
    setSelectedSections((prev) =>
      prev.includes(secId) ? prev.filter((s) => s !== secId) : [...prev, secId]
    );
  };

  const handleRefresh = async () => {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams();
      if (fromDate) qs.set("from", fromDate);
      if (toDate) qs.set("to", toDate);
      qs.set("sections", selectedSections.join(","));
      const res = await fetch(`/api/my-journey/health-report?${qs.toString()}`);
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Unable to update health report.");
      }
      setReport(data.report);
    } catch (err) {
      setError(err.message || "Unable to update health report.");
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadJson = () => {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sora-health-report-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: "grid", gap: "20px" }}>
      <JourneyPageHeader
        title="My Health Report"
        subtitle="A consolidated, clinician-ready summary built strictly from your recorded SORA logs and saved assessments."
        breadcrumbs={[
          { label: "Today", href: "/my-journey" },
          { label: "Assessments & Reports", href: "/my-journey/assessments" },
          { label: "My Health Report" },
        ]}
      />

      {error && <AlertBanner type="error" message={error} />}

      <HealthReportBuilder
        fromDate={fromDate}
        toDate={toDate}
        selectedSections={selectedSections}
        onFromDateChange={setFromDate}
        onToDateChange={setToDate}
        onToggleSection={toggleSection}
        onRefresh={handleRefresh}
        onDownloadJson={handleDownloadJson}
        loading={loading}
      />

      <HealthReportPreview report={report} />
    </div>
  );
}
