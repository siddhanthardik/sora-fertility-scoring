import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import path from "path";
import {
  shouldShowFertilityOnboarding,
  validateFertilityProfilePayload,
} from "../src/lib/journey/validation.js";
import { computeCycleAnalytics } from "../src/lib/journey/analytics.js";

describe("First-Login Fertility Profile Onboarding & Prediction Priority", () => {
  it("shows onboarding on first login and hides it after completion or deferral", () => {
    assert.equal(shouldShowFertilityOnboarding(null), true);
    assert.equal(shouldShowFertilityOnboarding({ fertility_onboarding_completed: false }), true);
    assert.equal(shouldShowFertilityOnboarding({ fertility_onboarding_completed: true }), false);
    assert.equal(
      shouldShowFertilityOnboarding({
        fertility_onboarding_completed: false,
        fertility_onboarding_deferred_at: "2026-12-08T10:00:00Z",
      }),
      false
    );
  });

  it("validates fertility profile payloads, rejects invalid/future dates, and allows skipping optional fields", () => {
    const emptyRes = validateFertilityProfilePayload({}, "2026-12-08");
    assert.equal(emptyRes.ok, true);
    assert.equal(emptyRes.value.fertility_goal, null);
    assert.equal(emptyRes.value.usual_cycle_length, null);

    const invalidDate = validateFertilityProfilePayload(
      { last_period_start: "2026-02-30" },
      "2026-12-08"
    );
    assert.equal(invalidDate.ok, false);

    const futureDate = validateFertilityProfilePayload(
      { last_period_start: "2026-12-20" },
      "2026-12-08"
    );
    assert.equal(futureDate.ok, false);

    const badRange = validateFertilityProfilePayload(
      { shortest_cycle_length: 34, longest_cycle_length: 26 },
      "2026-12-08"
    );
    assert.equal(badRange.ok, false);

    const validFull = validateFertilityProfilePayload(
      {
        fertility_goal: "trying_to_conceive",
        last_period_start: "2026-12-01",
        usual_cycle_length: 28,
        cycle_regularity: "very_regular",
        usual_period_duration: "4_5",
        tracks_ovulation_tests: true,
      },
      "2026-12-08"
    );
    assert.equal(validFull.ok, true);
    assert.equal(validFull.value.usual_cycle_length, 28);
    assert.equal(validFull.value.tracks_ovulation_tests, true);
  });

  it("produces no fabricated predictions when cycle length is missing", () => {
    const res = computeCycleAnalytics([], "2026-12-08", [], {
      last_period_start: "2026-12-01",
      usual_cycle_length: null,
    });
    assert.equal(res.predictionSource, "none");
    assert.equal(res.averageCycleLength, null);
    assert.equal(res.estimatedNextPeriodStart, null);
    assert.equal(res.estimatedOvulationDate, null);
    assert.equal(res.currentCycleDay, 8);
  });

  it("uses user-reported cycle length for initial estimates with 0 or 1 recorded periods", () => {
    const zeroCycles = computeCycleAnalytics([], "2026-12-08", [], {
      last_period_start: "2026-11-28",
      usual_cycle_length: 30,
    });
    assert.equal(zeroCycles.predictionSource, "user_reported");
    assert.equal(zeroCycles.isUserReportedEstimate, true);
    assert.equal(zeroCycles.hasReliablePersonalAverage, false);
    assert.equal(zeroCycles.averageCycleLength, 30);
    assert.equal(zeroCycles.estimatedNextPeriodStart, "2026-12-28");
    assert.equal(zeroCycles.estimatedOvulationDate, "2026-12-14");
    assert.equal(zeroCycles.fertileWindowStart, "2026-12-09");

    // Updating usual_cycle_length recalculates predictions immediately
    const updatedProfile = computeCycleAnalytics([], "2026-12-08", [], {
      last_period_start: "2026-11-28",
      usual_cycle_length: 28,
    });
    assert.equal(updatedProfile.estimatedNextPeriodStart, "2026-12-26");
    assert.equal(updatedProfile.estimatedOvulationDate, "2026-12-12");
  });

  it("distinguishes 1 period (no historical average), 2 periods (1 observed interval), and 3+ periods (reliable personal average)", () => {
    const onePeriod = computeCycleAnalytics([{ period_start: "2026-12-01" }], "2026-12-08");
    assert.equal(onePeriod.observedIntervalsCount, 0);
    assert.equal(onePeriod.hasReliablePersonalAverage, false);
    assert.equal(onePeriod.averageCycleLength, null);

    const twoPeriods = computeCycleAnalytics(
      [{ period_start: "2026-11-01" }, { period_start: "2026-11-29" }],
      "2026-12-08"
    );
    assert.equal(twoPeriods.observedIntervalsCount, 1);
    assert.equal(twoPeriods.observedIntervalDays, 28);
    assert.equal(twoPeriods.hasReliablePersonalAverage, false);
    assert.equal(twoPeriods.predictionSource, "single_observed_interval");

    const threePeriods = computeCycleAnalytics(
      [
        { period_start: "2026-10-01" },
        { period_start: "2026-10-29" },
        { period_start: "2026-11-28" },
      ],
      "2026-12-08"
    );
    assert.equal(threePeriods.observedIntervalsCount, 2);
    assert.equal(threePeriods.hasReliablePersonalAverage, true);
    assert.equal(threePeriods.predictionSource, "recorded_history");
    assert.equal(threePeriods.averageCycleLength, 29);
  });

  it("enforces duplicate-prevention, authenticated email, RLS, and draft persistence in onboarding route, wizard, and SQL migration", () => {
    const routeSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/my-journey/onboarding/route.js"),
      "utf8"
    );
    assert.ok(routeSrc.includes("requireConsumerContext"));
    assert.ok(routeSrc.includes("ctx.user.email"));
    assert.ok(routeSrc.includes('onConflict: "user_id"'));
    assert.ok(routeSrc.includes('.eq("period_start", validation.value.last_period_start)'));

    const wizardSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/my-journey/onboarding/FertilityOnboardingWizard.js"),
      "utf8"
    );
    assert.ok(wizardSrc.includes("sessionStorage"));
    assert.ok(wizardSrc.includes("I&apos;ll do this later"));
    assert.ok(wizardSrc.includes("Create My Fertility Profile"));

    const sql = fs.readFileSync(
      path.join(process.cwd(), "supabase/phase8_fertility_onboarding.sql"),
      "utf8"
    );
    assert.ok(sql.includes("fertility_onboarding_completed"));
    assert.ok(sql.includes("ENABLE ROW LEVEL SECURITY"));
    assert.ok(sql.includes("auth.uid() = user_id"));
  });
});
