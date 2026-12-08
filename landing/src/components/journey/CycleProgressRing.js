"use client";

import { useMemo, useState } from "react";
import { CalendarDays, Droplets, Info, RotateCcw, Sparkles } from "lucide-react";
import {
  CYCLE_STATES,
  buildCycleWheelSegments,
  formatFullDisplayDate,
  formatShortDisplayDate,
} from "@/lib/journey/analytics";
import styles from "@/app/my-journey/journey.module.css";

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx, cy, r, startAngle, endAngle) {
  const safeEnd = endAngle - startAngle >= 359.5 ? startAngle + 359.5 : endAngle;
  const start = polarToCartesian(cx, cy, r, safeEnd);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = safeEnd - startAngle <= 180 ? "0" : "1";
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y}`;
}

export default function CycleProgressRing({
  cycleAnalytics,
  todayIso,
  selectedPhaseId,
  onSelectPhase,
}) {
  const [hoveredPhaseId, setHoveredPhaseId] = useState(null);
  const [inspectedPhaseId, setInspectedPhaseId] = useState(null);

  const {
    cycleState,
    totalCycles,
    currentCycleDay,
    averageCycleLength,
    lastPastCycle,
    upcomingPeriodCycle,
    daysUntilUpcomingPeriod,
    daysUntilNextPeriod,
    estimatedOvulationDate,
    estimatedNextPeriodStart,
    currentPhase,
  } = cycleAnalytics;

  const isUpcoming = cycleState === CYCLE_STATES.UPCOMING_PERIOD;
  const isInsufficient = cycleState === CYCLE_STATES.INSUFFICIENT_HISTORY;

  const wheel = useMemo(
    () => buildCycleWheelSegments(cycleAnalytics, todayIso),
    [cycleAnalytics, todayIso]
  );

  const markerPos =
    wheel.todayAngle !== null ? polarToCartesian(110, 110, 84, wheel.todayAngle) : null;

  const hoveredSegment = hoveredPhaseId
    ? wheel.segments.find((s) => s.id === hoveredPhaseId) || null
    : null;

  const inspectedSegment = inspectedPhaseId
    ? wheel.segments.find((s) => s.id === inspectedPhaseId) || null
    : null;

  const handleSelectPhase = (phaseId) => {
    setInspectedPhaseId((prev) => (prev === phaseId ? null : phaseId));
    onSelectPhase?.(phaseId);
  };

  const handleSegmentKeyDown = (e, phaseId) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleSelectPhase(phaseId);
    }
  };

  const animKey = `${cycleState}-${lastPastCycle?.period_start || "none"}-${
    upcomingPeriodCycle?.period_start || "none"
  }-${wheel.totalDays}`;

  return (
    <section
      aria-label="Menstrual Cycle Phase Wheel"
      style={{
        background: "#FFFFFF",
        border: "1px solid #E9E2D9",
        borderRadius: "18px",
        padding: "24px",
        boxShadow: "0 4px 20px rgba(60, 22, 40, 0.04)",
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
        gap: "24px",
        alignItems: "center",
      }}
    >
      {/* Left: Interactive 4-Colour Segmented Donut Wheel */}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "12px", position: "relative" }}>
        <div style={{ position: "relative", width: "228px", height: "228px" }}>
          <svg
            key={animKey}
            width="228"
            height="228"
            viewBox="0 0 220 220"
            className={styles.cycleWheelSvg}
            role="img"
            aria-label={
              isUpcoming
                ? `Upcoming period recorded for ${upcomingPeriodCycle?.period_start}`
                : currentCycleDay
                ? `Cycle Day ${currentCycleDay}${currentPhase ? `, ${currentPhase.name} Phase` : ""}`
                : isInsufficient
                ? "Building your cycle history"
                : "No cycle data recorded"
            }
          >
            <defs>
              <filter id="soraPhaseGlow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="0" stdDeviation="3.5" floodColor="#BD6578" floodOpacity="0.35" />
              </filter>
            </defs>

            {/* Subtle ivory inner guide ring */}
            <circle cx="110" cy="110" r="84" fill="none" stroke="#F4EFE8" strokeWidth="18" />

            {/* 4 Interactive Phase Segments */}
            {wheel.segments.map((seg) => {
              const isSelected = selectedPhaseId === seg.id || inspectedPhaseId === seg.id;
              const isHovered = hoveredPhaseId === seg.id;
              const isHighlighted = seg.isCurrent || isSelected || isHovered;
              const opacity =
                isHovered || isSelected || seg.isCurrent
                  ? 1
                  : seg.progressStatus === "completed"
                  ? 0.82
                  : seg.progressStatus === "unscheduled"
                  ? 0.65
                  : 0.72;

              return (
                <path
                  key={seg.id}
                  d={describeArc(110, 110, 84, seg.startAngle, seg.endAngle)}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={isHighlighted ? "22" : "17"}
                  strokeLinecap="round"
                  opacity={opacity}
                  filter={seg.isCurrent || isSelected ? "url(#soraPhaseGlow)" : undefined}
                  className={styles.cycleWheelSegment}
                  tabIndex={0}
                  role="button"
                  aria-label={`${seg.name}${
                    seg.hasDates
                      ? `, ${formatShortDisplayDate(seg.startDate)} to ${formatShortDisplayDate(
                          seg.endDate
                        )}, ${seg.durationDays} days, ${seg.isEstimate ? "estimated" : "recorded"}`
                      : ", click to learn about this phase"
                  }`}
                  aria-pressed={isSelected}
                  onMouseEnter={() => setHoveredPhaseId(seg.id)}
                  onMouseLeave={() => setHoveredPhaseId((curr) => (curr === seg.id ? null : curr))}
                  onFocus={() => setHoveredPhaseId(seg.id)}
                  onBlur={() => setHoveredPhaseId((curr) => (curr === seg.id ? null : curr))}
                  onClick={() => handleSelectPhase(seg.id)}
                  onKeyDown={(e) => handleSegmentKeyDown(e, seg.id)}
                />
              );
            })}

            {/* Today's Position Marker (Active / Past Cycle only) */}
            {markerPos && (
              <g aria-hidden="true">
                <circle cx={markerPos.x} cy={markerPos.y} r="9" fill="#FFFFFF" stroke="#3C1628" strokeWidth="3" />
                <circle cx={markerPos.x} cy={markerPos.y} r="3.5" fill="#BD6578" />
              </g>
            )}
          </svg>

          {/* Dynamic Wheel Centre */}
          <div
            style={{
              position: "absolute",
              inset: "38px",
              borderRadius: "50%",
              background: "#FAF7F2",
              border: "1px solid #EFE7DE",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              textAlign: "center",
              padding: "10px",
              pointerEvents: "none",
            }}
          >
            {inspectedSegment ? (
              <>
                <span
                  style={{
                    fontSize: "0.66rem",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.06em",
                    color: inspectedSegment.color,
                  }}
                >
                  {inspectedSegment.shortName} Phase
                </span>
                <span
                  style={{
                    fontFamily: "var(--font-display, Georgia, serif)",
                    fontSize: "1.15rem",
                    fontWeight: 700,
                    color: "#3C1628",
                    lineHeight: 1.2,
                    margin: "3px 0",
                  }}
                >
                  {inspectedSegment.hasDates
                    ? `${inspectedSegment.durationDays} day${
                        inspectedSegment.durationDays === 1 ? "" : "s"
                      }`
                    : "Phase Guide"}
                </span>
                <span style={{ fontSize: "0.7rem", color: "#5C5658", lineHeight: 1.3 }}>
                  {inspectedSegment.hasDates
                    ? inspectedSegment.startDate === inspectedSegment.endDate
                      ? formatShortDisplayDate(inspectedSegment.startDate)
                      : `${formatShortDisplayDate(
                          inspectedSegment.startDate
                        )} – ${formatShortDisplayDate(inspectedSegment.endDate)}`
                    : "Needs 2+ cycles"}
                </span>
                <span
                  style={{
                    marginTop: "4px",
                    fontSize: "0.64rem",
                    fontWeight: 700,
                    padding: "1px 6px",
                    borderRadius: "999px",
                    background: "#FFFFFF",
                    color: "#7D7075",
                    border: "1px solid #E9E2D9",
                  }}
                >
                  {inspectedSegment.hasDates
                    ? inspectedSegment.isEstimate
                      ? "Estimated"
                      : "Recorded"
                    : "Educational"}
                </span>
              </>
            ) : isUpcoming ? (
              <>
                <span style={{ fontSize: "0.65rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "#BD6578" }}>
                  UPCOMING PERIOD
                </span>
                <span
                  style={{
                    fontFamily: "var(--font-display, Georgia, serif)",
                    fontSize: "1.35rem",
                    fontWeight: 700,
                    color: "#3C1628",
                    lineHeight: 1.15,
                    margin: "3px 0",
                  }}
                >
                  In {daysUntilUpcomingPeriod} day{daysUntilUpcomingPeriod === 1 ? "" : "s"}
                </span>
                <span style={{ fontSize: "0.72rem", color: "#5C5658", fontWeight: 600 }}>
                  {formatShortDisplayDate(upcomingPeriodCycle?.period_start)} (Recorded)
                </span>
              </>
            ) : cycleState === CYCLE_STATES.ACTIVE_CYCLE && currentCycleDay !== null ? (
              <>
                <span style={{ fontSize: "0.66rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.07em", color: "#7D7075" }}>
                  CYCLE DAY
                </span>
                <span
                  style={{
                    fontFamily: "var(--font-display, Georgia, serif)",
                    fontSize: "1.85rem",
                    fontWeight: 700,
                    color: "#3C1628",
                    lineHeight: 1.1,
                    margin: "2px 0",
                  }}
                >
                  Day {currentCycleDay}
                </span>
                {currentPhase && (
                  <span style={{ fontSize: "0.74rem", fontWeight: 700, color: currentPhase.id === "follicular" ? "#B85D6F" : wheel.segments.find((s) => s.id === currentPhase.id)?.color || "#3C1628" }}>
                    {currentPhase.name} Phase
                  </span>
                )}
                {daysUntilNextPeriod !== null && daysUntilNextPeriod >= 0 && (
                  <span style={{ fontSize: "0.68rem", color: "#7D7075", marginTop: "3px" }}>
                    Next period in {daysUntilNextPeriod}d
                  </span>
                )}
              </>
            ) : isInsufficient ? (
              <>
                <span style={{ fontSize: "0.62rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "#BD6578" }}>
                  BUILDING YOUR CYCLE HISTORY
                </span>
                <span
                  style={{
                    fontFamily: "var(--font-display, Georgia, serif)",
                    fontSize: "1.05rem",
                    fontWeight: 700,
                    color: "#3C1628",
                    lineHeight: 1.2,
                    margin: "4px 0",
                  }}
                >
                  {currentCycleDay ? `Day ${currentCycleDay}` : `${totalCycles} Cycle Logged`}
                </span>
                <span style={{ fontSize: "0.68rem", color: "#5C5658", lineHeight: 1.3 }}>
                  Log 2+ periods for personalised estimates
                </span>
              </>
            ) : (
              <>
                <span style={{ fontSize: "0.65rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "#7D7075" }}>
                  NO CYCLE DATA
                </span>
                <span
                  style={{
                    fontFamily: "var(--font-display, Georgia, serif)",
                    fontSize: "1rem",
                    fontWeight: 700,
                    color: "#3C1628",
                    marginTop: "4px",
                  }}
                >
                  Log Period Start
                </span>
              </>
            )}
          </div>

          {/* Hover Tooltip */}
          {hoveredSegment && (
            <div
              role="tooltip"
              style={{
                position: "absolute",
                left: "50%",
                bottom: "calc(100% + 6px)",
                transform: "translateX(-50%)",
                background: "#FFFFFF",
                border: "1px solid #E9E2D9",
                borderRadius: "10px",
                padding: "8px 11px",
                boxShadow: "0 6px 18px rgba(60, 22, 40, 0.1)",
                fontSize: "0.75rem",
                color: "#3C1628",
                whiteSpace: "nowrap",
                zIndex: 10,
                pointerEvents: "none",
              }}
            >
              <strong>{hoveredSegment.name}</strong>
              {hoveredSegment.hasDates
                ? ` • ${
                    hoveredSegment.startDate === hoveredSegment.endDate
                      ? formatShortDisplayDate(hoveredSegment.startDate)
                      : `${formatShortDisplayDate(
                          hoveredSegment.startDate
                        )} – ${formatShortDisplayDate(hoveredSegment.endDate)}`
                  } (${hoveredSegment.durationDays}d, ${
                    hoveredSegment.isEstimate ? "Estimated" : "Recorded"
                  })`
                : " • Click to view phase guide"}
            </div>
          )}
        </div>

        {/* Synchronized Clickable Phase Legend Pills */}
        <div
          role="group"
          aria-label="Cycle phase selector"
          style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "6px" }}
        >
          {wheel.segments.map((seg) => {
            const isSelected = selectedPhaseId === seg.id || inspectedPhaseId === seg.id;
            return (
              <button
                key={seg.id}
                type="button"
                onClick={() => handleSelectPhase(seg.id)}
                onMouseEnter={() => setHoveredPhaseId(seg.id)}
                onMouseLeave={() => setHoveredPhaseId((curr) => (curr === seg.id ? null : curr))}
                aria-pressed={isSelected}
                className={styles.cycleWheelPill}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "6px 11px",
                  borderRadius: "999px",
                  border: isSelected ? `1.5px solid ${seg.color}` : "1px solid #EAE0D8",
                  background: isSelected ? seg.tint : "#FAF7F2",
                  color: "#3C1628",
                  fontSize: "0.76rem",
                  fontWeight: isSelected ? 700 : 600,
                  cursor: "pointer",
                  minHeight: "32px",
                }}
              >
                <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: seg.color }} />
                {seg.shortName}
              </button>
            );
          })}
        </div>

        {inspectedSegment && (
          <button
            type="button"
            onClick={() => setInspectedPhaseId(null)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              background: "none",
              border: "none",
              color: "#BD6578",
              fontSize: "0.75rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <RotateCcw size={12} aria-hidden="true" />
            Reset wheel centre to current status
          </button>
        )}
      </div>

      {/* Right: Key Cycle Dates & Certainty Labels */}
      <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
          <h2
            style={{
              margin: 0,
              fontFamily: "var(--font-display, Georgia, serif)",
              fontSize: "1.22rem",
              color: "#3C1628",
            }}
          >
            Your Cycle Overview
          </h2>
          <span
            style={{
              fontSize: "0.7rem",
              fontWeight: 600,
              color: "#7D7075",
              display: "inline-flex",
              alignItems: "center",
              gap: "4px",
            }}
          >
            <Info size={13} aria-hidden="true" /> Recorded vs. Estimated
          </span>
        </div>

        <div style={{ display: "grid", gap: "10px" }}>
          {isUpcoming && (
            <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px 12px", borderRadius: "10px", background: "#F8ECEE", border: "1px solid #E8C9CF" }}>
              <CalendarDays size={17} color="#BD6578" aria-hidden="true" />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: "0.74rem", color: "#7D7075" }}>Upcoming Period</div>
                <div style={{ fontSize: "0.94rem", fontWeight: 700, color: "#3C1628" }}>
                  {formatFullDisplayDate(upcomingPeriodCycle?.period_start)} (in {daysUntilUpcomingPeriod} day{daysUntilUpcomingPeriod === 1 ? "" : "s"})
                </div>
              </div>
              <span style={{ fontSize: "0.68rem", fontWeight: 700, padding: "2px 8px", borderRadius: "999px", background: "#FFFFFF", color: "#9C4355" }}>
                Recorded
              </span>
            </div>
          )}

          <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px 12px", borderRadius: "10px", background: "#FAF7F2", border: "1px solid #EFE7DE" }}>
            <CalendarDays size={17} color="#BD6578" aria-hidden="true" />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: "0.74rem", color: "#7D7075" }}>Last Recorded Period Start</div>
              <div style={{ fontSize: "0.94rem", fontWeight: 700, color: "#3C1628" }}>
                {lastPastCycle ? formatFullDisplayDate(lastPastCycle.period_start) : "None on or before today"}
              </div>
            </div>
            <span style={{ fontSize: "0.68rem", fontWeight: 700, padding: "2px 8px", borderRadius: "999px", background: "#F8ECEE", color: "#9C4355" }}>
              Recorded
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px 12px", borderRadius: "10px", background: "#FAF7F2", border: "1px solid #EFE7DE" }}>
            <Sparkles size={17} color="#A47BB8" aria-hidden="true" />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: "0.74rem", color: "#7D7075" }}>Estimated Ovulation</div>
              <div style={{ fontSize: "0.94rem", fontWeight: 700, color: "#3C1628" }}>
                {estimatedOvulationDate
                  ? formatFullDisplayDate(estimatedOvulationDate)
                  : "Needs 2+ valid cycles"}
              </div>
            </div>
            <span style={{ fontSize: "0.68rem", fontWeight: 700, padding: "2px 8px", borderRadius: "999px", background: "#F4EEF8", color: "#6F488A" }}>
              Estimate
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px 12px", borderRadius: "10px", background: "#FAF7F2", border: "1px solid #EFE7DE" }}>
            <Droplets size={17} color="#668B79" aria-hidden="true" />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: "0.74rem", color: "#7D7075" }}>
                {isUpcoming ? "Historical Avg. Cycle Length" : "Estimated Next Period"}
              </div>
              <div style={{ fontSize: "0.94rem", fontWeight: 700, color: "#3C1628" }}>
                {isUpcoming
                  ? averageCycleLength
                    ? `~${averageCycleLength} days (${totalCycles} cycles)`
                    : "Needs 2+ valid cycles"
                  : estimatedNextPeriodStart
                  ? formatFullDisplayDate(estimatedNextPeriodStart)
                  : "Needs 2+ valid cycles"}
              </div>
            </div>
            <span style={{ fontSize: "0.68rem", fontWeight: 700, padding: "2px 8px", borderRadius: "999px", background: "#EDF2EE", color: "#436150" }}>
              Estimate
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
