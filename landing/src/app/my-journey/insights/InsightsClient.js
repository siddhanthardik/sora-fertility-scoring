"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, ClipboardCheck, ShieldCheck, Stethoscope } from "lucide-react";
import { computeCycleAnalytics } from "@/lib/journey/analytics";
import { JourneyPageHeader, JourneyStatCard } from "@/components/journey/JourneyPrimitives";
import CycleLengthChart from "@/components/journey/CycleLengthChart";
import DailyInsightsCharts from "@/components/journey/DailyInsightsCharts";
import styles from "../journey.module.css";

export default function InsightsClient({
  todayIso,
  profile,
  cycles = [],
  journal = [],
  assessments = [],
}) {
  const cycleAnalytics = useMemo(
    () => computeCycleAnalytics(cycles, todayIso, journal, profile),
    [cycles, todayIso, journal, profile]
  );

  const latestFertility = assessments.find((a) => a.assessment_type === "fertility") || null;
  const latestPcos = assessments.find((a) => a.assessment_type === "pcos") || null;

  const discussionQuestions = [
    cycleAnalytics.regularityLabel === "Irregular" ||
    profile?.cycle_regularity === "frequently_irregular"
      ? "My recorded or reported cycles show variation — what baseline hormone or ultrasound checks might help explain this?"
      : "How do my recorded cycle lengths and ovulation observations align with my fertility goals?",
    latestPcos
      ? "I completed an educational PCOS screening — which clinical criteria or lab tests would you recommend evaluating?"
      : "Would completing a guided Fertility or PCOS screening help prepare for our next consultation?",
    "Are any symptoms I have logged in my journal worth investigating further?",
  ];

  return (
    <div style={{ display: "grid", gap: "20px" }}>
      <JourneyPageHeader
        title="My Health Insights"
        subtitle="Integrated patterns across your recorded cycles, daily symptoms, and saved assessments — clearly separated from clinical diagnoses."
        breadcrumbs={[{ label: "Today", href: "/my-journey" }, { label: "My Health Insights" }]}
        actions={
          <Link href="/my-journey/health-report" className={styles.btnSecondary}>
            Open Health Report <ArrowRight size={14} />
          </Link>
        }
      />

      <section className={styles.statsGrid}>
        <JourneyStatCard
          label="Recorded Cycles"
          value={cycleAnalytics.totalCycles}
          hint={
            cycleAnalytics.hasReliablePersonalAverage
              ? `Avg ${cycleAnalytics.averageCycleLength} days`
              : "Log 3+ starts for multi-cycle average"
          }
          tone="rose"
        />
        <JourneyStatCard
          label="Cycle Regularity"
          value={cycleAnalytics.regularityLabel || "Collecting data"}
          hint={
            cycleAnalytics.cycleVariationDays !== null
              ? `±${cycleAnalytics.cycleVariationDays} days observed variation`
              : profile?.cycle_regularity
              ? `Self-reported: ${String(profile.cycle_regularity).replace(/_/g, " ")}`
              : "Needs 2+ observed intervals"
          }
          tone="sage"
        />
        <JourneyStatCard
          label="Saved Assessments"
          value={assessments.length}
          hint={
            latestFertility || latestPcos
              ? "View snapshots in Assessments"
              : "No assessments saved yet"
          }
          href="/my-journey/assessments"
          tone="amber"
        />
      </section>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))", gap: "20px" }}>
        <CycleLengthChart cycleAnalytics={cycleAnalytics} />
        <DailyInsightsCharts journal={journal} todayIso={todayIso} />
      </div>

      {/* Assessment Findings + Clinician Questions */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "20px" }}>
        <section className={styles.card} style={{ marginBottom: 0 }}>
          <h2 className={styles.cardTitle} style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <ClipboardCheck size={18} color="#B85D6F" /> Assessment Findings
          </h2>
          {!latestFertility && !latestPcos ? (
            <p className={styles.muted}>
              You have not saved a Fertility or PCOS assessment yet.{" "}
              <Link href="/my-journey/assessments" style={{ color: "#B85D6F", fontWeight: 600 }}>
                Explore Assessments →
              </Link>
            </p>
          ) : (
            <div style={{ display: "grid", gap: "10px" }}>
              {latestFertility && (
                <div style={{ padding: "12px", borderRadius: "10px", background: "#FAF7F2", border: "1px solid #EFE7DE", fontSize: "0.86rem" }}>
                  <strong style={{ color: "#3C1628" }}>Fertility Assessment:</strong> {latestFertility.result_summary}
                </div>
              )}
              {latestPcos && (
                <div style={{ padding: "12px", borderRadius: "10px", background: "#FAF7F2", border: "1px solid #EFE7DE", fontSize: "0.86rem" }}>
                  <strong style={{ color: "#3C1628" }}>PCOS Screening (Educational):</strong> {latestPcos.result_summary}
                </div>
              )}
              <Link href="/my-journey/assessments" style={{ fontSize: "0.82rem", fontWeight: 600, color: "#B85D6F", textDecoration: "none" }}>
                View Full Assessment History →
              </Link>
            </div>
          )}
        </section>

        <section className={styles.card} style={{ marginBottom: 0 }}>
          <h2 className={styles.cardTitle} style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Stethoscope size={18} color="#5E7C6B" /> Questions for Your Clinician
          </h2>
          <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "0.86rem", color: "#4A4346", lineHeight: 1.6 }}>
            {discussionQuestions.map((q) => (
              <li key={q} style={{ marginBottom: "6px" }}>{q}</li>
            ))}
          </ul>
          <div style={{ marginTop: "12px", display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <Link href="/my-journey/journal" style={{ fontSize: "0.82rem", fontWeight: 600, color: "#3C1628", textDecoration: "none" }}>
              Review Journal Symptoms →
            </Link>
            <Link href="/my-journey/learning" style={{ fontSize: "0.82rem", fontWeight: 600, color: "#B85D6F", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "4px" }}>
              <BookOpen size={13} /> Learning Resources
            </Link>
          </div>
        </section>
      </div>

      <footer
        style={{
          padding: "12px 16px",
          borderRadius: "12px",
          background: "#FAF7F2",
          border: "1px solid #E9E2D9",
          fontSize: "0.78rem",
          color: "#5C5658",
          display: "flex",
          alignItems: "center",
          gap: "8px",
        }}
      >
        <ShieldCheck size={15} color="#5E7C6B" style={{ flexShrink: 0 }} />
        <span>
          Insights distinguish self-reported profile inputs, recorded cycle/journal observations, and educational screenings. Irregular periods alone do not diagnose PCOS, and SORA does not provide medical diagnoses.
        </span>
      </footer>
    </div>
  );
}
