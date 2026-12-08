"use client";

import { ArrowRight, Info, Sparkles } from "lucide-react";
import {
  CYCLE_STATES,
  PHASE_EDUCATION,
  diffDaysCalendar,
  formatFullDisplayDate,
  formatShortDisplayDate,
} from "@/lib/journey/analytics";

export default function CyclePhaseTimeline({
  cycleAnalytics,
  todayIso,
  selectedPhaseId,
  onSelectPhase,
  onOpenPhaseDetails,
}) {
  const {
    cycleState,
    phases,
    currentPhase,
    currentCycleDay,
    averageCycleLength,
    lastPastCycle,
    upcomingPeriodCycle,
    fertileWindowStart,
    fertileWindowEnd,
    estimatedOvulationDate,
    hasSufficientPredictionData,
  } = cycleAnalytics;

  const isUpcoming = cycleState === CYCLE_STATES.UPCOMING_PERIOD;
  const totalDays = averageCycleLength || 28;

  const displayPhases = ["menstrual", "follicular", "ovulation", "luteal"].map((id) => {
    const computed = phases.find((p) => p.id === id);
    const edu = PHASE_EDUCATION[id];

    let dayRangeLabel = "";
    let spanDays = id === "menstrual" ? 5 : id === "ovulation" ? 1 : id === "luteal" ? 13 : 9;
    if (computed && lastPastCycle) {
      const startDay = (diffDaysCalendar(computed.startDate, lastPastCycle.period_start) ?? 0) + 1;
      const endDay = (diffDaysCalendar(computed.endDate, lastPastCycle.period_start) ?? 0) + 1;
      spanDays = Math.max(1, endDay - startDay + 1);
      dayRangeLabel = startDay === endDay ? `Day ${startDay}` : `Days ${startDay}–${endDay}`;
    }

    return {
      id,
      name: edu.shortName,
      color: edu.color,
      tint: edu.tint,
      startDate: computed?.startDate || null,
      endDate: computed?.endDate || null,
      isEstimate: computed?.isEstimate ?? true,
      dayRangeLabel,
      spanDays,
    };
  });

  const totalBarSpan = displayPhases.reduce((sum, p) => sum + p.spanDays, 0) || totalDays;

  // Next expected transition (only during active cycle)
  let nextTransitionText = "";
  if (!isUpcoming && currentPhase && phases.length > 1) {
    const idx = phases.findIndex((p) => p.id === currentPhase.id);
    if (idx >= 0 && idx + 1 < phases.length) {
      const nextP = phases[idx + 1];
      const daysToNext = diffDaysCalendar(nextP.startDate, todayIso);
      if (daysToNext !== null && daysToNext >= 0) {
        nextTransitionText = `Next transition: ${nextP.name} (${formatShortDisplayDate(
          nextP.startDate
        )})`;
      }
    }
  }

  // Fertile window & today marker percentages on the segmented bar
  const fertileStartPct =
    !isUpcoming && lastPastCycle && fertileWindowStart
      ? Math.max(
          0,
          Math.min(
            100,
            ((diffDaysCalendar(fertileWindowStart, lastPastCycle.period_start) || 0) / totalBarSpan) *
              100
          )
        )
      : null;
  const fertileEndPct =
    !isUpcoming && lastPastCycle && fertileWindowEnd
      ? Math.max(
          0,
          Math.min(
            100,
            (((diffDaysCalendar(fertileWindowEnd, lastPastCycle.period_start) || 0) + 1) /
              totalBarSpan) *
              100
          )
        )
      : null;
  const todayMarkerPct =
    !isUpcoming && currentCycleDay !== null
      ? Math.max(2, Math.min(98, ((currentCycleDay - 0.5) / totalBarSpan) * 100))
      : null;

  return (
    <section
      aria-label="Cycle phase timeline"
      style={{
        background: "#FFFFFF",
        border: "1px solid #E9E2D9",
        borderRadius: "16px",
        padding: "20px 22px",
        display: "flex",
        flexDirection: "column",
        gap: "14px",
      }}
    >
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
        <div>
          <h2
            style={{
              margin: 0,
              fontFamily: "var(--font-display, Georgia, serif)",
              fontSize: "1.15rem",
              color: "#3C1628",
              display: "flex",
              alignItems: "center",
              gap: "8px",
            }}
          >
            Cycle Phase Timeline
            <Info size={14} color="#7D7075" aria-hidden="true" />
          </h2>
          <p style={{ margin: "3px 0 0", fontSize: "0.82rem", color: "#5C5658" }}>
            {isUpcoming
              ? `Upcoming period recorded for ${formatFullDisplayDate(
                  upcomingPeriodCycle?.period_start
                )}. Phase tracking begins on Day 1.`
              : currentCycleDay
              ? `Today: Day ${currentCycleDay}${nextTransitionText ? ` • ${nextTransitionText}` : ""}`
              : "Click any phase below to explore what happens and what to track."}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onOpenPhaseDetails?.(selectedPhaseId || currentPhase?.id || "menstrual")}
          style={{
            background: "none",
            border: "none",
            padding: 0,
            color: "#B85D6F",
            fontSize: "0.84rem",
            fontWeight: 600,
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
          }}
        >
          See Phase Details <ArrowRight size={14} aria-hidden="true" />
        </button>
      </div>

      {/* Continuous Segmented Horizontal Timeline Bar */}
      <div style={{ position: "relative", paddingTop: todayMarkerPct !== null ? "20px" : "4px", paddingBottom: "6px" }}>
        {todayMarkerPct !== null && (
          <div
            style={{
              position: "absolute",
              left: `${todayMarkerPct}%`,
              top: 0,
              transform: "translateX(-50%)",
              fontSize: "0.68rem",
              fontWeight: 700,
              color: "#3C1628",
              background: "#F8ECEE",
              border: "1px solid #B85D6F",
              padding: "1px 7px",
              borderRadius: "999px",
              whiteSpace: "nowrap",
              zIndex: 2,
            }}
          >
            Today • D{currentCycleDay}
          </div>
        )}

        <div
          style={{
            display: "flex",
            height: "14px",
            borderRadius: "999px",
            overflow: "hidden",
            background: "#F0EAE1",
            border: "1px solid #E9E2D9",
            position: "relative",
          }}
        >
          {displayPhases.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectPhase?.(p.id)}
              title={`${p.name} Phase`}
              aria-label={`Inspect ${p.name} phase`}
              style={{
                flexGrow: p.spanDays,
                border: "none",
                padding: 0,
                background: p.color,
                opacity: !isUpcoming && currentPhase && currentPhase.id !== p.id ? 0.65 : 1,
                cursor: "pointer",
              }}
            />
          ))}

          {/* Fertile Window Overlay Band */}
          {fertileStartPct !== null && fertileEndPct !== null && fertileEndPct > fertileStartPct && (
            <div
              title={`Estimated Fertile Window: ${formatShortDisplayDate(
                fertileWindowStart
              )} – ${formatShortDisplayDate(fertileWindowEnd)}`}
              style={{
                position: "absolute",
                left: `${fertileStartPct}%`,
                width: `${fertileEndPct - fertileStartPct}%`,
                bottom: 0,
                height: "4px",
                background: "#2E6045",
                pointerEvents: "none",
              }}
            />
          )}
        </div>
      </div>

      {/* Interactive 4-phase Cards */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))",
          gap: "10px",
        }}
      >
        {displayPhases.map((phase) => {
          const isCurrent = !isUpcoming && currentPhase?.id === phase.id;
          const isSelected = selectedPhaseId === phase.id;
          const dateRangeText = phase.startDate
            ? phase.startDate === phase.endDate
              ? formatShortDisplayDate(phase.startDate)
              : `${formatShortDisplayDate(phase.startDate)} – ${formatShortDisplayDate(phase.endDate)}`
            : isUpcoming
            ? "Starts on Day 1"
            : hasSufficientPredictionData
            ? "—"
            : phase.id === "menstrual"
            ? "Log period"
            : "Needs 2+ cycles";

          return (
            <button
              key={phase.id}
              type="button"
              onClick={() => onSelectPhase?.(phase.id)}
              style={{
                textAlign: "left",
                padding: "12px",
                borderRadius: "12px",
                border: isSelected
                  ? `2px solid ${phase.color}`
                  : isCurrent
                  ? `1px solid ${phase.color}`
                  : "1px solid #EAE0D8",
                background: isSelected || isCurrent ? phase.tint : "#FAF7F2",
                cursor: "pointer",
                display: "flex",
                flexDirection: "column",
                gap: "5px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6px" }}>
                <span style={{ fontSize: "0.86rem", fontWeight: 700, color: "#3C1628", display: "inline-flex", alignItems: "center", gap: "5px" }}>
                  <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: phase.color }} />
                  {phase.name}
                  {phase.id === "ovulation" && estimatedOvulationDate && (
                    <Sparkles size={12} color="#8B5FA8" aria-hidden="true" />
                  )}
                </span>
                {isCurrent ? (
                  <span
                    style={{
                      fontSize: "0.66rem",
                      fontWeight: 700,
                      padding: "2px 6px",
                      borderRadius: "999px",
                      background: phase.color,
                      color: "#FFFFFF",
                    }}
                  >
                    Today
                  </span>
                ) : (
                  <span style={{ fontSize: "0.66rem", fontWeight: 600, color: "#7D7075" }}>
                    {phase.startDate ? (phase.isEstimate ? "Est." : "Rec.") : ""}
                  </span>
                )}
              </div>

              <span style={{ fontSize: "0.76rem", color: "#5C5658", fontWeight: 500 }}>
                {dateRangeText}
              </span>
              {phase.dayRangeLabel && (
                <span style={{ fontSize: "0.72rem", color: "#7D7075" }}>
                  {phase.dayRangeLabel}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {!isUpcoming && fertileWindowStart && fertileWindowEnd && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", fontSize: "0.74rem", color: "#5C5658" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
            <span style={{ width: "12px", height: "4px", background: "#2E6045", borderRadius: "2px" }} />
            Estimated Fertile Window ({formatShortDisplayDate(fertileWindowStart)} – {formatShortDisplayDate(fertileWindowEnd)})
          </span>
          {estimatedOvulationDate && (
            <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
              <Sparkles size={12} color="#8B5FA8" aria-hidden="true" />
              Est. Ovulation ({formatShortDisplayDate(estimatedOvulationDate)})
            </span>
          )}
        </div>
      )}
    </section>
  );
}
