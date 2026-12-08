"use client";

import Link from "next/link";
import { ArrowRight, CalendarRange, Droplets, FlaskConical, Leaf, Sparkles } from "lucide-react";
import {
  CYCLE_STATES,
  formatFullDisplayDate,
  formatShortDisplayDate,
} from "@/lib/journey/analytics";

function formatCountdown(days, pastPrefix = "days ago", futurePrefix = "In") {
  if (days === null || days === undefined) return "Insufficient data";
  if (days === 0) return "Estimated today";
  if (days > 0) return `${futurePrefix} ${days} day${days === 1 ? "" : "s"}`;
  const abs = Math.abs(days);
  return `${abs} ${pastPrefix}`;
}

export default function FertilityPredictionCards({
  cycleAnalytics,
  onOpenOvulationModal,
  onOpenPlanner,
}) {
  const {
    cycleState,
    fertileWindowStart,
    fertileWindowEnd,
    isInFertileWindow,
    daysUntilFertileStart,
    daysRemainingInFertileWindow,
    estimatedOvulationDate,
    daysUntilOvulation,
    estimatedNextPeriodStart,
    daysUntilNextPeriod,
    averageCycleLength,
    latestOvulationTest,
  } = cycleAnalytics;

  const isUpcoming = cycleState === CYCLE_STATES.UPCOMING_PERIOD;

  return (
    <section aria-label="Fertile window and ovulation planner" style={{ display: "grid", gap: "14px" }}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: "16px",
        }}
      >
        {/* A. Fertile Window (Most prominent) */}
        <article
          style={{
            background: "linear-gradient(160deg, #F4F8F5 0%, #FFFFFF 70%)",
            border: "1px solid #C6D8CC",
            borderRadius: "16px",
            padding: "20px",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "7px", fontSize: "0.86rem", fontWeight: 700, color: "#3C1628" }}>
              <span style={{ width: "28px", height: "28px", borderRadius: "8px", background: "#E5EFE8", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
                <Leaf size={15} color="#436150" aria-hidden="true" />
              </span>
              Fertile Window
            </span>
            <span style={{ fontSize: "0.7rem", fontWeight: 700, padding: "3px 8px", borderRadius: "999px", background: "#EDF2EE", color: "#436150" }}>
              Estimate
            </span>
          </div>

          <div
            style={{
              fontFamily: "var(--font-display, Georgia, serif)",
              fontSize: "1.45rem",
              fontWeight: 700,
              color: "#3C1628",
              lineHeight: 1.2,
            }}
          >
            {fertileWindowStart && fertileWindowEnd
              ? `${formatShortDisplayDate(fertileWindowStart)} – ${formatShortDisplayDate(fertileWindowEnd)}`
              : "Log 2+ cycles"}
          </div>

          <div>
            {isInFertileWindow ? (
              <span
                style={{
                  display: "inline-block",
                  fontSize: "0.76rem",
                  fontWeight: 700,
                  padding: "4px 10px",
                  borderRadius: "999px",
                  background: "#5E7C6B",
                  color: "#FFFFFF",
                }}
              >
                Active ({daysRemainingInFertileWindow} day{daysRemainingInFertileWindow === 1 ? "" : "s"} left)
              </span>
            ) : (
              <span
                style={{
                  display: "inline-block",
                  fontSize: "0.76rem",
                  fontWeight: 600,
                  padding: "4px 10px",
                  borderRadius: "999px",
                  background: "#EDF2EE",
                  color: "#436150",
                }}
              >
                {daysUntilFertileStart !== null
                  ? formatCountdown(daysUntilFertileStart)
                  : "Needs cycle history"}
              </span>
            )}
          </div>

          <p style={{ margin: 0, fontSize: "0.83rem", color: "#5C5658", lineHeight: 1.45 }}>
            Pregnancy is more likely during this estimated window leading up to ovulation.
          </p>

          <button
            type="button"
            onClick={onOpenPlanner}
            style={{
              marginTop: "auto",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "6px",
              padding: "9px 14px",
              borderRadius: "10px",
              border: "1px solid #5E7C6B",
              background: "#FFFFFF",
              color: "#3C1628",
              fontSize: "0.84rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <CalendarRange size={15} color="#5E7C6B" aria-hidden="true" />
            View Fertility Planner
          </button>
        </article>

        {/* B. Estimated Ovulation */}
        <article
          style={{
            background: "linear-gradient(160deg, #FBF5F7 0%, #FFFFFF 70%)",
            border: "1px solid #E8C9CF",
            borderRadius: "16px",
            padding: "20px",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "7px", fontSize: "0.86rem", fontWeight: 700, color: "#3C1628" }}>
              <span style={{ width: "28px", height: "28px", borderRadius: "8px", background: "#F4EEF8", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
                <Sparkles size={15} color="#8B5FA8" aria-hidden="true" />
              </span>
              Estimated Ovulation
            </span>
            <span style={{ fontSize: "0.7rem", fontWeight: 700, padding: "3px 8px", borderRadius: "999px", background: "#F4EEF8", color: "#6F488A" }}>
              Estimate
            </span>
          </div>

          <div
            style={{
              fontFamily: "var(--font-display, Georgia, serif)",
              fontSize: "1.45rem",
              fontWeight: 700,
              color: "#3C1628",
              lineHeight: 1.2,
            }}
          >
            {estimatedOvulationDate
              ? formatFullDisplayDate(estimatedOvulationDate)
              : "Log 2+ cycles"}
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", alignItems: "center" }}>
            <span
              style={{
                display: "inline-block",
                fontSize: "0.76rem",
                fontWeight: 600,
                padding: "4px 10px",
                borderRadius: "999px",
                background: "#F8ECEE",
                color: "#9C4355",
              }}
            >
              {formatCountdown(daysUntilOvulation)}
            </span>
            {latestOvulationTest && (
              <span
                style={{
                  display: "inline-block",
                  fontSize: "0.74rem",
                  fontWeight: 700,
                  padding: "4px 9px",
                  borderRadius: "999px",
                  background: latestOvulationTest.isPositive ? "#EDF2EE" : "#FAF7F2",
                  color: latestOvulationTest.isPositive ? "#436150" : "#5C5658",
                  border: "1px solid #D8CEBE",
                }}
              >
                LH Test: {latestOvulationTest.result} ({formatShortDisplayDate(latestOvulationTest.date)})
              </span>
            )}
          </div>

          <p style={{ margin: 0, fontSize: "0.83rem", color: "#5C5658", lineHeight: 1.45 }}>
            Estimated ~14 days before your {isUpcoming ? "upcoming" : "predicted next"} period. Calendar dates cannot confirm ovulation.
          </p>

          <button
            type="button"
            onClick={onOpenOvulationModal}
            style={{
              marginTop: "auto",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "6px",
              padding: "9px 14px",
              borderRadius: "10px",
              border: "1px solid #D6CCC0",
              background: "#FFFFFF",
              color: "#3C1628",
              fontSize: "0.84rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <FlaskConical size={15} color="#8B5FA8" aria-hidden="true" />
            Record Ovulation Test
          </button>
        </article>

        {/* C. Next / Upcoming Period */}
        <article
          style={{
            background: "#FFFFFF",
            border: "1px solid #E9E2D9",
            borderRadius: "16px",
            padding: "20px",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "7px", fontSize: "0.86rem", fontWeight: 700, color: "#3C1628" }}>
              <span style={{ width: "28px", height: "28px", borderRadius: "8px", background: "#F8ECEE", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
                <Droplets size={15} color="#B85D6F" aria-hidden="true" />
              </span>
              {isUpcoming ? "Upcoming Period" : "Next Period"}
            </span>
            <span
              style={{
                fontSize: "0.7rem",
                fontWeight: 700,
                padding: "3px 8px",
                borderRadius: "999px",
                background: isUpcoming ? "#F8ECEE" : "#FAF7F2",
                color: isUpcoming ? "#9C4355" : "#7D7075",
                border: isUpcoming ? "1px solid #E8C9CF" : "1px solid #E9E2D9",
              }}
            >
              {isUpcoming ? "Recorded" : "Estimate"}
            </span>
          </div>

          <div
            style={{
              fontFamily: "var(--font-display, Georgia, serif)",
              fontSize: "1.45rem",
              fontWeight: 700,
              color: "#3C1628",
              lineHeight: 1.2,
            }}
          >
            {estimatedNextPeriodStart
              ? formatFullDisplayDate(estimatedNextPeriodStart)
              : "Log 2+ cycles"}
          </div>

          <div>
            <span
              style={{
                display: "inline-block",
                fontSize: "0.76rem",
                fontWeight: 600,
                padding: "4px 10px",
                borderRadius: "999px",
                background: "#FAF7F2",
                color: "#5C5658",
                border: "1px solid #E9E2D9",
              }}
            >
              {formatCountdown(daysUntilNextPeriod)}
            </span>
          </div>

          <p style={{ margin: 0, fontSize: "0.83rem", color: "#5C5658", lineHeight: 1.45 }}>
            {isUpcoming
              ? averageCycleLength
                ? `Recorded on your cycle log. Historical avg: ~${averageCycleLength} days.`
                : "Recorded as an upcoming period start on your cycle log."
              : averageCycleLength
              ? `Based on your personal average cycle length (~${averageCycleLength} days).`
              : "Record at least two period start dates to calculate your personal cycle average."}
          </p>

          <Link
            href="/my-journey/cycle"
            style={{
              marginTop: "auto",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "6px",
              padding: "9px 14px",
              borderRadius: "10px",
              border: "1px solid #E9E2D9",
              background: "#FAF7F2",
              color: "#3C1628",
              fontSize: "0.84rem",
              fontWeight: 600,
              textDecoration: "none",
            }}
          >
            View Cycle History
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </article>
      </div>
    </section>
  );
}
