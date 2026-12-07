import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { calculateOvulationWindow } from "../src/lib/ovulation.js";

describe("Ovulation Calculator — Six-Day Fertile Window", () => {
  it("calculates a 6-day fertile window ending on ovulation day for a 28-day cycle", () => {
    const res = calculateOvulationWindow({
      lastPeriod: "2026-03-01",
      cycleLength: 28,
      locale: "en-US",
    });

    assert.deepEqual(res, {
      ovulation: "March 15",
      windowStart: "March 10",
      windowEnd: "March 15",
      nextPeriod: "March 29",
      cycleDays: 28,
      windowDayStart: 9,
      windowDayEnd: 14,
    });
  });

  it("calculates a 6-day fertile window for a short 21-day cycle", () => {
    const res = calculateOvulationWindow({
      lastPeriod: "2026-03-01",
      cycleLength: 21,
      locale: "en-US",
    });

    assert.deepEqual(res, {
      ovulation: "March 8",
      windowStart: "March 3",
      windowEnd: "March 8",
      nextPeriod: "March 22",
      cycleDays: 21,
      windowDayStart: 2,
      windowDayEnd: 7,
    });
  });

  it("calculates a 6-day fertile window for a long 40-day cycle", () => {
    const res = calculateOvulationWindow({
      lastPeriod: "2026-03-01",
      cycleLength: 40,
      locale: "en-US",
    });

    assert.deepEqual(res, {
      ovulation: "March 27",
      windowStart: "March 22",
      windowEnd: "March 27",
      nextPeriod: "April 10",
      cycleDays: 40,
      windowDayStart: 21,
      windowDayEnd: 26,
    });
  });

  it("handles month and year boundaries cleanly (December -> January)", () => {
    const res = calculateOvulationWindow({
      lastPeriod: "2026-12-20",
      cycleLength: 28,
      locale: "en-US",
    });

    assert.deepEqual(res, {
      ovulation: "January 3",
      windowStart: "December 29",
      windowEnd: "January 3",
      nextPeriod: "January 17",
      cycleDays: 28,
      windowDayStart: 9,
      windowDayEnd: 14,
    });
  });

  it("handles leap-year February 29 boundaries accurately", () => {
    const res = calculateOvulationWindow({
      lastPeriod: "2024-02-15",
      cycleLength: 28,
      locale: "en-US",
    });

    assert.deepEqual(res, {
      ovulation: "February 29",
      windowStart: "February 24",
      windowEnd: "February 29",
      nextPeriod: "March 14",
      cycleDays: 28,
      windowDayStart: 9,
      windowDayEnd: 14,
    });
  });

  it("returns null for empty, malformed, or out-of-range inputs", () => {
    assert.equal(calculateOvulationWindow({ lastPeriod: "", cycleLength: 28 }), null);
    assert.equal(calculateOvulationWindow({ lastPeriod: "2026-02-30", cycleLength: 28 }), null);
    assert.equal(calculateOvulationWindow({ lastPeriod: "2026-03-01", cycleLength: 19 }), null);
    assert.equal(calculateOvulationWindow({ lastPeriod: "2026-03-01", cycleLength: 46 }), null);
  });
});
