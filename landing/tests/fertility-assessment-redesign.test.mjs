import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { assessFertilityPayload } from "../src/app/lib/fertilityAssessment.js";

test("FertiSTAT Scoring Parity — Low, Medium (Amber), and High profiles + conditional branches remain identical", () => {
  // 1. Low-risk baseline profile
  const low = assessFertilityPayload({
    tryingStatus: "planning",
    age: 26,
    bmi: 21.5,
    prevBirth: "no",
    tryDuration: "notTrying",
    intercourseTiming: "notTrying",
    partnerSperm: "no",
    cycleReg: "regular",
    cycleLength: "normal",
    pcos: "no",
    thyroid: "no",
    diabetes: "no",
    familyEarlyMenopause: "no",
    pregnancyLosses: "none",
    ectopicPregnancy: "no",
    endo: "no",
    pelvicPain: "none",
    uterineHistory: "no",
    pelvicSurgery: "no",
    stiHistory: "no",
    tbHistory: "no",
    tbTreatment: "no",
    cancerTreatment: "no",
    smoking: "no",
    caffeine: "low",
    alcohol: "no",
    recreationalDrugs: "no",
    stressLevel: "low",
    includeLab: "no",
  });
  assert.equal(low.category, "low");
  assert.equal(low.redCount, 0);

  // 2. Medium (Amber) profile: age 33 + mild pelvic pain + treated thyroid (no red markers)
  const medium = assessFertilityPayload({
    tryingStatus: "active",
    age: 33,
    bmi: 23.0,
    prevBirth: "no",
    tryDuration: "under6",
    intercourseTiming: "wellTimed",
    partnerSperm: "no",
    cycleReg: "regular",
    cycleLength: "normal",
    pcos: "no",
    thyroid: "treated",
    diabetes: "no",
    familyEarlyMenopause: "no",
    pregnancyLosses: "none",
    ectopicPregnancy: "no",
    endo: "no",
    pelvicPain: "mild",
    uterineHistory: "no",
    pelvicSurgery: "no",
    stiHistory: "no",
    tbHistory: "no",
    tbTreatment: "no",
    cancerTreatment: "no",
    smoking: "no",
    caffeine: "low",
    alcohol: "no",
    recreationalDrugs: "no",
    stressLevel: "low",
    includeLab: "no",
  });
  assert.equal(medium.category, "medium");
  assert.equal(medium.redCount, 0);
  assert.ok(medium.amberCount >= 1);

  // 3. High profile with conditional branches (pelvic TB + PCOS + optional lab AMH/FSH/AFC)
  const high = assessFertilityPayload({
    tryingStatus: "active",
    age: 39,
    bmi: 24.0,
    prevBirth: "no",
    tryDuration: "over12",
    intercourseTiming: "wellTimed",
    partnerSperm: "no",
    cycleReg: "irregular",
    cycleLength: "long",
    pcos: "yes",
    thyroid: "no",
    diabetes: "no",
    familyEarlyMenopause: "no",
    pregnancyLosses: "none",
    ectopicPregnancy: "no",
    endo: "no",
    pelvicPain: "none",
    uterineHistory: "no",
    pelvicSurgery: "no",
    stiHistory: "no",
    tbHistory: "pelvic",
    tbTreatment: "completed",
    cancerTreatment: "no",
    smoking: "no",
    caffeine: "low",
    alcohol: "no",
    recreationalDrugs: "no",
    stressLevel: "low",
    includeLab: "yes",
    amhValue: "0.7",
    amhUnit: "ng/mL",
    fsh: "13.5",
    afc: "4",
  });
  assert.equal(high.category, "high");
  assert.ok(high.redCount >= 2);
  assert.ok(high.flaggedFactors.some((f) => f.key === "pcos"));
  assert.ok(high.flaggedFactors.some((f) => f.key === "tbHistory"));
  assert.ok(high.ovarianReserve, "Optional lab inputs must still compute ovarianReserve");
});

test("Landing Page & QuizWizard — conversion-first layout, 7 required FAQs, public flow without lead gate, and review/retry controls", () => {
  const read = (rel) => fs.readFileSync(path.join(process.cwd(), rel), "utf8");

  const clientSrc = read("src/app/fertility-assessment/ClientAssessment.js");
  assert.match(clientSrc, /FREE ONLINE FERTILITY ASSESSMENT/);
  assert.match(clientSrc, /Understand your fertility health better\./);
  assert.match(clientSrc, /Start My Free Assessment/);
  assert.match(clientSrc, /Private assessment · No account required to begin\./);
  assert.doesNotMatch(clientSrc, /\/hero-fertility\.jpg/, "Must not render stock hero photo in first viewport");

  // Required 6 page sections & 7 FAQ topics
  assert.match(clientSrc, /What the assessment covers/);
  assert.match(clientSrc, /How the assessment works/);
  assert.match(clientSrc, /What your structured overview looks like/);
  assert.match(clientSrc, /Frequently asked questions/);
  assert.match(clientSrc, /Is the assessment free\?/);
  assert.match(clientSrc, /How long does it take\?/);
  assert.match(clientSrc, /Is my information private\?/);
  assert.match(clientSrc, /Does this assessment diagnose infertility\?/);
  assert.match(clientSrc, /Can women with PCOS take the assessment\?/);
  assert.match(clientSrc, /Do I need laboratory reports\?/);
  assert.match(clientSrc, /Can I access my results later\?/);

  const wizardSrc = read("src/app/components/QuizWizard.js");
  assert.match(wizardSrc, /if \(publicMode \|\| consumerMode\)/);
  assert.match(wizardSrc, /setCurrentStep\(resultStepIndex\)/);
  assert.match(wizardSrc, /Review & Edit My Answers/);
  assert.match(wizardSrc, /Retry Result Generation/);
  assert.match(wizardSrc, /PublicAssessmentSavePrompt/);
  assert.match(wizardSrc, /requestAssessment = async \(overrideData = null\)/);
});

test("Privacy & Analytics — all 7 funnel events wired without exposing health answers or PII", () => {
  const read = (rel) => fs.readFileSync(path.join(process.cwd(), rel), "utf8");

  const analyticsSrc = read("src/lib/analytics.js");
  assert.match(analyticsSrc, /"step"/);
  assert.match(analyticsSrc, /"step_id"/);
  assert.doesNotMatch(analyticsSrc, /"answers"|"age"|"pcos"|"bmi"|"email"/);

  const combined =
    read("src/app/fertility-assessment/ClientAssessment.js") +
    read("src/app/components/QuizWizard.js") +
    read("src/components/journey/PublicAssessmentSavePrompt.js");

  for (const evt of [
    "fertility_assessment_page_view",
    "fertility_assessment_start",
    "fertility_assessment_step_complete",
    "fertility_assessment_abandon",
    "fertility_assessment_complete",
    "fertility_assessment_result_view",
    "fertility_assessment_account_signup",
  ]) {
    assert.ok(combined.includes(evt), `Missing analytics event: ${evt}`);
  }
});
