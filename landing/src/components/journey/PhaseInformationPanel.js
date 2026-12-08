"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, CalendarDays, CheckCircle2, ClipboardList, FlaskConical, NotebookPen, Plus } from "lucide-react";
import {
  PHASE_EDUCATION,
  buildCycleWheelSegments,
  formatShortDisplayDate,
} from "@/lib/journey/analytics";

export default function PhaseInformationPanel({
  phaseId = "follicular",
  isCurrentPhase = false,
  cycleAnalytics = null,
  onSelectPhase,
  onOpenDetailedModal,
  onOpenOvulationModal,
}) {
  const edu = PHASE_EDUCATION[phaseId] || PHASE_EDUCATION.follicular;
  const wheelSegment = cycleAnalytics
    ? buildCycleWheelSegments(cycleAnalytics).segments.find((s) => s.id === edu.id) || null
    : null;

  return (
    <section
      aria-label="Understand your cycle"
      style={{
        background: `linear-gradient(145deg, ${edu.tint} 0%, #FFFFFF 65%)`,
        border: "1px solid #E9E2D9",
        borderRadius: "16px",
        padding: "22px",
        display: "flex",
        flexDirection: "column",
        gap: "14px",
      }}
    >
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          <BookOpen size={17} color={edu.color} aria-hidden="true" />
          <span style={{ fontSize: "0.8rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: edu.color }}>
            Understand Your Cycle
          </span>
          {isCurrentPhase && (
            <span
              style={{
                fontSize: "0.7rem",
                fontWeight: 700,
                padding: "2px 8px",
                borderRadius: "999px",
                background: "#FFFFFF",
                border: `1px solid ${edu.color}`,
                color: "#3C1628",
              }}
            >
              Estimated Current Phase
            </span>
          )}
          {wheelSegment?.hasDates && (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                fontSize: "0.72rem",
                fontWeight: 600,
                padding: "2px 9px",
                borderRadius: "999px",
                background: "#FFFFFF",
                border: "1px solid #E9E2D9",
                color: "#5C5658",
              }}
            >
              <CalendarDays size={12} color={edu.color} aria-hidden="true" />
              {wheelSegment.startDate === wheelSegment.endDate
                ? formatShortDisplayDate(wheelSegment.startDate)
                : `${formatShortDisplayDate(wheelSegment.startDate)} – ${formatShortDisplayDate(
                    wheelSegment.endDate
                  )}`}
              {" • "}
              {wheelSegment.durationDays} day{wheelSegment.durationDays === 1 ? "" : "s"} (
              {wheelSegment.isEstimate ? "Estimated" : "Recorded"})
            </span>
          )}
        </div>

        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
          {Object.values(PHASE_EDUCATION).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectPhase?.(p.id)}
              style={{
                padding: "4px 9px",
                borderRadius: "999px",
                border: p.id === edu.id ? `1px solid ${p.color}` : "1px solid #E9E2D9",
                background: p.id === edu.id ? "#FFFFFF" : "transparent",
                color: p.id === edu.id ? "#3C1628" : "#6E5D63",
                fontSize: "0.74rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {p.shortName}
            </button>
          ))}
        </div>
      </div>

      <div>
        <h3
          style={{
            margin: "0 0 6px",
            fontFamily: "var(--font-display, Georgia, serif)",
            fontSize: "1.25rem",
            color: "#3C1628",
          }}
        >
          {edu.name}: {edu.guidanceTitle}
        </h3>
        <p style={{ margin: 0, fontSize: "0.88rem", color: "#4A4346", lineHeight: 1.55 }}>
          {edu.summary} {edu.guidanceText}
        </p>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
          gap: "12px",
        }}
      >
        <div style={{ padding: "12px 14px", borderRadius: "12px", background: "#FFFFFF", border: "1px solid #EFE7DE" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.8rem", fontWeight: 700, color: "#3C1628", marginBottom: "6px" }}>
            <CheckCircle2 size={14} color={edu.color} aria-hidden="true" />
            Common Experiences
          </div>
          <ul style={{ margin: 0, paddingLeft: "16px", fontSize: "0.8rem", color: "#5C5658", lineHeight: 1.5 }}>
            {edu.commonExperiences.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>

        <div style={{ padding: "12px 14px", borderRadius: "12px", background: "#FFFFFF", border: "1px solid #EFE7DE" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.8rem", fontWeight: 700, color: "#3C1628", marginBottom: "6px" }}>
            <ClipboardList size={14} color="#668B79" aria-hidden="true" />
            What to Observe &amp; Record
          </div>
          <ul style={{ margin: 0, paddingLeft: "16px", fontSize: "0.8rem", color: "#5C5658", lineHeight: 1.5 }}>
            {edu.whatToRecord.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px" }}>
        {edu.id === "menstrual" ? (
          <Link
            href="/my-journey/cycle"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              padding: "8px 14px",
              borderRadius: "9px",
              background: "#3C1628",
              color: "#FFFFFF",
              fontSize: "0.8rem",
              fontWeight: 600,
              textDecoration: "none",
            }}
          >
            <Plus size={14} aria-hidden="true" /> Log Period
          </Link>
        ) : edu.id === "ovulation" && onOpenOvulationModal ? (
          <button
            type="button"
            onClick={onOpenOvulationModal}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              padding: "8px 14px",
              borderRadius: "9px",
              border: "none",
              background: "#3C1628",
              color: "#FFFFFF",
              fontSize: "0.8rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <FlaskConical size={14} aria-hidden="true" /> Record Ovulation Test
          </button>
        ) : (
          <Link
            href="/my-journey/journal"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              padding: "8px 14px",
              borderRadius: "9px",
              background: "#3C1628",
              color: "#FFFFFF",
              fontSize: "0.8rem",
              fontWeight: 600,
              textDecoration: "none",
            }}
          >
            <NotebookPen size={14} aria-hidden="true" /> Record Symptoms
          </Link>
        )}

        {edu.resources.map((res) => (
          <Link
            key={res.href}
            href={res.href}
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
              textDecoration: "none",
            }}
          >
            {res.label} <ArrowRight size={13} aria-hidden="true" />
          </Link>
        ))}

        {onOpenDetailedModal && (
          <button
            type="button"
            onClick={onOpenDetailedModal}
            style={{
              marginLeft: "auto",
              background: "none",
              border: "none",
              color: "#BD6578",
              fontSize: "0.82rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Learn More About This Phase →
          </button>
        )}
      </div>
    </section>
  );
}
