"use client";

import { useEffect, useState } from "react";
import SuperadminShell from "@/components/SuperadminShell";

export default function SuperadminAssessmentAnalyticsPage() {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch("/api/superadmin/operations/assessments");
        const data = await res.json().catch(() => ({}));
        if (!active) return;
        if (!res.ok || !data.success) setError(data.message || "Failed to load assessment analytics.");
        else setAnalytics(data.analytics);
      } catch {
        if (active) setError("Network error while loading assessment analytics.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, []);

  return (
    <SuperadminShell
      title="Fertility Assessment Analytics"
      subtitle="De-identified, aggregated assessment trends. Individual health answers and PCOS records are never exposed."
    >
      {error && <div style={{ background: "#FCE8E6", color: "#9E2A2B", padding: "12px 16px", borderRadius: "10px", marginBottom: "16px" }}>{error}</div>}
      {loading ? (
        <div style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "36px", textAlign: "center" }}>Loading assessment analytics...</div>
      ) : analytics && (
        <div style={{ display: "grid", gap: "18px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "14px" }}>
            <div style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "12px", padding: "16px" }}>
              <div style={{ fontSize: "0.78rem", color: "#6E5D63" }}>Stored Clinic Assessments</div>
              <div style={{ fontSize: "1.4rem", fontWeight: 700, color: "#3C1628", marginTop: "4px" }}>
                {analytics.totalAssessmentsDb > 0 ? analytics.totalAssessmentsDb : "Data unavailable"}
              </div>
            </div>
            <div style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "12px", padding: "16px" }}>
              <div style={{ fontSize: "0.78rem", color: "#6E5D63" }}>Tool Completions (Events)</div>
              <div style={{ fontSize: "1.4rem", fontWeight: 700, color: "#3C1628", marginTop: "4px" }}>
                {analytics.totalToolCompletionsEvents}
              </div>
            </div>
            <div style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "12px", padding: "16px" }}>
              <div style={{ fontSize: "0.78rem", color: "#6E5D63" }}>Explicit Consultation Requests</div>
              <div style={{ fontSize: "1.4rem", fontWeight: 700, color: "#3C1628", marginTop: "4px" }}>
                {analytics.explicitConsultationRequests}
              </div>
            </div>
            <div style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "12px", padding: "16px" }}>
              <div style={{ fontSize: "0.78rem", color: "#6E5D63" }}>Assessment-to-Consultation Rate</div>
              <div style={{ fontSize: "1.2rem", fontWeight: 700, color: "#3C1628", marginTop: "4px" }}>
                {analytics.conversionRatePercent !== null ? `${analytics.conversionRatePercent}%` : "Data unavailable"}
              </div>
            </div>
          </div>

          <section style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "20px" }}>
            <h2 style={{ margin: "0 0 10px", fontSize: "1.05rem", color: "#3C1628" }}>
              Result Category Distribution (Minimum Group Threshold: {analytics.minGroupThreshold})
            </h2>
            {!analytics.riskDistribution ? (
              <p style={{ margin: 0, color: "#6E5D63" }}>
                Data unavailable — fewer than {analytics.minGroupThreshold} stored assessment records exist in staging.
              </p>
            ) : (
              <div style={{ display: "grid", gap: "8px" }}>
                {analytics.riskDistribution.map((r) => (
                  <div key={r.band} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid #F1EAE4" }}>
                    <span>{r.band}</span>
                    <strong>{r.suppressed ? "< 3 (suppressed for privacy)" : r.count}</strong>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "20px" }}>
            <h2 style={{ margin: "0 0 10px", fontSize: "1.05rem", color: "#3C1628" }}>Assessment &amp; Tool Types</h2>
            {analytics.assessmentTypes.length === 0 ? (
              <p style={{ margin: 0, color: "#6E5D63" }}>Data unavailable</p>
            ) : (
              <div style={{ display: "grid", gap: "8px" }}>
                {analytics.assessmentTypes.map((t) => (
                  <div key={t.type} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid #F1EAE4" }}>
                    <span>{t.type}</span>
                    <strong>{t.count}</strong>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "20px" }}>
            <h2 style={{ margin: "0 0 10px", fontSize: "1.05rem", color: "#3C1628" }}>Monthly Volume</h2>
            {analytics.monthlyVolume.length === 0 ? (
              <p style={{ margin: 0, color: "#6E5D63" }}>Data unavailable</p>
            ) : (
              <div style={{ display: "grid", gap: "8px" }}>
                {analytics.monthlyVolume.map((m) => (
                  <div key={m.month} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid #F1EAE4" }}>
                    <span>{m.month}</span>
                    <strong>{m.count}</strong>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </SuperadminShell>
  );
}
