"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Lock, ShieldCheck } from "lucide-react";
import { trackEvent } from "@/lib/analytics";

export const PENDING_ASSESSMENT_STORAGE_KEY = "sora_pending_assessment_v1";

export function stagePendingAssessmentForAccount({
  assessment_type,
  assessment_version,
  answers,
  result_snapshot,
  result_summary,
  submission_key,
  completed_at,
}) {
  if (typeof window === "undefined") return false;
  try {
    window.sessionStorage.setItem(
      PENDING_ASSESSMENT_STORAGE_KEY,
      JSON.stringify({
        assessment_type,
        assessment_version,
        answers,
        result_snapshot,
        result_summary,
        submission_key,
        completed_at: completed_at || new Date().toISOString(),
      })
    );
    return true;
  } catch {
    return false;
  }
}

export default function PublicAssessmentSavePrompt({
  assessmentType,
  assessmentVersion = "1.0",
  answers,
  resultSnapshot,
  resultSummary,
  submissionKey,
}) {
  const [consentChecked, setConsentChecked] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [savedNotice, setSavedNotice] = useState("");

  if (dismissed) return null;

  const handleStageAndNavigate = (targetPath, eventName = "") => {
    if (!consentChecked) return;
    if (eventName) {
      trackEvent({
        event: eventName,
        tool: assessmentType === "pcos" ? "pcos_assessment" : "fertility_assessment",
        metadata: { source: "assessment_result" },
      });
    }
    stagePendingAssessmentForAccount({
      assessment_type: assessmentType,
      assessment_version: assessmentVersion,
      answers,
      result_snapshot: resultSnapshot,
      result_summary: resultSummary,
      submission_key: submissionKey,
    });
    setSavedNotice("Assessment snapshot prepared for your private account...");
    window.location.assign(targetPath);
  };

  return (
    <section
      aria-label="Save assessment results to account"
      style={{
        margin: "20px auto",
        padding: "20px 22px",
        borderRadius: "16px",
        background: "#FAF7F2",
        border: "1px solid #E8C9CF",
        display: "grid",
        gap: "12px",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#3C1628", fontWeight: 700, fontSize: "1rem" }}>
        <Lock size={17} color="#B85D6F" aria-hidden="true" />
        <span>Save your assessment results to your private SORA account.</span>
      </div>

      <p style={{ margin: 0, fontSize: "0.86rem", color: "#5C5658", lineHeight: 1.55 }}>
        Keep this result snapshot in your private My Journey workspace alongside your cycle records, journal entries, and health reports.
      </p>

      <label style={{ display: "flex", alignItems: "flex-start", gap: "8px", fontSize: "0.82rem", color: "#3C1628", cursor: "pointer" }}>
        <input
          type="checkbox"
          checked={consentChecked}
          onChange={(e) => setConsentChecked(e.target.checked)}
          style={{ marginTop: "3px" }}
        />
        <span>
          I consent to associating this assessment summary and answers with my private SORA account.
        </span>
      </label>

      {savedNotice && (
        <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.82rem", color: "#436150", fontWeight: 600 }}>
          <CheckCircle2 size={14} /> {savedNotice}
        </div>
      )}

      <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center" }}>
        <button
          type="button"
          disabled={!consentChecked}
          onClick={() =>
            handleStageAndNavigate(
              "/my-account/register?next=%2Fmy-journey%2Fassessments%3FsavePending%3D1",
              assessmentType === "fertility"
                ? "fertility_assessment_account_signup"
                : assessmentType === "pcos"
                ? "pcos_assessment_account_signup"
                : ""
            )
          }
          style={{
            padding: "9px 16px",
            borderRadius: "10px",
            border: "none",
            background: consentChecked ? "#3C1628" : "#B9B0B3",
            color: "#FFFFFF",
            fontSize: "0.84rem",
            fontWeight: 600,
            cursor: consentChecked ? "pointer" : "not-allowed",
          }}
        >
          Create Account
        </button>

        <button
          type="button"
          disabled={!consentChecked}
          onClick={() =>
            handleStageAndNavigate("/my-account/login?next=%2Fmy-journey%2Fassessments%3FsavePending%3D1")
          }
          style={{
            padding: "9px 16px",
            borderRadius: "10px",
            border: "1px solid #3C1628",
            background: "#FFFFFF",
            color: consentChecked ? "#3C1628" : "#8E8689",
            fontSize: "0.84rem",
            fontWeight: 600,
            cursor: consentChecked ? "pointer" : "not-allowed",
          }}
        >
          Sign In
        </button>

        <button
          type="button"
          onClick={() => setDismissed(true)}
          style={{
            background: "none",
            border: "none",
            color: "#5C5658",
            fontSize: "0.82rem",
            fontWeight: 600,
            cursor: "pointer",
            textDecoration: "underline",
          }}
        >
          Continue Without Saving
        </button>

        <Link
          href="/privacy-policy"
          style={{
            marginLeft: "auto",
            display: "inline-flex",
            alignItems: "center",
            gap: "4px",
            fontSize: "0.76rem",
            color: "#5E7C6B",
            textDecoration: "none",
          }}
        >
          <ShieldCheck size={13} /> Private &amp; Encrypted
        </Link>
      </div>
    </section>
  );
}
