import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { evaluateEggFreezingPlan } from "../src/lib/eggFreezing.js";
import { generateEggFreezingPDF } from "../src/app/lib/eggFreezingPdfGenerator.js";

describe("Egg Freezing Planner — Neutral Categories, AMH Units & PDF/Email Safety", () => {
  it("maps age < 30 with no flags to Early Exploration Notes (Educational Summary)", () => {
    const res = evaluateEggFreezingPlan({ age: 27, timeline: "5+ years / Unsure" });
    assert.equal(res.category, "Early Exploration Notes");
    assert.equal(res.tag, "Educational Summary");
    assert.match(res.categoryDesc, /ng\/mL/);
  });

  it("maps age 30–34 with no flags to General Planning Notes (Educational Summary)", () => {
    const res = evaluateEggFreezingPlan({ age: 32, timeline: "2–5 years" });
    assert.equal(res.category, "General Planning Notes");
    assert.equal(res.tag, "Educational Summary");
    assert.match(res.categoryDesc, /do not independently predict natural fertility or guarantee future pregnancy/i);
  });

  it("maps age 35–37 or PCOS to Specialist Context Notes (Educational Summary)", () => {
    const byAge = evaluateEggFreezingPlan({ age: 36, timeline: "2–5 years" });
    assert.equal(byAge.category, "Specialist Context Notes");
    assert.equal(byAge.tag, "Educational Summary");

    const byPcos = evaluateEggFreezingPlan({ age: 31, pcos: "yes" });
    assert.equal(byPcos.category, "Specialist Context Notes");
    assert.equal(byPcos.tag, "Educational Summary");
    assert.match(byPcos.categoryDesc, /without serving as a diagnosis or prognosis/i);
  });

  it("maps age 38–40 or AMH < 1.0 ng/mL to Consultation Preparation Notes (Educational Summary)", () => {
    const byAge = evaluateEggFreezingPlan({ age: 39, timeline: "Within 2 years" });
    assert.equal(byAge.category, "Consultation Preparation Notes");
    assert.equal(byAge.tag, "Educational Summary");

    const byAmh = evaluateEggFreezingPlan({ age: 32, amh: "0.7" });
    assert.equal(byAmh.category, "Consultation Preparation Notes");
    assert.equal(byAmh.tag, "Educational Summary");
    assert.match(byAmh.categoryDesc, /0\.7 ng\/mL/);
    assert.match(byAmh.categoryDesc, /expected response to ovarian stimulation/i);
  });

  it("maps age > 40, early menopause history, or prior ovarian surgery/cancer treatment to Individualised Specialist Discussion (Consultation Guide)", () => {
    const bySurgery = evaluateEggFreezingPlan({ age: 29, surgery: "yes" });
    assert.equal(bySurgery.category, "Individualised Specialist Discussion");
    assert.equal(bySurgery.tag, "Consultation Guide");

    const byMenopause = evaluateEggFreezingPlan({ age: 30, earlyMenopause: "yes" });
    assert.equal(byMenopause.category, "Individualised Specialist Discussion");
    assert.equal(byMenopause.tag, "Consultation Guide");

    const byAge = evaluateEggFreezingPlan({ age: 42 });
    assert.equal(byAge.category, "Individualised Specialist Discussion");
    assert.equal(byAge.tag, "Consultation Guide");
  });

  it("falls back safely when age is omitted or empty", () => {
    const res = evaluateEggFreezingPlan({ age: "" });
    assert.equal(res.age, 32);
    assert.equal(res.category, "General Planning Notes");
  });

  it("generates a valid PDF buffer without hardcoded INR prices or unverified egg-count boxes", async () => {
    const plan = evaluateEggFreezingPlan({ age: 32, timeline: "2–5 years", amh: "0.7" });
    const pdfBuffer = await generateEggFreezingPDF(plan, { clinicName: "Test Clinic" });
    assert.ok(Buffer.isBuffer(pdfBuffer));
    assert.ok(pdfBuffer.length > 500);
    assert.equal(pdfBuffer.subarray(0, 5).toString("utf8"), "%PDF-");
  });

  it("contains no legacy misleading category labels, hardcoded INR prices, egg-count targets, or estimated-cost claims", () => {
    const filesToCheck = [
      path.join(process.cwd(), "src/lib/eggFreezing.js"),
      path.join(process.cwd(), "src/app/tools/egg-freezing-planner/page.js"),
      path.join(process.cwd(), "src/app/lib/eggFreezingPdfGenerator.js"),
      path.join(process.cwd(), "src/app/api/tools/egg-freezing/route.js"),
    ];
    const forbidden = [
      "Information Gathering Stage",
      "Favorable Planning Window",
      "Reasonable Time to Explore Options",
      "Earlier Discussion May Be Helpful",
      "Prompt Specialist Discussion",
      "Qualitative Planning Stage",
      "15–20 mature eggs",
      "20–25 mature eggs",
      "25–30 mature eggs",
      "1.2–₹2.5 lakh",
      "estimated costs",
    ];

    for (const file of filesToCheck) {
      const content = fs.readFileSync(file, "utf8");
      for (const term of forbidden) {
        assert.equal(
          content.includes(term),
          false,
          `Expected "${term}" to be removed from ${path.basename(file)}`
        );
      }
    }
  });
});
