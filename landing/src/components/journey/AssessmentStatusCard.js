"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, ClipboardCheck, FileText, RotateCcw } from "lucide-react";

export default function AssessmentStatusCard({ assessments = [] }) {
  const latestFertility = assessments.find((a) => a.assessment_type === "fertility") || null;
  const latestPcos = assessments.find((a) => a.assessment_type === "pcos") || null;
  const hasAny = Boolean(latestFertility || latestPcos);

  const formatDate = (iso) =>
    iso
      ? new Date(iso).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : null;

  return (
    <section
      aria-label="Assessment summary"
      style={{
        background: "#FFFFFF",
        border: "1px solid #E9E2D9",
        borderRadius: "16px",
        padding: "20px",
        display: "flex",
        flexDirection: "column",
        gap: "14px",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <ClipboardCheck size={18} color="#B85D6F" aria-hidden="true" />
          <h2
            style={{
              margin: 0,
              fontFamily: "var(--font-display, Georgia, serif)",
              fontSize: "1.14rem",
              color: "#3C1628",
            }}
          >
            Assessments &amp; Health Report
          </h2>
        </div>

        <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
          <Link
            href="/my-journey/health-report"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              fontSize: "0.8rem",
              fontWeight: 600,
              color: "#5E7C6B",
              textDecoration: "none",
            }}
          >
            <FileText size={14} aria-hidden="true" /> Health Report
          </Link>
          <Link
            href="/my-journey/assessments"
            style={{
              fontSize: "0.8rem",
              fontWeight: 600,
              color: "#B85D6F",
              textDecoration: "none",
            }}
          >
            Open Assessments →
          </Link>
        </div>
      </div>

      {!hasAny ? (
        <div
          style={{
            padding: "16px 18px",
            borderRadius: "12px",
            background: "linear-gradient(145deg, #F8ECEE 0%, #FAF7F2 100%)",
            border: "1px solid #E8C9CF",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "14px",
            flexWrap: "wrap",
          }}
        >
          <div style={{ maxWidth: "520px" }}>
            <div style={{ fontFamily: "var(--font-display, Georgia, serif)", fontSize: "1.06rem", fontWeight: 700, color: "#3C1628" }}>
              Get to know your reproductive health
            </div>
            <p style={{ margin: "4px 0 0", fontSize: "0.84rem", color: "#5C5658", lineHeight: 1.5 }}>
              Complete a guided assessment to explore your health history and understand useful next steps.
            </p>
          </div>
          <Link
            href="/my-journey/assessments"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "9px 16px",
              borderRadius: "10px",
              background: "#3C1628",
              color: "#FFFFFF",
              fontSize: "0.84rem",
              fontWeight: 600,
              textDecoration: "none",
            }}
          >
            Explore Assessments <ArrowRight size={14} />
          </Link>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: "12px" }}>
          {[
            { key: "fertility", title: "Fertility Assessment", item: latestFertility, startHref: "/my-journey/assessments?start=fertility" },
            { key: "pcos", title: "PCOS Assessment", item: latestPcos, startHref: "/my-journey/assessments?start=pcos" },
          ].map((card) => (
            <div
              key={card.key}
              style={{
                padding: "14px",
                borderRadius: "12px",
                background: "#FAF7F2",
                border: "1px solid #EFE7DE",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                <strong style={{ fontSize: "0.92rem", color: "#3C1628" }}>{card.title}</strong>
                {card.item ? (
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "0.72rem", fontWeight: 700, color: "#436150" }}>
                    <CheckCircle2 size={13} /> Completed
                  </span>
                ) : (
                  <span style={{ fontSize: "0.72rem", fontWeight: 600, color: "#7D7075" }}>Not taken</span>
                )}
              </div>

              <div style={{ fontSize: "0.82rem", color: "#5C5658", lineHeight: 1.45 }}>
                {card.item
                  ? `${card.item.result_summary} • ${formatDate(card.item.completed_at)}`
                  : "Complete a guided questionnaire to save educational insights."}
              </div>

              <div style={{ display: "flex", gap: "8px", marginTop: "auto", paddingTop: "4px" }}>
                {card.item ? (
                  <>
                    <Link
                      href={`/my-journey/assessments?view=${encodeURIComponent(card.item.id)}`}
                      style={{
                        fontSize: "0.78rem",
                        fontWeight: 600,
                        color: "#3C1628",
                        textDecoration: "none",
                        padding: "5px 10px",
                        borderRadius: "8px",
                        border: "1px solid #D6CCC0",
                        background: "#FFFFFF",
                      }}
                    >
                      View Results
                    </Link>
                    <Link
                      href={card.startHref}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                        fontSize: "0.78rem",
                        fontWeight: 600,
                        color: "#B85D6F",
                        textDecoration: "none",
                        padding: "5px 10px",
                        borderRadius: "8px",
                        background: "#F8ECEE",
                      }}
                    >
                      <RotateCcw size={12} /> Retake
                    </Link>
                  </>
                ) : (
                  <Link
                    href={card.startHref}
                    style={{
                      fontSize: "0.78rem",
                      fontWeight: 600,
                      color: "#3C1628",
                      textDecoration: "none",
                    }}
                  >
                    Start Assessment →
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
