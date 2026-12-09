import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import path from "path";
import {
  areAssessmentVersionsCompatible,
  buildConsolidatedHealthReport,
  summarizeAssessmentResult,
  validateAssessmentSavePayload,
} from "../src/lib/journey/assessments.js";

describe("Assessments & Reports Integration", () => {
  it("validates and summarizes Fertility and PCOS assessment payloads", () => {
    const fert = validateAssessmentSavePayload({
      assessment_type: "fertility",
      answers: { age: 31, cycleReg: "regular" },
      result_snapshot: { category: "low", redCount: 0, amberCount: 1 },
      submission_key: "fert-key-1",
    });
    assert.equal(fert.ok, true);
    assert.equal(fert.value.assessment_type, "fertility");
    assert.equal(fert.value.assessment_version, "1.0");
    assert.ok(fert.value.result_summary.includes("Low Concern Profile"));

    const pcos = validateAssessmentSavePayload({
      assessment_type: "pcos",
      answers: { cycleLength: "irregular" },
      result_snapshot: {
        category: "Moderate Pattern Match",
        dominantPatternText: "Predominantly Metabolic Pattern: ...",
      },
      submission_key: "pcos-key-1",
    });
    assert.equal(pcos.ok, true);
    assert.equal(pcos.value.assessment_type, "pcos");
    assert.ok(pcos.value.result_summary.includes("Moderate Pattern Match"));

    const invalid = validateAssessmentSavePayload({
      assessment_type: "unknown",
      answers: {},
      result_snapshot: {},
    });
    assert.equal(invalid.ok, false);
  });

  it("checks assessment version compatibility accurately", () => {
    assert.equal(
      areAssessmentVersionsCompatible(
        { assessment_type: "pcos", assessment_version: "1.0" },
        { assessment_type: "pcos", assessment_version: "1.2" }
      ),
      true
    );
    assert.equal(
      areAssessmentVersionsCompatible(
        { assessment_type: "pcos", assessment_version: "1.0" },
        { assessment_type: "pcos", assessment_version: "2.0" }
      ),
      false
    );
    assert.equal(
      areAssessmentVersionsCompatible(
        { assessment_type: "pcos", assessment_version: "1.0" },
        { assessment_type: "fertility", assessment_version: "1.0" }
      ),
      false
    );
  });

  it("builds consolidated Health Report strictly from actual records, date ranges, and selected sections", () => {
    const report = buildConsolidatedHealthReport({
      profile: { display_name: "Saroj", fertility_goal: "trying_to_conceive" },
      assessments: [
        { id: "a1", assessment_type: "fertility", completed_at: "2026-12-01T10:00:00Z", result_summary: "Low Concern" },
        { id: "a2", assessment_type: "pcos", completed_at: "2026-10-01T10:00:00Z", result_summary: "Low Pattern Match" },
      ],
      cycles: [{ id: "c1", period_start: "2026-12-02" }],
      journal: [{ id: "j1", entry_date: "2026-12-03", mood: "Calm" }],
      medications: [],
      documents: [],
      appointments: [],
      fromDate: "2026-11-15",
      toDate: "2026-12-10",
      sections: ["assessments", "cycles", "medications"],
    });

    assert.equal(report.fertilityAssessments.length, 1);
    assert.equal(report.pcosAssessments.length, 0); // filtered out by fromDate
    assert.equal(report.cycles.length, 1);
    assert.equal(report.journal.length, 0); // excluded by sections
    assert.equal(report.medications.length, 0);
    assert.ok(report.disclaimer.includes("not a medical diagnosis"));
  });

  it("enforces authentication, user_id scoping, duplicate prevention, and RLS across APIs and SQL", () => {
    const listRoute = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/my-journey/assessments/route.js"),
      "utf8"
    );
    assert.ok(listRoute.includes("requireConsumerContext"));
    assert.ok(listRoute.includes('.eq("user_id", ctx.user.id)'));
    assert.ok(listRoute.includes("user_id: ctx.user.id"));
    assert.ok(listRoute.includes("submission_key"));

    const detailRoute = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/my-journey/assessments/[id]/route.js"),
      "utf8"
    );
    assert.ok(detailRoute.includes("requireConsumerContext"));
    assert.ok(detailRoute.includes('.eq("user_id", ctx.user.id)'));

    const sql = fs.readFileSync(
      path.join(process.cwd(), "supabase/phase9_consumer_assessment_history.sql"),
      "utf8"
    );
    assert.ok(sql.includes("ENABLE ROW LEVEL SECURITY"));
    assert.ok(sql.includes("auth.uid() = user_id"));
    assert.ok(sql.includes("REVOKE ALL ON public.consumer_assessment_results FROM PUBLIC, anon"));
    assert.ok(sql.includes("consumer_assessment_results_dedup_idx"));
  });

  it("supports public assessment conversion with consent via sessionStorage and updated 4-group navigation", () => {
    const promptSrc = fs.readFileSync(
      path.join(process.cwd(), "src/components/journey/PublicAssessmentSavePrompt.js"),
      "utf8"
    );
    assert.ok(promptSrc.includes("sessionStorage"));
    assert.ok(promptSrc.includes("Continue Without Saving"));
    assert.ok(promptSrc.includes("consentChecked"));

    const shellSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/my-journey/JourneyShell.js"),
      "utf8"
    );
    for (const label of ["MY HEALTH", "MY CARE", "LEARN & GROW", "ACCOUNT", "Assessments & Reports", "My Health Insights", "PCOS & Fertility Learning"]) {
      assert.ok(shellSrc.includes(label), `Missing nav label: ${label}`);
    }

    // Ensure every navigation target page exists
    for (const route of [
      "src/app/my-journey/page.js",
      "src/app/my-journey/assessments/page.js",
      "src/app/my-journey/health-report/page.js",
      "src/app/my-journey/insights/page.js",
      "src/app/my-journey/learning/page.js",
      "src/app/my-journey/cycle/page.js",
      "src/app/my-journey/journal/page.js",
      "src/app/my-journey/medications/page.js",
      "src/app/my-journey/reports/page.js",
      "src/app/my-journey/appointments/page.js",
      "src/app/my-journey/library/page.js",
      "src/app/my-journey/membership/page.js",
      "src/app/my-journey/settings/page.js",
    ]) {
      assert.ok(fs.existsSync(path.join(process.cwd(), route)), `Missing route: ${route}`);
    }
  });
});
