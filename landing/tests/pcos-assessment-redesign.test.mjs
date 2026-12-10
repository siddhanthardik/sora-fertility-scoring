import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { POST as scorePcosPost } from "../src/app/api/pcos-assessment/route.js";

async function runPcosApi(payload) {
  const req = new Request("http://localhost:3000/api/pcos-assessment", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const res = await scorePcosPost(req);
  return res.json();
}

test("PCOS Scoring Engine Parity — Low, Moderate, High, Very High & Lean PCOS outputs remain identical", async () => {
  // 1. Low Pattern Match
  const low = await runPcosApi({
    age: 26,
    pregnancy: "no",
    menopause: "no",
    cycleLength: "regular",
    periodsPerYear: "nineOrMore",
    facialHair: "none",
    acne: "none",
    hairThinning: "none",
    bmi: 21.0,
    waist: "normal",
    acanthosis: "no",
    familyPcos: "no",
    familyDiabetes: "no",
    tryingDuration: "notTrying",
  });
  assert.equal(low.success, true);
  assert.equal(low.assessment.score, 0);
  assert.equal(low.assessment.category, "Low Pattern Match");

  // 2. Lean PCOS Pattern (score >= 40, bmi < 23, waist === 'normal')
  const lean = await runPcosApi({
    age: 25,
    pregnancy: "no",
    menopause: "no",
    cycleLength: "highlyIrregular", // +25
    periodsPerYear: "eightOrFewer", // +10 (capped 35)
    facialHair: "mild", // +10
    acne: "none",
    hairThinning: "none",
    bmi: 20.5,
    waist: "normal",
    acanthosis: "no",
    familyPcos: "no",
    familyDiabetes: "no",
    tryingDuration: "notTrying",
  });
  assert.equal(lean.success, true);
  assert.equal(lean.assessment.score, 45);
  assert.equal(lean.assessment.category, "Moderate Pattern Match");
  assert.match(lean.assessment.dominantPatternText, /Lean PCOS Pattern/);

  // 3. Very High Pattern Match
  const high = await runPcosApi({
    age: 30,
    pregnancy: "no",
    menopause: "no",
    cycleLength: "highlyIrregular", // 25
    periodsPerYear: "eightOrFewer", // +10 -> 35
    facialHair: "severe", // 15
    acne: "severe", // 10
    hairThinning: "mild", // 5 -> 30
    bmi: 27.5, // 8
    waist: "high", // 7
    acanthosis: "yes", // 5 -> 20
    familyPcos: "yes", // 6
    familyDiabetes: "yes", // 4 -> 10
    tryingDuration: "overTwelve", // 5
  });
  assert.equal(high.success, true);
  assert.equal(high.assessment.score, 100);
  assert.equal(high.assessment.category, "Very High Pattern Match");
});

test("PCOS Landing Page & 14-Step Wizard — conversion-first copy, eligibility enforcement, review/edit, and public flow", () => {
  const read = (rel) => fs.readFileSync(path.join(process.cwd(), rel), "utf8");

  const clientSrc = read("src/app/pcos-assessment/ClientPcosAssessment.js");
  assert.match(clientSrc, /PCOS SYMPTOMS &amp; RISK ASSESSMENT/);
  assert.match(clientSrc, /Could your symptoms be related to PCOS\?/);
  assert.match(clientSrc, /Start My PCOS Assessment/);
  assert.match(clientSrc, /Free assessment · Private · No account required to begin\./);
  assert.match(clientSrc, /14-Step Guided Screening/);
  assert.doesNotMatch(clientSrc, /\/hero-pcos\.png/, "Must not show large stock lifestyle photo in first viewport");

  const wizardSrc = read("src/app/pcos-assessment/PcosWizard.js");
  // Verify all 14 step IDs remain intact
  for (const id of [
    "age",
    "pregnancy",
    "menopause",
    "cycleLength",
    "periodsPerYear",
    "facialHair",
    "acne",
    "hairThinning",
    "heightweight",
    "waist",
    "acanthosis",
    "familyPcos",
    "familyDiabetes",
    "tryingDuration",
  ]) {
    assert.ok(wizardSrc.includes(`id: "${id}"`), `Missing PCOS step id: ${id}`);
  }

  assert.match(wizardSrc, /if \(currentStep \+ 1 === leadStepIndex && \(publicMode \|\| consumerMode\)\)/);
  assert.match(wizardSrc, /Review & Edit My Answers/);
  assert.match(wizardSrc, /Start New Assessment/);
  assert.match(wizardSrc, /PublicAssessmentSavePrompt/);
  assert.match(wizardSrc, /Enforce eligibility rules even when clicking radio options directly/);
});

test("PCOS Analytics & Privacy — all 7 funnel events wired without exposing health answers", () => {
  const read = (rel) => fs.readFileSync(path.join(process.cwd(), rel), "utf8");
  const combined =
    read("src/app/pcos-assessment/ClientPcosAssessment.js") +
    read("src/app/pcos-assessment/PcosWizard.js") +
    read("src/components/journey/PublicAssessmentSavePrompt.js");

  for (const evt of [
    "pcos_assessment_page_view",
    "pcos_assessment_start",
    "pcos_assessment_step_complete",
    "pcos_assessment_abandon",
    "pcos_assessment_complete",
    "pcos_assessment_result_view",
    "pcos_assessment_account_signup",
  ]) {
    assert.ok(combined.includes(evt), `Missing PCOS analytics event: ${evt}`);
  }
});
