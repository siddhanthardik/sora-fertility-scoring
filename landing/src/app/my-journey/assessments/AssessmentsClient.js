"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";
import {
  AlertBanner,
  JourneyPageHeader,
  ModalDialog,
} from "@/components/journey/JourneyPrimitives";
import AssessmentCard from "@/components/journey/AssessmentCard";
import AssessmentHistoryList from "@/components/journey/AssessmentHistoryList";
import AssessmentResultSummary from "@/components/journey/AssessmentResultSummary";
import { PENDING_ASSESSMENT_STORAGE_KEY } from "@/components/journey/PublicAssessmentSavePrompt";
import QuizWizard from "@/app/components/QuizWizard";
import PcosWizard from "@/app/pcos-assessment/PcosWizard";
import styles from "../journey.module.css";

export default function AssessmentsClient({
  initialResults = [],
  initialStart = "",
  initialViewId = "",
}) {
  const [results, setResults] = useState(initialResults);
  const [filter, setFilter] = useState("all");
  const [activeRunner, setActiveRunner] = useState(
    initialStart === "fertility" || initialStart === "pcos" ? initialStart : null
  );
  const [viewingRecord, setViewingRecord] = useState(() =>
    initialViewId ? initialResults.find((r) => r.id === initialViewId) || null : null
  );
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  // Save any pending public assessment staged before login/signup
  useEffect(() => {
    if (typeof window === "undefined") return;
    let active = true;

    async function flushPending() {
      let raw = "";
      try {
        raw = window.sessionStorage.getItem(PENDING_ASSESSMENT_STORAGE_KEY) || "";
      } catch {
        return;
      }
      if (!raw) return;

      let parsed = null;
      try {
        parsed = JSON.parse(raw);
      } catch {
        window.sessionStorage.removeItem(PENDING_ASSESSMENT_STORAGE_KEY);
        return;
      }

      try {
        const res = await fetch("/api/my-journey/assessments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(parsed),
        });
        const data = await res.json().catch(() => ({}));
        if (!active) return;

        if (res.ok && data.success && data.result) {
          window.sessionStorage.removeItem(PENDING_ASSESSMENT_STORAGE_KEY);
          setResults((prev) => {
            const exists = prev.some((r) => r.id === data.result.id);
            return exists ? prev : [data.result, ...prev];
          });
          setNotice("Your assessment result has been saved to your private SORA account.");
        } else {
          setError(data.message || "Could not save your pending assessment result.");
        }
      } catch {
        if (active) {
          setError("Network error while saving your pending assessment result.");
        }
      }
    }

    flushPending();
    return () => {
      active = false;
    };
  }, []);

  const refreshHistory = async () => {
    try {
      const res = await fetch("/api/my-journey/assessments");
      const data = await res.json();
      if (res.ok && data.success) {
        setResults(data.results || []);
      }
    } catch {
      // Keep current list on transient fetch error
    }
  };

  const latestFertility = results.find((r) => r.assessment_type === "fertility");
  const latestPcos = results.find((r) => r.assessment_type === "pcos");

  const formatShortDate = (iso) =>
    iso
      ? new Date(iso).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : null;

  return (
    <div style={{ display: "grid", gap: "22px" }}>
      <JourneyPageHeader
        title="Understand Your Health Better"
        subtitle="Explore your fertility and hormonal health through guided assessments. Your results are saved privately in your SORA account."
        breadcrumbs={[{ label: "Today", href: "/my-journey" }, { label: "Assessments & Reports" }]}
        actions={
          <Link href="/my-journey/health-report" className={styles.btnSecondary}>
            <FileText size={15} aria-hidden="true" /> Consolidated Health Report
          </Link>
        }
      />

      {notice && <AlertBanner type="success" message={notice} />}
      {error && <AlertBanner type="error" message={error} />}

      {activeRunner ? (
        <section
          style={{
            background: "#FFFFFF",
            border: "1px solid #E9E2D9",
            borderRadius: "18px",
            padding: "22px",
            display: "grid",
            gap: "16px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => {
                setActiveRunner(null);
                refreshHistory();
              }}
              className={styles.btnSecondary}
            >
              <ArrowLeft size={14} /> Back to Assessments
            </button>
            <span style={{ fontSize: "0.8rem", color: "#5C5658", fontWeight: 600 }}>
              {activeRunner === "fertility" ? "Fertility Assessment" : "PCOS Assessment"} • Results auto-save to your account
            </span>
          </div>

          {activeRunner === "fertility" ? (
            <QuizWizard
              inline={true}
              publicMode={true}
              consumerMode={true}
              onSavedToAccount={(saved) => {
                if (saved) {
                  setResults((prev) => [saved, ...prev.filter((r) => r.id !== saved.id)]);
                  setNotice("Fertility Assessment saved to your assessment history.");
                }
              }}
            />
          ) : (
            <PcosWizard
              inline={true}
              publicMode={true}
              consumerMode={true}
              onSavedToAccount={(saved) => {
                if (saved) {
                  setResults((prev) => [saved, ...prev.filter((r) => r.id !== saved.id)]);
                  setNotice("PCOS Assessment saved to your assessment history.");
                }
              }}
              onComplete={() => {
                setActiveRunner(null);
                refreshHistory();
              }}
            />
          )}
        </section>
      ) : (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "18px" }}>
            <AssessmentCard
              title="Fertility Assessment"
              badge="Fertility Review"
              accentColor="#B85D6F"
              tintColor="#F8ECEE"
              latestDate={formatShortDate(latestFertility?.completed_at)}
              description="Explore factors related to your reproductive health, menstrual history and conception journey."
              features={[
                "Guided fertility questionnaire",
                "Existing SORA fertility scoring and result engine",
                "Personalised educational guidance",
                "Areas to discuss with a fertility specialist",
                "Previous assessment results saved privately",
              ]}
              ctaLabel={latestFertility ? "Retake Fertility Assessment" : "Start Fertility Assessment"}
              onStart={() => setActiveRunner("fertility")}
            />

            <AssessmentCard
              title="PCOS Assessment"
              badge="PCOS Screening"
              accentColor="#436150"
              tintColor="#EDF2EE"
              latestDate={formatShortDate(latestPcos?.completed_at)}
              description="Explore symptoms and health indicators commonly associated with PCOS."
              features={[
                "Guided PCOS questionnaire",
                "Existing SORA PCOS screening and domain insights",
                "Relevant symptom and cycle observations",
                "Educational explanations (non-diagnostic)",
                "Suggested topics for clinical discussion",
              ]}
              ctaLabel={latestPcos ? "Retake PCOS Assessment" : "Start PCOS Assessment"}
              onStart={() => setActiveRunner("pcos")}
            />
          </div>

          <AssessmentHistoryList
            results={results}
            filter={filter}
            onFilterChange={setFilter}
            onViewResult={(item) => setViewingRecord(item)}
            onRetake={(type) => setActiveRunner(type)}
          />
        </>
      )}

      <ModalDialog
        open={Boolean(viewingRecord)}
        onClose={() => setViewingRecord(null)}
        title={
          viewingRecord?.assessment_type === "pcos"
            ? "PCOS Assessment Result"
            : "Fertility Assessment Result"
        }
        maxWidth="640px"
      >
        <AssessmentResultSummary
          record={viewingRecord}
          onClose={() => setViewingRecord(null)}
        />
      </ModalDialog>
    </div>
  );
}
