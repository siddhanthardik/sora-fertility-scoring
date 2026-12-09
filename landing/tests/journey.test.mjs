import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import path from "path";
import {
  CYCLE_STATES,
  addDaysIso,
  buildCycleWheelSegments,
  computeCycleAnalytics,
  computeWellnessAnalytics,
  diffDaysCalendar,
  extractOvulationObservations,
  formatDateRangeDisplay,
  formatDisplayDate,
  formatLocalIsoDate,
  parseIsoDate,
} from "../src/lib/journey/analytics.js";

describe("Consumer Panel Fertility Intelligence — Cycle States & Date Accuracy", () => {
  it("handles new user with no cycle records (NO_CYCLE_DATA)", () => {
    const res = computeCycleAnalytics([], "2026-12-08");
    assert.equal(res.cycleState, CYCLE_STATES.NO_CYCLE_DATA);
    assert.equal(res.totalCycles, 0);
    assert.equal(res.latestCycle, null);
    assert.equal(res.currentCycleDay, null);
    assert.equal(res.hasSufficientPredictionData, false);
    assert.deepEqual(res.lengthSeries, []);
    assert.equal(res.averageCycleLength, null);
    assert.equal(res.estimatedNextPeriodStart, null);
    assert.equal(res.estimatedOvulationDate, null);
    assert.equal(res.fertileWindowStart, null);
    assert.equal(res.fertileWindowEnd, null);
    assert.deepEqual(res.phases, []);
    assert.equal(res.currentPhase, null);
  });

  it("handles user with one valid past cycle (INSUFFICIENT_HISTORY) without fabricating predictions", () => {
    const res = computeCycleAnalytics([{ period_start: "2026-12-06" }], "2026-12-08");
    assert.equal(res.cycleState, CYCLE_STATES.INSUFFICIENT_HISTORY);
    assert.equal(res.totalCycles, 1);
    assert.equal(res.currentCycleDay, 3);
    assert.equal(res.hasSufficientPredictionData, false);
    assert.equal(res.averageCycleLength, null);
    assert.equal(res.estimatedNextPeriodStart, null);
    assert.equal(res.estimatedOvulationDate, null);
    assert.equal(res.fertileWindowStart, null);
    assert.equal(res.phases.length, 1);
    assert.equal(res.phases[0].id, "menstrual");
    assert.equal(res.currentPhase?.id, "menstrual");
  });

  it("computes ACTIVE_CYCLE, cycle length, estimated next period, ovulation (~14d prior), fertile window, and 4 phases for 2+ valid cycles", () => {
    const cycles = [
      { period_start: "2026-10-01" },
      { period_start: "2026-10-29" },
      { period_start: "2026-11-28" },
    ];
    const res = computeCycleAnalytics(cycles, "2026-12-08");
    assert.equal(res.cycleState, CYCLE_STATES.ACTIVE_CYCLE);
    assert.equal(res.totalCycles, 3);
    assert.equal(res.hasSufficientPredictionData, true);
    assert.equal(res.currentCycleDay, 11);
    assert.equal(res.averageCycleLength, 29);
    assert.equal(res.regularityLabel, "Consistent");
    assert.equal(res.cycleVariationDays, 2);
    assert.equal(res.estimatedNextPeriodStart, "2026-12-27");
    assert.equal(res.estimatedOvulationDate, "2026-12-13");
    assert.equal(res.fertileWindowStart, "2026-12-08");
    assert.equal(res.fertileWindowEnd, "2026-12-13");
    assert.equal(res.isInFertileWindow, true);
    assert.equal(res.daysRemainingInFertileWindow, 6);
    assert.deepEqual(
      res.phases.map((p) => p.id),
      ["menstrual", "follicular", "ovulation", "luteal"]
    );
    assert.equal(res.currentPhase?.id, "follicular");
  });

  it("handles future recorded period start (UPCOMING_PERIOD) without treating it as an active cycle start", () => {
    // Regression test for reported bug:
    // Today is Dec 8, 2026; user has Nov 22 and Dec 19 recorded (27-day interval)
    const cycles = [
      { period_start: "2026-11-22" },
      { period_start: "2026-12-19" },
    ];
    const res = computeCycleAnalytics(cycles, "2026-12-08");
    assert.equal(res.cycleState, CYCLE_STATES.UPCOMING_PERIOD);
    assert.equal(res.totalCycles, 2);
    assert.equal(res.lastPastCycle?.period_start, "2026-11-22");
    assert.equal(res.upcomingPeriodCycle?.period_start, "2026-12-19");
    assert.equal(res.daysUntilUpcomingPeriod, 11);
    assert.equal(res.averageCycleLength, 27);
    assert.equal(res.currentCycleDay, null);
    assert.equal(res.currentPhase, null);
    assert.deepEqual(res.phases, []);
    assert.equal(res.estimatedNextPeriodStart, "2026-12-19");
    assert.equal(res.estimatedOvulationDate, "2026-12-05");
  });

  it("handles single future period record cleanly as UPCOMING_PERIOD without currentCycleDay", () => {
    const res = computeCycleAnalytics([{ period_start: "2026-12-19" }], "2026-12-08");
    assert.equal(res.cycleState, CYCLE_STATES.UPCOMING_PERIOD);
    assert.equal(res.lastPastCycle, null);
    assert.equal(res.upcomingPeriodCycle?.period_start, "2026-12-19");
    assert.equal(res.currentCycleDay, null);
    assert.equal(res.currentPhase, null);
    assert.equal(res.averageCycleLength, null);
  });

  it("handles irregular cycle lengths and suppresses ovulation estimate for very short (<21d) averages", () => {
    const irregular = [
      { period_start: "2026-09-01" },
      { period_start: "2026-09-26" },
      { period_start: "2026-11-01" },
    ];
    const resIrr = computeCycleAnalytics(irregular, "2026-11-10");
    assert.equal(resIrr.cycleState, CYCLE_STATES.ACTIVE_CYCLE);
    assert.equal(resIrr.regularityLabel, "Irregular");
    assert.equal(resIrr.cycleVariationDays, 11);

    const veryShort = [
      { period_start: "2026-11-01" },
      { period_start: "2026-11-19" },
    ];
    const resShort = computeCycleAnalytics(veryShort, "2026-11-25");
    assert.equal(resShort.averageCycleLength, 18);
    assert.equal(resShort.estimatedOvulationDate, null);
    assert.equal(resShort.fertileWindowStart, null);
  });

  it("handles local timezone dates, month boundaries, and year boundaries without UTC shifts", () => {
    // 2026-12-31 23:45 local time must format as 2026-12-31 locally
    const localLateNight = new Date(2026, 11, 31, 23, 45, 0);
    assert.equal(formatLocalIsoDate(localLateNight), "2026-12-31");
    assert.equal(addDaysIso("2026-11-30", 1), "2026-12-01");
    assert.equal(addDaysIso("2026-12-31", 1), "2027-01-01");
    assert.equal(diffDaysCalendar("2027-01-02", "2026-12-31"), 2);
    assert.equal(parseIsoDate("2026-02-30"), null);
  });

  it("extracts ovulation test observations without overwriting historical cycle records", () => {
    const cycles = [
      { period_start: "2026-11-01" },
      { period_start: "2026-11-29" },
    ];
    const journal = [
      {
        entry_date: "2026-12-11",
        symptoms: ["Ovulation Test: Positive", "Bloating"],
        notes: "Afternoon LH strip positive",
      },
      {
        entry_date: "2026-12-10",
        symptoms: ["Ovulation Test: Negative"],
        notes: "",
      },
    ];
    const obs = extractOvulationObservations(journal);
    assert.equal(obs.length, 2);
    assert.equal(obs[0].result, "Positive");
    assert.equal(obs[0].isPositive, true);

    const res = computeCycleAnalytics(cycles, "2026-12-12", journal);
    assert.equal(res.latestOvulationTest?.result, "Positive");
    assert.equal(res.latestPositiveOvulationTest?.date, "2026-12-11");
    assert.equal(res.averageCycleLength, 28);
  });

  it("filters journal entries by rangeDays and aggregates energy, moods, and symptoms", () => {
    const journal = [
      {
        entry_date: "2026-10-01",
        energy_level: 2,
        mood: "Tired",
        symptoms: ["Fatigue"],
      },
      {
        entry_date: "2026-12-03",
        energy_level: 4,
        mood: "Calm",
        symptoms: ["Bloating", "Headache"],
      },
      {
        entry_date: "2026-12-07",
        energy_level: 5,
        mood: "Calm",
        symptoms: ["Bloating"],
      },
    ];

    const res7 = computeWellnessAnalytics(journal, 7, "2026-12-08");
    assert.equal(res7.entryCount, 2);
    assert.equal(res7.avgEnergy, 4.5);
    assert.deepEqual(res7.moodCounts, [{ name: "Calm", count: 2 }]);
    assert.deepEqual(res7.symptomCounts[0], { name: "Bloating", count: 2 });

    const res90 = computeWellnessAnalytics(journal, 90, "2026-12-08");
    assert.equal(res90.entryCount, 3);
    assert.equal(res90.avgEnergy, 3.7);
  });

  it("includes cycleNumber, cycleId, startDate, and nextStartDate in lengthSeries for chart tooltips and navigation", () => {
    const cycles = [
      { id: "c1", period_start: "2026-10-01" },
      { id: "c2", period_start: "2026-10-29" },
      { id: "c3", period_start: "2026-11-27" },
    ];
    const res = computeCycleAnalytics(cycles, "2026-12-08");
    assert.equal(res.lengthSeries.length, 2);
    assert.equal(res.lengthSeries[0].cycleNumber, 1);
    assert.equal(res.lengthSeries[0].cycleId, "c1");
    assert.equal(res.lengthSeries[0].startDate, "2026-10-01");
    assert.equal(res.lengthSeries[0].nextStartDate, "2026-10-29");
    assert.equal(res.lengthSeries[0].cycleLength, 28);
    assert.equal(res.lengthSeries[1].cycleNumber, 2);
    assert.equal(res.lengthSeries[1].cycleId, "c2");
    assert.equal(res.lengthSeries[1].cycleLength, 29);
  });

  it("preserves missing days and null energy as null gaps (never zero) in dailySeries and handles empty journal", () => {
    const empty = computeWellnessAnalytics([], 30, "2026-12-08");
    assert.equal(empty.entryCount, 0);
    assert.equal(empty.avgEnergy, null);
    assert.deepEqual(empty.dailySeries, []);

    const journal = [
      { id: "j1", entry_date: "2026-12-05", energy_level: 4, mood: "Calm", symptoms: ["Bloating"] },
      { id: "j2", entry_date: "2026-12-07", energy_level: null, mood: "Low", symptoms: [] },
    ];
    const res = computeWellnessAnalytics(journal, 7, "2026-12-08");
    assert.equal(res.dailySeries.length, 3); // Dec 5, Dec 6 (gap), Dec 7
    assert.equal(res.dailySeries[0].energy, 4);
    assert.equal(res.dailySeries[0].entryId, "j1");
    // Dec 6 has no entry -> must be null, never 0
    assert.equal(res.dailySeries[1].hasEntry, false);
    assert.equal(res.dailySeries[1].energy, null);
    assert.equal(res.dailySeries[1].symptomCount, null);
    // Dec 7 has null energy_level -> must stay null, never 0
    assert.equal(res.dailySeries[2].hasEntry, true);
    assert.equal(res.dailySeries[2].energy, null);
    assert.equal(res.dailySeries[2].symptomCount, 0);
  });

  it("builds 4 proportional colour-coded wheel segments and todayAngle for different cycle lengths", () => {
    // 28-day cycle
    const analytics28 = computeCycleAnalytics(
      [{ period_start: "2026-11-01" }, { period_start: "2026-11-29" }],
      "2026-12-10"
    );
    const wheel28 = buildCycleWheelSegments(analytics28, "2026-12-10");
    assert.equal(wheel28.segments.length, 4);
    assert.deepEqual(
      wheel28.segments.map((s) => s.color),
      ["#BD6578", "#E8A0B0", "#A47BB8", "#668B79"]
    );
    assert.equal(wheel28.totalDays, 28);
    assert.ok(wheel28.todayAngle > 0 && wheel28.todayAngle < 360);
    assert.equal(wheel28.segments.filter((s) => s.isCurrent).length, 1);

    // 35-day cycle
    const analytics35 = computeCycleAnalytics(
      [{ period_start: "2026-10-01" }, { period_start: "2026-11-05" }],
      "2026-11-20"
    );
    const wheel35 = buildCycleWheelSegments(analytics35, "2026-11-20");
    assert.equal(wheel35.totalDays, 35);
    assert.ok(wheel35.segments[1].durationDays > wheel28.segments[1].durationDays);
  });

  it("omits todayAngle and active phase highlight for UPCOMING_PERIOD and avoids fabricated dates for INSUFFICIENT_HISTORY", () => {
    const upcoming = computeCycleAnalytics(
      [{ period_start: "2026-11-22" }, { period_start: "2026-12-19" }],
      "2026-12-08"
    );
    const wheelUpcoming = buildCycleWheelSegments(upcoming, "2026-12-08");
    assert.equal(wheelUpcoming.todayAngle, null);
    assert.equal(wheelUpcoming.segments.some((s) => s.isCurrent), false);

    const insufficient = computeCycleAnalytics([{ period_start: "2026-12-06" }], "2026-12-08");
    const wheelIns = buildCycleWheelSegments(insufficient, "2026-12-08");
    assert.equal(wheelIns.segments.length, 4);
    assert.equal(wheelIns.segments[0].hasDates, true);
    assert.equal(wheelIns.segments[1].hasDates, false);
    assert.equal(wheelIns.segments[2].hasDates, false);
    assert.equal(wheelIns.segments[3].hasDates, false);
  });

  it("exposes keyboard, hover tooltip, and responsive grid controls in CycleProgressRing", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "src/components/journey/CycleProgressRing.js"),
      "utf8"
    );
    assert.ok(src.includes('role="button"'));
    assert.ok(src.includes("tabIndex={0}"));
    assert.ok(src.includes("onKeyDown"));
    assert.ok(src.includes('role="tooltip"'));
    assert.ok(src.includes("repeat(auto-fit, minmax(260px, 1fr))"));
  });

  it("formats user-facing dates as '19 Dec 2026', '8 Dec 2026', and '19 Dec – 24 Dec 2026' without raw ISO exposure", () => {
    assert.equal(formatDisplayDate("2026-12-19"), "19 Dec 2026");
    assert.equal(formatDisplayDate("2026-12-08"), "8 Dec 2026");
    assert.equal(formatDateRangeDisplay("2026-12-19", "2026-12-24"), "19 Dec – 24 Dec 2026");
  });
});
