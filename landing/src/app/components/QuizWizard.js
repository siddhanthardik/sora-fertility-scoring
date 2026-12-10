"use client";

import { useState, useEffect, useRef } from "react";
import { 
  ArrowRight, 
  ChevronLeft, 
  Sparkles, 
  User, 
  Mail, 
  Phone, 
  ShieldCheck, 
  Activity, 
  AlertTriangle, 
  RotateCcw,
  Clock,
  CheckCircle2,
  AlertCircle,
  FileCheck,
  Award,
  BookOpen,
  Download
} from "lucide-react";
import { trackEvent } from "../../lib/analytics";
import { summarizeAssessmentResult } from "@/lib/journey/assessments";
import PublicAssessmentSavePrompt from "@/components/journey/PublicAssessmentSavePrompt";
import styles from "./QuizWizard.module.css";
import PremiumReportTemplate from "./PremiumReportTemplate";

const LEAD_API_URL = "/api/leads";
const DEFAULT_CLINIC_ID = "clinic_krystal_clinic_4ded0a";
const CLINIC_ID = process.env.NEXT_PUBLIC_SORA_CLINIC_ID || DEFAULT_CLINIC_ID;

// Questionnaire definition shared with the server-side scoring payload.
const steps = [
  { 
    section: "Start Here", 
    id: "tryingStatus", 
    question: "Which best describes your current fertility goal?", 
    hint: "This helps tailor the guidance. There are no right or wrong answers.", 
    type: "radio", 
    key: "tryingStatus", 
    options: [
      { val: "active", label: "Actively trying now" }, 
      { val: "planning", label: "Planning a future pregnancy" }, 
      { val: "awareness", label: "Checking fertility awareness" }
    ] 
  },
  { 
    section: "Start Here", 
    id: "age", 
    question: "What is your current age?", 
    hint: "Age is one of the strongest predictors of egg quantity and egg quality.", 
    type: "number", 
    min: 18, 
    max: 55, 
    key: "age", 
    placeholder: "Years" 
  },
  { 
    section: "Start Here", 
    id: "heightweight", 
    question: "What is your height and weight?", 
    hint: "These are used only to calculate BMI, which can affect ovulation and treatment planning.", 
    type: "double" 
  },
  { 
    section: "Fertility Context", 
    id: "prevBirth", 
    question: "Have you ever given birth to a child?", 
    hint: "A previous live birth is a positive history factor, but does not rule out current issues.", 
    type: "radio", 
    key: "prevBirth", 
    options: [
      { val: "yes", label: "Yes" }, 
      { val: "no", label: "No" }
    ] 
  },
  { 
    section: "Fertility Context", 
    id: "tryDuration", 
    question: "How long have you been trying to conceive?", 
    hint: "Specialist referral timing depends strongly on age and how long you have been trying.", 
    type: "radio", 
    key: "tryDuration", 
    options: [
      { val: "notTrying", label: "Not currently trying" }, 
      { val: "under6", label: "Less than 6 months" }, 
      { val: "sixToEleven", label: "6-11 months" }, 
      { val: "over12", label: "12 months or longer" }
    ] 
  },
  { 
    section: "Fertility Context", 
    id: "intercourseTiming", 
    question: "When trying, how often do you have intercourse around the fertile window?", 
    hint: "The fertile window is the few days before ovulation and the day of ovulation.", 
    type: "radio", 
    key: "intercourseTiming", 
    options: [
      { val: "notTrying", label: "Not currently trying" }, 
      { val: "wellTimed", label: "Regular intercourse during the fertile window" }, 
      { val: "infrequent", label: "Intercourse may be too infrequent" }, 
      { val: "uncertain", label: "Fertile-window timing is uncertain" }
    ] 
  },
  { 
    section: "Fertility Context", 
    id: "partnerSperm", 
    question: "Is there a known partner sperm factor?", 
    hint: "Fertility is a couple-level issue. Semen testing is part of a complete evaluation.", 
    type: "radio", 
    key: "partnerSperm", 
    options: [
      { val: "no", label: "No known issue" }, 
      { val: "yes", label: "Yes, known sperm factor" }, 
      { val: "unknown", label: "Unknown / not tested" }
    ] 
  },
  { 
    section: "Cycles", 
    id: "cycleReg", 
    question: "Are your periods usually regular?", 
    hint: "Regular cycles usually suggest regular ovulation, although this is not guaranteed.", 
    type: "radio", 
    key: "cycleReg", 
    options: [
      { val: "regular", label: "Yes, regular" }, 
      { val: "irregular", label: "No, irregular or absent" }
    ] 
  },
  { 
    section: "Cycles", 
    id: "cycleLength", 
    question: "What is your usual cycle length?", 
    hint: "Count from the first day of one period to the first day of the next period.", 
    type: "radio", 
    key: "cycleLength", 
    options: [
      { val: "short", label: "Less than 21 days" }, 
      { val: "normal", label: "21-35 days" }, 
      { val: "long", label: "More than 35 days" }, 
      { val: "absent", label: "Absent periods" }, 
      { val: "notSure", label: "Not sure" }
    ] 
  },
  { 
    section: "Cycles", 
    id: "pcos", 
    question: "Have you been diagnosed with PCOS?", 
    hint: "PCOS can affect ovulation and may cause irregular cycles or hormonal variances.", 
    type: "radio", 
    key: "pcos", 
    options: [
      { val: "yes", label: "Yes" }, 
      { val: "no", label: "No" }, 
      { val: "notSure", label: "Not sure" }
    ] 
  },
  { 
    section: "Health Background", 
    id: "thyroid", 
    question: "Do you have a known thyroid condition?", 
    hint: "Thyroid imbalance can affect ovulation, miscarriage risk, and pregnancy health.", 
    type: "radio", 
    key: "thyroid", 
    options: [
      { val: "no", label: "No" }, 
      { val: "treated", label: "Yes, treated" }, 
      { val: "untreated", label: "Yes, untreated / uncontrolled" }, 
      { val: "notSure", label: "Not sure" }
    ] 
  },
  { 
    section: "Health Background", 
    id: "diabetes", 
    question: "Have you been diagnosed with diabetes, Type 1 or Type 2?", 
    hint: "Blood sugar control matters before pregnancy because it affects clinical outcomes.", 
    type: "radio", 
    key: "diabetes", 
    options: [
      { val: "no", label: "No" }, 
      { val: "controlled", label: "Yes, well controlled" }, 
      { val: "uncontrolled", label: "Yes, not well controlled" }, 
      { val: "notSure", label: "Not sure" }
    ] 
  },
  { 
    section: "Health Background", 
    id: "familyEarlyMenopause", 
    question: "Does your mother or sister have a history of menopause before age 45?", 
    hint: "Early menopause in close family members suggests risk of earlier reserve decline.", 
    type: "radio", 
    key: "familyEarlyMenopause", 
    options: [
      { val: "no", label: "No" }, 
      { val: "yes", label: "Yes" }, 
      { val: "notSure", label: "Not sure" }
    ] 
  },
  { 
    section: "Pregnancy History", 
    id: "pregnancyLosses", 
    question: "Have you had any pregnancy losses or miscarriages?", 
    hint: "Two or more losses deserve specialist review even if conception happens easily.", 
    type: "radio", 
    key: "pregnancyLosses", 
    options: [
      { val: "none", label: "None" }, 
      { val: "one", label: "One" }, 
      { val: "twoPlus", label: "Two or more" }
    ] 
  },
  { 
    section: "Pregnancy History", 
    id: "ectopicPregnancy", 
    question: "Have you ever had an ectopic pregnancy?", 
    hint: "An ectopic pregnancy can sometimes be linked with fallopian tube scarring.", 
    type: "radio", 
    key: "ectopicPregnancy", 
    options: [
      { val: "yes", label: "Yes" }, 
      { val: "no", label: "No" }, 
      { val: "notSure", label: "Not sure" }
    ] 
  },
  { 
    section: "Pelvic & Uterine Health", 
    id: "endo", 
    question: "Have you been diagnosed with endometriosis?", 
    hint: "Endometriosis can affect fertility through anatomy, inflammation, or scarring.", 
    type: "radio", 
    key: "endo", 
    options: [
      { val: "yes", label: "Yes" }, 
      { val: "no", label: "No" }, 
      { val: "notSure", label: "Not sure" }
    ] 
  },
  { 
    section: "Pelvic & Uterine Health", 
    id: "pelvicPain", 
    question: "Do you have painful periods or deep pelvic pain?", 
    hint: "This can help flag possible endometriosis severity or pelvic adhesions.", 
    type: "radio", 
    key: "pelvicPain", 
    options: [
      { val: "none", label: "No significant pain" }, 
      { val: "mild", label: "Yes, mild/moderate pain" }, 
      { val: "severe", label: "Yes, severe or deep pain" }
    ] 
  },
  { 
    section: "Pelvic & Uterine Health", 
    id: "uterineHistory", 
    question: "Have you had fibroids, uterine surgery, pelvic surgery, or a known uterine abnormality?", 
    hint: "Uterine and pelvic factors can affect implantation, miscarriage risk, or tubal function.", 
    type: "radio", 
    key: "uterineHistory", 
    options: [
      { id: "no", val: "no", label: "No", set: { pelvicSurgery: "no" } }, 
      { id: "uterine", val: "yes", label: "Yes - fibroids, uterine surgery, or uterine abnormality", set: { pelvicSurgery: "no" } }, 
      { id: "pelvic", val: "no", label: "Yes - pelvic/abdominal surgery, cysts, appendix, or endometriosis surgery", set: { pelvicSurgery: "yes" } },
      { id: "both", val: "yes", label: "Yes - both uterine and pelvic/abdominal surgery history", set: { pelvicSurgery: "yes" } },
      { id: "notSure", val: "notSure", label: "Not sure", set: { pelvicSurgery: "notSure" } }
    ] 
  },
  { 
    section: "Infection History", 
    id: "stiHistory", 
    question: "Have you ever had an STI that can affect fertility, such as chlamydia?", 
    hint: "Certain infections can affect the fallopian tubes silently.", 
    type: "radio", 
    key: "stiHistory", 
    options: [
      { val: "no", label: "No" }, 
      { val: "yes", label: "Yes" }, 
      { val: "notSure", label: "Not sure" }
    ] 
  },
  { 
    section: "Infection History", 
    id: "tbHistory", 
    question: "Have you ever had TB, or are you currently/previously treated for TB?", 
    hint: "TB history and treatment timing are relevant if TB involved the abdomen, pelvis, genital tract, or is currently being treated.", 
    type: "radio", 
    key: "tbHistory", 
    options: [
      { id: "no", val: "no", label: "No TB history or treatment", set: { tbTreatment: "no" } }, 
      { id: "pulmonary", val: "pulmonary", label: "Yes, pulmonary / lung TB - completed treatment", set: { tbTreatment: "completed" } }, 
      { id: "pelvic", val: "pelvic", label: "Yes, abdominal / pelvic / genital TB - completed treatment", set: { tbTreatment: "completed" } }, 
      { id: "current", val: "notSure", label: "Yes, currently on TB treatment", set: { tbTreatment: "current" } },
      { id: "notSure", val: "notSure", label: "Not sure", set: { tbTreatment: "notSure" } }
    ] 
  },
  { 
    section: "Medical Treatments", 
    id: "cancerTreatment", 
    question: "Have you ever had chemotherapy or radiation treatment?", 
    hint: "Chemo and radiation can significantly affect biological reserve markers.", 
    type: "radio", 
    key: "cancerTreatment", 
    options: [
      { val: "no", label: "No" }, 
      { val: "yes", label: "Yes" }, 
      { val: "notSure", label: "Not sure" }
    ] 
  },
  { 
    section: "Lifestyle", 
    id: "smoking", 
    question: "Do you currently smoke cigarettes or tobacco?", 
    hint: "Smoking can affect egg quality, miscarriage risk, and clinical success metrics.", 
    type: "radio", 
    key: "smoking", 
    options: [
      { val: "no", label: "No" }, 
      { val: "occasional", label: "Yes, occasionally" }, 
      { val: "daily", label: "Yes, daily" }
    ] 
  },
  { 
    section: "Lifestyle", 
    id: "caffeine", 
    question: "How much caffeine do you usually consume per day?", 
    hint: "A standard brewed coffee cup typically contains 100 mg of caffeine.", 
    type: "radio", 
    key: "caffeine", 
    options: [
      { val: "low", label: "Low: 0-100 mg/day" }, 
      { val: "moderate", label: "Moderate: 100-200 mg/day" }, 
      { val: "high", label: "High: more than 200 mg/day" }, 
      { val: "notSure", label: "Not sure" }
    ] 
  },
  { 
    section: "Lifestyle", 
    id: "alcohol", 
    question: "Do you drink more than 7 alcoholic drinks per week?", 
    hint: "One drink means roughly a small glass of wine or single beer.", 
    type: "radio", 
    key: "alcohol", 
    options: [
      { val: "no", label: "No" }, 
      { val: "yes", label: "Yes" }, 
      { val: "notSure", label: "Not sure" }
    ] 
  },
  { 
    section: "Lifestyle", 
    id: "recreationalDrugs", 
    question: "Do you currently use recreational or non-prescribed drugs?", 
    hint: "Recreational substances may interact with reproductive endocrine balancing.", 
    type: "radio", 
    key: "recreationalDrugs", 
    options: [
      { val: "no", label: "No" }, 
      { val: "occasional", label: "Yes, occasionally" }, 
      { val: "regular", label: "Yes, regularly" }
    ] 
  },
  { 
    section: "Lifestyle", 
    id: "stressLevel", 
    question: "What is your current stress level?", 
    type: "radio", 
    key: "stressLevel", 
    options: [
      { val: "low", label: "Low" }, 
      { val: "medium", label: "Medium" }, 
      { val: "high", label: "High" }
    ] 
  },
  { 
    section: "Optional Labs", 
    id: "labToggle", 
    question: "Would you like to add AMH, FSH, and AFC lab values?", 
    hint: "Adding these indicators enables separate AAFA-aligned ovarian reserve cluster reporting.", 
    type: "radio", 
    key: "includeLab", 
    options: [
      { val: "yes", label: "Yes, add clinical labs" }, 
      { val: "no", label: "No, skip labs" }
    ] 
  },
  { 
    section: "Optional Labs", 
    id: "labs", 
    question: "Enter your clinical lab values", 
    hint: "AMH (ovarian marker), FSH (measured cycle day 2-4), and AFC (Antral Follicle Count total follicles).", 
    type: "labs" 
  }
];

const getReadableValue = (key, value) => {
  if (value === undefined || value === null || value === "") return "Not entered / Skipped";
  
  const mapping = {
    tryingStatus: { active: "Actively trying now", planning: "Planning a future pregnancy", awareness: "Checking fertility awareness" },
    prevBirth: { yes: "Yes", no: "No" },
    tryDuration: { notTrying: "Not currently trying", under6: "Less than 6 months", sixToEleven: "6-11 months", over12: "12 months or longer" },
    intercourseTiming: { notTrying: "Not currently trying", wellTimed: "Regular intercourse during the fertile window", infrequent: "Infrequent intercourse", uncertain: "Fertile-window timing is uncertain" },
    partnerSperm: { no: "No known issue", yes: "Yes, known sperm factor", unknown: "Unknown / not tested" },
    cycleReg: { regular: "Yes, regular", irregular: "No, irregular or absent" },
    cycleLength: { short: "Less than 21 days", normal: "21-35 days", long: "More than 35 days", absent: "Absent periods", notSure: "Not sure" },
    pcos: { yes: "Yes", no: "No", notSure: "Not sure" },
    thyroid: { no: "No", treated: "Yes, treated", untreated: "Yes, untreated / uncontrolled", notSure: "Not sure" },
    diabetes: { no: "No", controlled: "Yes, well controlled", uncontrolled: "Yes, not well controlled", notSure: "Not sure" },
    familyEarlyMenopause: { no: "No", yes: "Yes", notSure: "Not sure" },
    pregnancyLosses: { none: "None", one: "One", twoPlus: "Two or more" },
    ectopicPregnancy: { yes: "Yes", no: "No", notSure: "Not sure" },
    endo: { yes: "Yes", no: "No", notSure: "Not sure" },
    pelvicPain: { none: "No significant pain", mild: "Yes, mild/moderate pain", severe: "Yes, severe or deep pain" },
    uterineHistory: { no: "No", yes: "Yes", notSure: "Not sure" },
    pelvicSurgery: { no: "No", yes: "Yes", notSure: "Not sure" },
    stiHistory: { no: "No", yes: "Yes", notSure: "Not sure" },
    tbHistory: { no: "No", pulmonary: "Yes, pulmonary / lung TB", pelvic: "Yes, abdominal / pelvic / genital TB", notSure: "Not sure" },
    tbTreatment: { no: "No", completed: "Yes, completed treatment", current: "Yes, currently on treatment", notSure: "Not sure" },
    cancerTreatment: { no: "No", yes: "Yes", notSure: "Not sure" },
    smoking: { no: "No", occasional: "Yes, occasionally", daily: "Yes, daily" },
    caffeine: { low: "Low: 0-100 mg/day", moderate: "Moderate: 100-200 mg/day", high: "High: more than 200 mg/day", notSure: "Not sure" },
    alcohol: { no: "No", yes: "Yes", notSure: "Not sure" },
    recreationalDrugs: { no: "No", occasional: "Yes, occasionally", regular: "Yes, regularly" },
    stressLevel: { low: "Low", medium: "Medium", high: "High" },
    includeLab: { yes: "Yes, add clinical labs", no: "No, skip labs" }
  };

  if (mapping[key] && mapping[key][value] !== undefined) {
    return mapping[key][value];
  }

  if (key === "age") return `${value} Years`;
  if (key === "height") return `${value} cm`;
  if (key === "weight") return `${value} kg`;
  if (key === "bmi") return `${value} kg/m² (BMI)`;

  return String(value);
};

const getCombinedReadableValue = (items) => (
  items
    .map(([key, label, value]) => `${label}: ${getReadableValue(key, value)}`)
    .join("; ")
);

export default function QuizWizard({
  clinicId = CLINIC_ID,
  reportSettings = {},
  publicMode = false,
  inline = false,
  consumerMode = false,
  onSavedToAccount,
}) {
  const savedSubmissionRef = useRef("");
  const leadStepIndex = steps.length;
  const checkoutStepIndex = steps.length + 1;
  const resultStepIndex = steps.length + 2;
  const labToggleStepIndex = steps.findIndex((step) => step.id === "labToggle");
  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [reportType, setReportType] = useState("basic");
  const [paymentStatus, setPaymentStatus] = useState("free");
  const [razorpayOrderId, setRazorpayOrderId] = useState("");

  // Form State matching all 27 clinical parameters
  const [formData, setFormData] = useState({
    tryingStatus: "",
    age: 30,
    height: "",
    weight: "",
    bmi: "",
    prevBirth: "",
    tryDuration: "",
    intercourseTiming: "",
    partnerSperm: "",
    cycleReg: "",
    cycleLength: "",
    pcos: "",
    thyroid: "",
    diabetes: "",
    familyEarlyMenopause: "",
    pregnancyLosses: "",
    ectopicPregnancy: "",
    endo: "",
    pelvicPain: "",
    uterineHistory: "",
    pelvicSurgery: "",
    stiHistory: "",
    tbHistory: "",
    tbTreatment: "",
    cancerTreatment: "",
    smoking: "",
    caffeine: "",
    alcohol: "",
    recreationalDrugs: "",
    stressLevel: "",
    includeLab: "",
    amhValue: "",
    amhUnit: "ng/mL",
    fsh: "",
    afc: ""
  });

  // Lead Intake fields
  const [leadName, setLeadName] = useState("");
  const [leadEmail, setLeadEmail] = useState("");
  const [leadPhone, setLeadPhone] = useState("");
  const [countryCode, setCountryCode] = useState("+91");
  const [leadConsent, setLeadConsent] = useState(false);
  const [pricing, setPricing] = useState({ currency: "INR", amount: 199, symbol: "₹" });

  useEffect(() => {
    fetch('https://ipapi.co/json/')
      .then(res => res.json())
      .then(data => {
        if (data.country_code && data.country_code !== 'IN') {
          setPricing({ currency: 'USD', amount: 10, symbol: '$' });
          setCountryCode(data.country_calling_code || "+1");
        }
      })
      .catch(() => {});
  }, []);

  // Restore saved quiz progress
  useEffect(() => {
    let cancelled = false;
    try {
      const saved = localStorage.getItem("sora_quiz_save_fertility");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Date.now() - parsed.timestamp < 24 * 60 * 60 * 1000) {
          queueMicrotask(() => {
            if (cancelled) return;
            if (parsed.formData) setFormData(parsed.formData);
            if (parsed.currentStep !== undefined) setCurrentStep(parsed.currentStep);
          });
        } else {
          localStorage.removeItem("sora_quiz_save_fertility");
        }
      }
    } catch (e) {
      console.error("Failed to restore quiz state:", e);
    }
    return () => {
      cancelled = true;
    };
  }, []);

  // Save quiz progress on change
  useEffect(() => {
    if (currentStep > 0 && !results) {
      try {
        const payload = {
          formData,
          currentStep,
          timestamp: Date.now()
        };
        localStorage.setItem("sora_quiz_save_fertility", JSON.stringify(payload));
      } catch (e) {}
    }
  }, [formData, currentStep, results]);
  const [showData, setShowData] = useState(false);
  const [showAnswerReview, setShowAnswerReview] = useState(false);
  const [retrySubmitData, setRetrySubmitData] = useState(null);
  const startedEventSentRef = useRef(false);
  const completedEventSentRef = useRef(false);
  const currentStepRef = useRef(0);
  const resultsRef = useRef(null);
  const [consultOpen, setConsultOpen] = useState(false);
  const [consultSubmitting, setConsultSubmitting] = useState(false);
  const [consultMessage, setConsultMessage] = useState("");
  const [consultForm, setConsultForm] = useState({
    preferredDate: "",
    preferredTime: "",
    notes: ""
  });

  useEffect(() => {
    currentStepRef.current = currentStep;
    resultsRef.current = results;
  }, [currentStep, results]);

  // Privacy-conscious funnel abandon event (never logs answers or PII)
  useEffect(() => {
    if (!publicMode || consumerMode || typeof window === "undefined") return undefined;
    const handlePageHide = () => {
      if (currentStepRef.current > 0 && !resultsRef.current && !completedEventSentRef.current) {
        trackEvent({
          event: "fertility_assessment_abandon",
          tool: "fertility_assessment",
          metadata: { step: currentStepRef.current },
        });
      }
    };
    window.addEventListener("pagehide", handlePageHide);
    return () => window.removeEventListener("pagehide", handlePageHide);
  }, [publicMode, consumerMode]);

  // Force scrolls to the top of the card whenever we change question
  useEffect(() => {
    const cardElement = document.getElementById("wizardCard");
    if (cardElement) {
      cardElement.scrollTop = 0;
    }
  }, [currentStep]);

  // Assessment is calculated server-side so scoring rules are not shipped to the browser.
  const requestAssessment = async (overrideData = null) => {
    const payloadToAssess = overrideData || formData;
    const headers = {
      "Content-Type": "application/json",
      ...(publicMode || !clinicId
        ? { "X-Sora-Access-Mode": "public-consumer" }
        : { "X-Sora-Clinic-Id": clinicId }),
    };
    const response = await fetch("/api/assess", {
      method: "POST",
      headers,
      body: JSON.stringify({ ...payloadToAssess, reportType, paymentStatus, razorpayOrderId }),
    });
    const result = await response.json().catch(() => null);

    if (!response.ok || result?.success === false || !result?.assessment) {
      throw new Error(result?.message || "Assessment service failed.");
    }

    return normalizeAssessment(result.assessment);
  };

  const normalizeAssessment = (assessment) => ({
    category: assessment.category || "low",
    score: null,
    redCount: Number(assessment.redCount || 0),
    amberCount: Number(assessment.amberCount || 0),
    triggers: Array.isArray(assessment.referralTriggers) ? assessment.referralTriggers : [],
    flaggedFactors: Array.isArray(assessment.flaggedFactors) ? assessment.flaggedFactors : [],
    urgency: assessment.referralUrgency || "",
    ovarianReserve: assessment.ovarianReserve || null,
    recommendation: assessment.recommendation || "",
    detailedMeaning: assessment.detailedMeaning || ""
  });

  useEffect(() => {
    if (!consumerMode || !results || currentStep !== resultStepIndex) return;
    const key = `fertility-${results.category}-${results.redCount}-${results.amberCount}-${formData.age || ""}`;
    if (savedSubmissionRef.current === key) return;
    savedSubmissionRef.current = key;

    fetch("/api/my-journey/assessments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        assessment_type: "fertility",
        assessment_version: "1.0",
        submission_key: key,
        answers: formData,
        result_snapshot: results,
        result_summary: summarizeAssessmentResult("fertility", results),
      }),
    })
      .then((res) => res.json().catch(() => null))
      .then((data) => {
        if (data?.success && data.result) {
          onSavedToAccount?.(data.result);
        }
      })
      .catch(() => {});
  }, [consumerMode, results, currentStep, resultStepIndex, formData, onSavedToAccount]);

  const completePublicOrNext = (updatedData, isCompletingAssessment) => {
    const step = steps[currentStep];
    if (publicMode && !consumerMode) {
      if (!startedEventSentRef.current) {
        startedEventSentRef.current = true;
        trackEvent({ event: "fertility_assessment_start", tool: "fertility_assessment" });
      }
      if (step?.id) {
        trackEvent({
          event: "fertility_assessment_step_complete",
          tool: "fertility_assessment",
          metadata: { step: currentStep + 1, step_id: step.id },
        });
      }
    }

    if (isCompletingAssessment) {
      setLoading(true);
      setRetrySubmitData(updatedData);
      requestAssessment(updatedData)
        .then((res) => {
          setRetrySubmitData(null);
          setResults(res);
          if (publicMode || consumerMode) {
            try {
              localStorage.removeItem("sora_quiz_save_fertility");
            } catch {}
            if (publicMode && !consumerMode && !completedEventSentRef.current) {
              completedEventSentRef.current = true;
              trackEvent({ event: "fertility_assessment_complete", tool: "fertility_assessment" });
              trackEvent({ event: "fertility_assessment_result_view", tool: "fertility_assessment" });
            }
            setCurrentStep(resultStepIndex);
          } else {
            setCurrentStep(leadStepIndex);
          }
        })
        .catch((err) => setError(err.message || "Unable to generate your overview. Please try again."))
        .finally(() => setLoading(false));
      return true;
    }
    return false;
  };

  const handleNext = () => {
    const step = steps[currentStep];

    // Individual Step Validation
    setError("");

    if (step.id === "age") {
      const val = Number(formData.age);
      if (!val || val < 18 || val > 55) {
        setError("Please enter a valid age between 18 and 55.");
        return;
      }
    } else if (step.id === "heightweight") {
      const h = Number(formData.height);
      const w = Number(formData.weight);
      if (!h || !w || h < 130 || h > 220 || w < 30 || w > 250) {
        setError("Please enter a realistic height (130-220 cm) and weight (30-250 kg).");
        return;
      }
      const bmiVal = Number((w / ((h / 100) ** 2)).toFixed(1));
      setFormData(prev => ({ ...prev, bmi: bmiVal }));
    } else if (step.id === "labs") {
      const amh = Number(formData.amhValue);
      const fsh = Number(formData.fsh);
      const afc = Number(formData.afc);
      if (isNaN(amh) || isNaN(fsh) || isNaN(afc) || amh < 0 || fsh < 0 || afc < 0) {
        setError("Please enter valid positive lab values, or go back to skip labs.");
        return;
      }
    } else if (step.type === "radio") {
      const val = formData[step.key];
      if (!val) {
        setError("Please select an option.");
        return;
      }
    }

    // Skip labs step if lab toggle is No
    if (step.id === "labToggle" && formData.includeLab === "no") {
      setLoading(true);
      requestAssessment().then(res => {
        setResults(res);
        setCurrentStep(leadStepIndex);
      }).catch(err => setError(err.message)).finally(() => setLoading(false));
      return;
    }

    if (step.id === "labToggle" && formData.includeLab === "no") {
      completePublicOrNext(formData, true);
      return;
    }

    if (currentStep + 1 === leadStepIndex) {
      completePublicOrNext(formData, true);
      return;
    }

    completePublicOrNext(formData, false);
    setCurrentStep(prev => prev + 1);
  };

  const handleBack = () => {
    setError("");
    const prevStepIndex = currentStep - 1;

    // If going back from lead gate or result screen when includeLab was 'no'
    if ((currentStep === leadStepIndex || currentStep === resultStepIndex) && formData.includeLab === "no") {
      setCurrentStep(labToggleStepIndex);
      return;
    }

    setCurrentStep(prevStepIndex);
  };

  const handleRadioSelect = (step, option, autoAdvance = false) => {
    const updatedData = { ...formData, [step.key]: option.val, ...(option.set || {}) };
    setFormData(prev => ({ ...prev, [step.key]: option.val, ...(option.set || {}) }));
    setError("");

    if (autoAdvance) {
      setTimeout(() => {
        const shouldComplete =
          (step.key === "includeLab" && option.val === "no") ||
          currentStep + 1 === leadStepIndex;
        if (!completePublicOrNext(updatedData, shouldComplete)) {
          setCurrentStep(prev => prev + 1);
        }
      }, 220);
    }
  };

  const isOptionSelected = (step, option) => {
    if (formData[step.key] !== option.val) return false;
    return Object.entries(option.set || {}).every(([key, value]) => formData[key] === value);
  };

  const buildLeadPayload = (triageResults, extra = {}) => ({
    clinicId,
    name: leadName.trim(),
    email: leadEmail.trim(),
    phone: `${countryCode} ${leadPhone.trim()}`,
    source: "web_widget",
    age: formData.age,
    height: String(formData.height),
    weight: String(formData.weight),
    bmi: String(formData.bmi),
    sex: "Female", // Baseline context for FertiSTAT
    tryingStatus: formData.tryingStatus,
    prevBirth: formData.prevBirth,
    tryDuration: formData.tryDuration,
    intercourseTiming: formData.intercourseTiming,
    partnerSperm: formData.partnerSperm,
    cycleReg: formData.cycleReg,
    cycleLength: formData.cycleLength,
    pcos: formData.pcos,
    thyroid: formData.thyroid,
    diabetes: formData.diabetes,
    familyEarlyMenopause: formData.familyEarlyMenopause,
    pregnancyLosses: formData.pregnancyLosses,
    ectopicPregnancy: formData.ectopicPregnancy,
    endo: formData.endo,
    pelvicPain: formData.pelvicPain,
    uterineHistory: formData.uterineHistory,
    pelvicSurgery: formData.pelvicSurgery,
    stiHistory: formData.stiHistory,
    tbHistory: formData.tbHistory,
    tbTreatment: formData.tbTreatment,
    cancerTreatment: formData.cancerTreatment,
    smoking: formData.smoking,
    caffeine: formData.caffeine,
    alcohol: formData.alcohol,
    recreationalDrugs: formData.recreationalDrugs,
    stressLevel: formData.stressLevel,
    includeLab: formData.includeLab,
    amhValue: formData.amhValue,
    amhUnit: formData.amhUnit,
    fsh: formData.fsh,
    afc: formData.afc,
    risk_category: triageResults.category,
    red_count: triageResults.redCount,
    amber_count: triageResults.amberCount,
    triage_index: null,
    referral_urgency: triageResults.urgency,
    referral_triggers: triageResults.triggers,
    flagged_factors: triageResults.flaggedFactors.map(f => ({
      key: f.key,
      title: f.title,
      level: f.level,
      label: f.label
    })),
    ovarian_reserve: triageResults.ovarianReserve,
    consent_marketing: true,
    report_requested: true,
    report_delivery_email: leadEmail.trim(),
    ...extra
  });

  const handleLeadSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    if (!leadName.trim()) {
      setError("Please enter your full name.");
      return;
    }
    if (!leadEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(leadEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!leadPhone.trim() || leadPhone.replace(/\D/g, "").length < 8) {
      setError("Please enter a valid mobile number.");
      return;
    }
    if (!leadConsent) {
      setError("Please check the consent box to process your report.");
      return;
    }

    setError("");
    
    // Check if Premium is allowed
    if (reportSettings?.allowPremium && reportSettings?.forceReportType !== "basic") {
      setCurrentStep(checkoutStepIndex);
    } else {
      await submitFinalAssessment("basic");
    }
  };

  const loadRazorpay = () => {
    return new Promise((resolve) => {
      if (window.Razorpay) { resolve(true); return; }
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const initiatePremiumCheckout = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await loadRazorpay();
      if (!res) throw new Error("Razorpay SDK failed to load.");

      const orderRes = await fetch("/api/billing/razorpay/consumer-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clinicId, amount: pricing.amount, currency: pricing.currency })
      });
      const orderData = await orderRes.json();
      if (!orderRes.ok || !orderData.success) throw new Error("Could not create payment order.");

      const options = {
        key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "rzp_test_placeholder",
        amount: orderData.order.amount,
        currency: pricing.currency,
        name: "SORA Fertility",
        description: "Premium Detailed Assessment Report",
        order_id: orderData.order.id,
        handler: async function (response) {
          setRazorpayOrderId(response.razorpay_order_id);
          setPaymentStatus("paid");
          trackEvent({ event: "revenue_generated", tool: "fertility_assessment", metadata: { revenue: pricing.amount, currency: pricing.currency } });
          await submitFinalAssessment("premium", response.razorpay_order_id);
        },
        prefill: {
          name: leadName,
          email: leadEmail,
          contact: leadPhone
        },
        theme: {
          color: "var(--color-primary)"
        }
      };

      const rzp = new window.Razorpay(options);
      rzp.on("payment.failed", function (response) {
        setError("Payment failed. Please try again.");
      });
      rzp.open();
    } catch (err) {
      setError(err.message || "Checkout failed.");
    } finally {
      setLoading(false);
    }
  };

  const submitFinalAssessment = async (selectedType = "basic", orderId = null) => {
    setLoading(true);
    setReportType(selectedType);
    if (orderId) setRazorpayOrderId(orderId);
    
    let triageResults = results;
    if (!triageResults) {
      try {
        triageResults = await requestAssessment();
      } catch (err) {
        setError(err.message || "Assessment service failed. Please try again.");
        setLoading(false);
        return;
      }
    }

    // Wipe auto-save on completion
    try { localStorage.removeItem("sora_quiz_save_fertility"); } catch(e) {}

    const payload = buildLeadPayload(triageResults);
    try {
      let response = await fetch(LEAD_API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      let resData = await response.json().catch(() => null);
      if (!response.ok || resData?.success === false) {
        console.warn("Lead failed to save on primary node. Using client-side fail-safe.");
        response = await fetch("/api/leads", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        resData = await response.json().catch(() => null);
      }
      trackEvent({ event: "tool_completed", tool: "fertility_assessment", metadata: { report_type: selectedType } });
      setResults(triageResults);
      if (triageResults.category !== "low") setConsultOpen(true);
      setCurrentStep(resultStepIndex);
    } catch (err) {
      console.warn("Network error during lead submission:", err);
      setResults(triageResults);
      if (triageResults.category !== "low") setConsultOpen(true);
      setCurrentStep(resultStepIndex);
    } finally {
      setLoading(false);
    }
  };

  const handleConsultSubmit = async (e) => {
    e.preventDefault();
    if (!results || consultSubmitting) return;

    if (!consultForm.preferredDate || !consultForm.preferredTime) {
      setConsultMessage("Please choose a preferred date and time window.");
      return;
    }

    setConsultSubmitting(true);
    setConsultMessage("");

    try {
      let response = await fetch(LEAD_API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildLeadPayload(results, {
          source: "nextjs_consultation_request",
          consultation_request: true,
          preferred_date: consultForm.preferredDate,
          preferred_time: consultForm.preferredTime,
          consultation_notes: consultForm.notes.trim(),
          report_requested: false
        })),
      });

      let resData = await response.json().catch(() => null);

      if (!response.ok || resData?.success === false) {
        console.warn("Consultation failed on primary node. Using fallback.");
        response = await fetch("/api/leads", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(buildLeadPayload(results, {
            source: "nextjs_consultation_request",
            consultation_request: true,
            preferred_date: consultForm.preferredDate,
            preferred_time: consultForm.preferredTime,
            consultation_notes: consultForm.notes.trim(),
            report_requested: false
          })),
        });
        resData = await response.json().catch(() => null);
        if (!response.ok || resData?.success === false) {
          throw new Error(resData?.message || "We could not submit the consultation request.");
        }
      }

      setConsultMessage("Your priority consult request has been sent. A coordinator will use your saved contact details.");
      setConsultOpen(false);
    } catch (err) {
      setConsultMessage(err.message || "We could not submit the consultation request. Please try again.");
    } finally {
      setConsultSubmitting(false);
    }
  };

  const handleDownloadReport = async () => {
    if (!results) return;
    setIsGeneratingPdf(true);
    setError("");
    
    try {
      const { jsPDF } = await import("jspdf");
      const html2canvas = (await import("html2canvas")).default;
      
      const pdf = new jsPDF({ unit: "px", format: "a4", orientation: "portrait" });
      const container = document.getElementById("premium-report-container");
      
      if (!container) throw new Error("Report container not found. It might still be loading.");
      
      const pages = container.querySelectorAll(".report-page");
      
      for (let i = 0; i < pages.length; i++) {
        const page = pages[i];
        const canvas = await html2canvas(page, { scale: 2, useCORS: true, logging: false });
        const imgData = canvas.toDataURL("image/jpeg", 1.0);
        
        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
        
        if (i > 0) pdf.addPage();
        pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight);
      }
      
      pdf.save(`Sora_Fertility_Report_${leadName.replace(/\s+/g, "_") || "Patient"}.pdf`);
      trackEvent({ event: "report_downloaded", tool: "fertility_assessment" });
    } catch (err) {
      console.error(err);
      setError("Failed to generate PDF. Please try again.");
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleRestart = () => {
    setFormData({
      tryingStatus: "",
      age: 30,
      height: "",
      weight: "",
      bmi: "",
      prevBirth: "",
      tryDuration: "",
      intercourseTiming: "",
      partnerSperm: "",
      cycleReg: "",
      cycleLength: "",
      pcos: "",
      thyroid: "",
      diabetes: "",
      familyEarlyMenopause: "",
      pregnancyLosses: "",
      ectopicPregnancy: "",
      endo: "",
      pelvicPain: "",
      uterineHistory: "",
      pelvicSurgery: "",
      stiHistory: "",
      tbHistory: "",
      tbTreatment: "",
      cancerTreatment: "",
      smoking: "",
      caffeine: "",
      alcohol: "",
      recreationalDrugs: "",
      includeLab: "",
      amhValue: "",
      amhUnit: "ng/mL",
      fsh: "",
      afc: ""
    });
    setLeadName("");
    setLeadEmail("");
    setLeadPhone("");
    setLeadConsent(false);
    setResults(null);
    setShowData(false);
    setConsultOpen(false);
    setConsultSubmitting(false);
    setConsultMessage("");
    setConsultForm({
      preferredDate: "",
      preferredTime: "",
      notes: ""
    });
    setCurrentStep(0);
    setError("");
  };

  const getStepIndicator = () => {
    // Return visible steps, hiding optional lab step if omitted
    const maxProgressSteps = formData.includeLab === "yes" ? steps.length : steps.length - 1;
    const currentProgressStep = currentStep === leadStepIndex ? maxProgressSteps : Math.min(currentStep + 1, maxProgressSteps);
    return `Question ${currentProgressStep} of ${maxProgressSteps}`;
  };

  const progressTotal = formData.includeLab === "yes" ? steps.length : steps.length - 1;
  const progressStep = currentStep === leadStepIndex ? progressTotal : Math.min(currentStep, progressTotal);
  const progressPercent = Math.round((progressStep / progressTotal) * 100);

  return (
    <div className={styles.quizContainer}>
      {currentStep < resultStepIndex ? (
        <>
          {inline && currentStep < leadStepIndex && (
            <div className={styles.inlineProgressHeader}>
              <div className={styles.inlineProgressMeta}>
                <span>
                  {getStepIndicator()} — {steps[currentStep]?.section || "Assessment"}
                </span>
                <span className={styles.inlineProgressPct}>{progressPercent}%</span>
              </div>
              <div className={styles.inlineProgressTrack}>
                <div className={styles.inlineProgressFill} style={{ width: `${Math.max(progressPercent, 4)}%` }} />
              </div>
            </div>
          )}
          <div className={`${styles.quizCard} ${inline ? styles.quizCardInline : ""}`} id="wizardCard">
          {/* Progress Indicator */}
          <div className={styles.progressBar}>
            <div 
              className={styles.progressFill} 
              style={{ width: `${progressPercent}%` }}
            ></div>
          </div>

          {error && (
            <div className={styles.errorMessage}>
              <AlertTriangle width={18} height={18} />
              <span>{error}</span>
            </div>
          )}

      {/* STEP CHECKOUT */}
      {currentStep === checkoutStepIndex ? (
        <div className={styles.wizardContent}>
          <div className={styles.header}>
            <h2 className={styles.title}>Choose Your Report</h2>
            <p className={styles.subtitle}>Select the level of detail you need for your fertility evaluation.</p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', marginTop: '20px' }}>
            {/* Premium Option */}
            <div style={{ padding: '24px', border: '2px solid var(--color-primary)', borderRadius: '12px', backgroundColor: 'var(--color-surface)', position: 'relative' }}>
              <div style={{ position: 'absolute', top: '-12px', right: '20px', backgroundColor: 'var(--color-primary)', color: 'white', padding: '4px 12px', borderRadius: '12px', fontSize: '12px', fontWeight: 'bold' }}>RECOMMENDED</div>
              <h3 style={{ fontSize: '20px', fontWeight: 'bold', color: 'var(--color-text-main)', margin: '0 0 8px 0', display: 'flex', alignItems: 'center', gap: '8px' }}><Sparkles size={20} color="var(--color-primary)" /> Premium Detailed Report</h3>
              <p style={{ color: 'var(--color-text-muted)', margin: '0 0 16px 0' }}>Comprehensive clinical analysis, beautiful visual graphs, factor breakdown, and a personalized 12-month action plan.</p>
              <h4 style={{ fontSize: '24px', fontWeight: 'bold', color: 'var(--color-primary)', margin: '0 0 16px 0' }}>{pricing.symbol}{pricing.amount}</h4>
              <button 
                type="button" 
                className={styles.btnPrimary} 
                onClick={initiatePremiumCheckout}
                disabled={loading}
              >
                {loading ? "Processing..." : "Unlock Premium Report"}
              </button>
            </div>

            {/* Basic Option */}
            <div style={{ padding: '24px', border: '1px solid var(--color-border)', borderRadius: '12px', backgroundColor: 'var(--color-surface)' }}>
              <h3 style={{ fontSize: '20px', fontWeight: 'bold', color: 'var(--color-text-main)', margin: '0 0 8px 0' }}>Basic Overview</h3>
              <p style={{ color: 'var(--color-text-muted)', margin: '0 0 16px 0' }}>A simple summary of your fertility risk band without detailed breakdown or graphs.</p>
              <h4 style={{ fontSize: '24px', fontWeight: 'bold', color: 'var(--color-text-main)', margin: '0 0 16px 0' }}>Free</h4>
              <button 
                type="button" 
                className={styles.btnSecondary} 
                onClick={() => submitFinalAssessment("basic")}
                disabled={loading}
              >
                {loading ? "Processing..." : "Get Free Basic Report"}
              </button>
            </div>
          </div>
          
          {error && <p className={styles.errorMessage}><AlertTriangle width={16} height={16} /> {error}</p>}
        </div>
      ) : currentStep < leadStepIndex ? (
            /* RENDERING ALL 27 QUESTIONS INDIVIDUALLY */
            <div>
              {(() => {
                const step = steps[currentStep];
                return (
                  <div>
                    <div className={styles.stepHeader}>
                      <h3 className={styles.stepTitle}>{step.question}</h3>
                      {step.hint && <p className={styles.stepHint}>{step.hint}</p>}
                    </div>

                    {/* RENDER RADIO CHOICE STEP */}
                    {step.type === "radio" && (
                      <div className={styles.optionsGrid}>
                        {step.options.map(opt => (
                          <div 
                            key={opt.id || opt.val} 
                            className={`${styles.optionCard} ${isOptionSelected(step, opt) ? styles.selected : ""}`}
                            onClick={() => handleRadioSelect(step, opt, true)}
                          >
                            <div className={styles.radioCircle}>
                              <span className={styles.radioCircleInner}></span>
                            </div>
                            <span style={{ fontWeight: 600 }}>{opt.label}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* RENDER NUMBER INPUT STEP (AGE) */}
                    {step.type === "number" && (
                      <div className={styles.formGroup} style={{ margin: "25px 0" }}>
                        <input 
                          type="number" 
                          min={step.min} 
                          max={step.max} 
                          placeholder="e.g. 30"
                          value={formData.age || ""} 
                          onChange={(e) => {
                            setFormData(prev => ({ ...prev, age: e.target.value }));
                            setError("");
                          }}
                          className={styles.formInput}
                          style={{ paddingLeft: "16px" }}
                        />
                      </div>
                    )}

                    {/* RENDER DOUBLE INPUT STEP (HEIGHT / WEIGHT) */}
                    {step.id === "heightweight" && (
                      <div style={{ margin: "25px 0" }}>
                        <div className={styles.formGroup}>
                          <label className={styles.formLabel}>Your Height (cm)</label>
                          <input 
                            type="number"
                            placeholder="e.g. 165"
                            value={formData.height}
                            onChange={(e) => setFormData(prev => ({ ...prev, height: e.target.value }))}
                            className={styles.formInput}
                            style={{ paddingLeft: "16px" }}
                          />
                        </div>
                        <div className={styles.formGroup}>
                          <label className={styles.formLabel}>Your Weight (kg)</label>
                          <input 
                            type="number"
                            placeholder="e.g. 62"
                            value={formData.weight}
                            onChange={(e) => setFormData(prev => ({ ...prev, weight: e.target.value }))}
                            className={styles.formInput}
                            style={{ paddingLeft: "16px" }}
                          />
                        </div>
                      </div>
                    )}

                    {/* RENDER LABS INPUT STEP */}
                    {step.id === "labs" && (
                      <div style={{ margin: "25px 0" }}>
                        <div className={styles.formGroup}>
                          <label className={styles.formLabel}>Anti-Müllerian Hormone (AMH)</label>
                          <div style={{ display: "flex", gap: "10px" }}>
                            <input 
                              type="number"
                              placeholder="Value"
                              step="any"
                              value={formData.amhValue}
                              onChange={(e) => setFormData(prev => ({ ...prev, amhValue: e.target.value }))}
                              className={styles.formInput}
                              style={{ paddingLeft: "16px", flex: 1 }}
                            />
                            <select 
                              value={formData.amhUnit} 
                              onChange={(e) => setFormData(prev => ({ ...prev, amhUnit: e.target.value }))}
                              className={styles.formInput}
                              style={{ width: "120px", padding: "10px" }}
                            >
                              <option value="ng/mL">ng/mL</option>
                              <option value="pmol/L">pmol/L</option>
                            </select>
                          </div>
                        </div>

                        <div className={styles.formGroup}>
                          <label className={styles.formLabel}>Follicle-Stimulating Hormone (FSH)</label>
                          <input 
                            type="number"
                            placeholder="FSH Value (IU/L)"
                            step="any"
                            value={formData.fsh}
                            onChange={(e) => setFormData(prev => ({ ...prev, fsh: e.target.value }))}
                            className={styles.formInput}
                            style={{ paddingLeft: "16px" }}
                          />
                        </div>

                        <div className={styles.formGroup}>
                          <label className={styles.formLabel}>Antral Follicle Count (AFC)</label>
                          <input 
                            type="number"
                            placeholder="Total follicles count"
                            value={formData.afc}
                            onChange={(e) => setFormData(prev => ({ ...prev, afc: e.target.value }))}
                            className={styles.formInput}
                            style={{ paddingLeft: "16px" }}
                          />
                        </div>
                      </div>
                    )}

                    {/* STEP BUTTON NAVIGATION */}
                    {error && retrySubmitData && (
                      <div style={{ marginTop: "14px" }}>
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() => completePublicOrNext(retrySubmitData, true)}
                          className={styles.btnSecondary}
                        >
                          {loading ? "Retrying..." : "Retry Result Generation"}
                        </button>
                      </div>
                    )}
                    <div className={styles.buttonGroup} style={{ marginTop: "24px" }}>
                      <button className={styles.btnPrimary} onClick={handleNext} disabled={loading}>
                        {loading ? "Generating Overview..." : <>Continue <ArrowRight width={18} height={18} /></>}
                      </button>
                      {currentStep > 0 && (
                        <button className={styles.btnSecondary} onClick={handleBack} disabled={loading}>
                          <ChevronLeft width={18} height={18} /> Back
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>
          ) : (
            /* LEAD INTAKE GATE (STEP 29) */
            <div>
              <div className={styles.stepHeader} style={{ textAlign: "center", marginBottom: "30px" }}>
                <Activity size={48} color="var(--color-primary)" style={{ margin: "0 auto", marginBottom: "16px", opacity: 0.8 }} />
                <h3 className={styles.stepTitle} style={{ fontSize: "28px", color: "var(--color-primary)" }}>Analysis Complete</h3>
                <p className={styles.stepHint} style={{ fontSize: "16px", lineHeight: "1.6" }}>
                  Our clinical engine has successfully processed your parameters.<br/>
                  <br/>
                  <span style={{ backgroundColor: "#fef3c7", padding: "4px 8px", borderRadius: "4px", color: "#b45309", fontWeight: "bold" }}>
                    {results?.flaggedFactors?.length || 0} potential flags
                  </span> identified in your profile.<br/>
                  <br/>
                  Enter your details below to instantly reveal your personalized Triage Tier.
                </p>
              </div>

              <form onSubmit={handleLeadSubmit}>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Your Full Name</label>
                  <div className={styles.inputWrapper}>
                    <User className={styles.inputIcon} />
                    <input 
                      type="text" 
                      placeholder="e.g. Sarah Jenkins"
                      value={leadName}
                      onChange={(e) => setLeadName(e.target.value)}
                      className={styles.formInput}
                      required
                    />
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Confidential Email Address</label>
                  <p style={{ fontSize: '0.8rem', color: '#6b7280', marginTop: '-4px', marginBottom: '8px' }}>Report will be delivered on this email.</p>
                  <div className={styles.inputWrapper}>
                    <Mail className={styles.inputIcon} />
                    <input 
                      type="email" 
                      placeholder="Sarah.j@example.com"
                      value={leadEmail}
                      onChange={(e) => setLeadEmail(e.target.value)}
                      className={styles.formInput}
                      required
                    />
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Mobile Number (For Consultation Updates)</label>
                  <div className={styles.inputWrapper} style={{ display: 'flex', gap: '8px' }}>
                    <div style={{ position: 'relative', width: '100px', flexShrink: 0 }}>
                      <select
                        value={countryCode}
                        onChange={(e) => setCountryCode(e.target.value)}
                        className={styles.formInput}
                        style={{ paddingLeft: '12px', paddingRight: '24px', cursor: 'pointer', appearance: 'none', background: 'transparent' }}
                      >
                        <option value="+91">IN (+91)</option>
                        <option value="+1">US/CA (+1)</option>
                        <option value="+44">UK (+44)</option>
                        <option value="+61">AU (+61)</option>
                        <option value="+971">UAE (+971)</option>
                        <option value="+65">SG (+65)</option>
                      </select>
                      <div style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', opacity: 0.5 }}>▼</div>
                    </div>
                    <div style={{ position: 'relative', flexGrow: 1 }}>
                      <Phone className={styles.inputIcon} />
                      <input 
                        type="tel" 
                        placeholder="555-019-2834"
                        value={leadPhone}
                        onChange={(e) => setLeadPhone(e.target.value)}
                        className={styles.formInput}
                        required
                      />
                    </div>
                  </div>
                </div>

                <label className={styles.consentLabel}>
                  <input 
                    type="checkbox"
                    checked={leadConsent}
                    onChange={(e) => setLeadConsent(e.target.checked)}
                    required
                  />
                  <span>
                    I agree to the secure delivery of my FertiSTAT fertility summary, and consent to receive follow-up advisor clinical matching calls/texts on this number.
                  </span>
                </label>

                <div className={styles.buttonGroup}>
                  <button 
                    type="submit" 
                    className={styles.btnPrimary}
                    disabled={loading}
                  >
                    {loading ? "Please wait while we generate your report" : "Generate My Clinical Report"} 
                    {!loading && <ArrowRight width={18} height={18} />}
                  </button>
                  <button 
                    type="button" 
                    className={styles.btnSecondary} 
                    onClick={handleBack}
                    disabled={loading}
                  >
                    <ChevronLeft width={18} height={18} /> Back
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
        </>
      ) : (
        /* RESULTS DASHBOARD SCREEN (STEP 30) */
        <div
          className={`${styles.quizCard} ${styles.resultsCard}`}
          style={inline ? undefined : { maxHeight: "560px", overflowY: "auto" }}
          id="wizardCard"
        >
          <div className={styles.summaryHeader}>
            <span className={styles.summaryBadge}>Structured Fertility Overview</span>
            <h3 className={styles.summaryFor}>
              {leadName ? (
                <>Overview for <span>{leadName}</span></>
              ) : (
                "Your Fertility Awareness Overview"
              )}
            </h3>
            <p style={{ color: "var(--color-text-muted)", fontSize: "0.95rem", marginTop: "4px" }}>
              Age {formData.age}{formData.bmi ? ` · BMI ${formData.bmi}` : ""} · Educational awareness summary
            </p>
          </div>

          {/* Animated Gauge Chart */}
          <div className={styles.gaugeContainer}>
            <svg className={styles.gaugeSvg}>
              <circle className={styles.gaugeTrack} cx="110" cy="110" r="85" />
              <circle 
                className={`${styles.gaugeFill} ${
                  results.category === "low" ? styles.low : results.category === "medium" ? styles.medium : styles.high
                }`} 
                cx="110" 
                cy="110" 
                r="85" 
                strokeDasharray={`${2 * Math.PI * 85}`}
                strokeDashoffset={`${
                  2 * Math.PI * 85 * (1 - (results.category === "low" ? 0.33 : results.category === "medium" ? 0.66 : 0.95))
                }`}
              />
            </svg>
            <div className={styles.gaugeCenter}>
              <span className={styles.gaugeValue}>
                {results.category.toUpperCase()}
              </span>
              <span className={styles.gaugeLabel}>Triage Tier</span>
            </div>
          </div>

          {/* Actions Button Bar */}
          <div className={styles.actionsRow}>
            {reportType === "premium" && (
              <button
                className={styles.btnCta}
                onClick={handleDownloadReport}
                disabled={isGeneratingPdf}
              >
                {isGeneratingPdf ? "Generating PDF..." : <><Download width={18} height={18} /> Download Detailed Report</>}
              </button>
            )}
            {reportType === "basic" && (
              <button
                className={styles.btnPrimary}
                onClick={() => initiatePremiumCheckout()}
                style={{ marginTop: '16px', background: 'linear-gradient(135deg, #ec4899 0%, #f43f5e 100%)', boxShadow: '0 4px 15px rgba(244, 63, 94, 0.4)', border: 'none', color: 'white' }}
              >
                Unlock Premium Detailed Report ({pricing.symbol}{pricing.amount})
              </button>
            )}
          </div>

          {/* Category Recommendation Banner */}
          <div className={`${styles.categoryBanner} ${
            results.category === "low" ? styles.low : results.category === "medium" ? styles.medium : styles.high
          }`}>
            <h3 className={styles.bannerTitle}>
              <ShieldCheck width={22} height={22} />
              {results.category === "high"
                ? "Specialist Discussion Advised"
                : results.category === "medium"
                ? "Proactive Factors Noted"
                : "Low Risk Profile"}
            </h3>
            <p className={styles.bannerDesc}>
              {results.urgency ? `${results.urgency}. ` : ""}
              {results.category === "high"
                ? "Your responses include one or more factors where speaking with a qualified fertility specialist or gynaecologist soon is worthwhile. This is an educational overview, not a diagnosis."
                : results.category === "medium"
                ? "Your responses note a few factors worth monitoring or discussing at a routine appointment. Tracking your cycle and sharing this summary with a clinician can help guide next steps."
                : "Your responses did not flag urgent medical factors. Continuing healthy cycle tracking and preconception habits is a supportive baseline, and you can still consult a clinician anytime you have questions."}
            </p>
          </div>

          {/* Review & Edit Answers Toggle */}
          <div style={{ margin: "14px 0 8px" }}>
            <button
              type="button"
              onClick={() => setShowAnswerReview((prev) => !prev)}
              className={styles.btnSecondary}
              style={{ width: "auto", padding: "8px 14px", fontSize: "0.86rem" }}
            >
              {showAnswerReview ? "Hide My Answers" : "Review & Edit My Answers"}
            </button>

            {showAnswerReview && (
              <div
                style={{
                  marginTop: "12px",
                  padding: "14px 16px",
                  borderRadius: "12px",
                  background: "#faf7f2",
                  border: "1px solid #e9e2d9",
                  display: "grid",
                  gap: "8px",
                }}
              >
                {steps.map((s, idx) => {
                  const val = formData[s.key];
                  if (!val && s.id !== "age") return null;
                  return (
                    <div
                      key={s.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "10px",
                        fontSize: "0.84rem",
                        paddingBottom: "6px",
                        borderBottom: "1px solid #efe7dd",
                      }}
                    >
                      <span style={{ color: "#463f42" }}>
                        <strong>{s.question}</strong>: {getReadableValue(s.key, val)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setResults(null);
                          setShowAnswerReview(false);
                          setCurrentStep(idx);
                        }}
                        style={{
                          background: "transparent",
                          border: "none",
                          color: "#b85d6f",
                          fontWeight: 600,
                          cursor: "pointer",
                          textDecoration: "underline",
                          flexShrink: 0,
                        }}
                      >
                        Edit
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {results.category !== "low" && (
            <>
              {/* Lead Generation Matched Consultation Call Box */}
              <div className={styles.ctaBox}>
              <h3 className={styles.ctaTitle}>Book Your Free IVF Consultation Matching</h3>
              <p className={styles.ctaDesc}>
                Review your complete 27-question FertiSTAT findings in detail with one of our specialized fertility advisors. We will help map your diagnosis to top-tier laboratories and clinics.
              </p>
              <button
                type="button"
                className={styles.btnCta}
                onClick={() => {
                  setConsultOpen(prev => !prev);
                  setConsultMessage("");
                }}
              >
                <FileCheck width={20} height={20} /> Secure My Priority Consult
              </button>
              {consultOpen && (
                <form className={styles.consultForm} onSubmit={handleConsultSubmit}>
                  <div className={styles.consultGrid}>
                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>Preferred Date</label>
                      <input
                        type="date"
                        value={consultForm.preferredDate}
                        onChange={(e) => setConsultForm(prev => ({ ...prev, preferredDate: e.target.value }))}
                        className={styles.formInput}
                        required
                      />
                    </div>
                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>Preferred Time</label>
                      <div className={styles.inputWrapper}>
                        <Clock className={styles.inputIcon} />
                        <select
                          value={consultForm.preferredTime}
                          onChange={(e) => setConsultForm(prev => ({ ...prev, preferredTime: e.target.value }))}
                          className={styles.formInput}
                          required
                        >
                          <option value="">Select a window</option>
                          <option value="Morning">Morning</option>
                          <option value="Afternoon">Afternoon</option>
                          <option value="Evening">Evening</option>
                        </select>
                      </div>
                    </div>
                  </div>
                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>Notes</label>
                    <textarea
                      value={consultForm.notes}
                      onChange={(e) => setConsultForm(prev => ({ ...prev, notes: e.target.value }))}
                      className={`${styles.formInput} ${styles.consultNotes}`}
                      placeholder="Share anything you want the coordinator to know"
                      maxLength={500}
                    />
                  </div>
                  <button type="submit" className={styles.btnConsultSubmit} disabled={consultSubmitting}>
                    {consultSubmitting ? "Sending Request..." : "Send Consultation Request"}
                  </button>
                </form>
              )}
              {consultMessage && (
                <p className={styles.consultMessage}>{consultMessage}</p>
              )}
            </div>
            </>
          )}

          {/* OVARIAN RESERVE LAB CLUSTER PANEL */}
          {results.ovarianReserve && (
            <div className={styles.categoryBanner} style={{ background: "hsl(140, 20%, 94%)", border: "1px solid var(--color-border)", margin: "25px 0" }}>
              <h3 className={styles.bannerTitle} style={{ color: "var(--color-primary-dark)" }}>
                <Award width={22} height={22} style={{ color: "var(--color-gold-dark)" }} />
                Ovarian Reserve: {results.ovarianReserve.reserve.toUpperCase()}
              </h3>
              <p className={styles.bannerDesc} style={{ color: "var(--color-text-main)" }}>
                Based on AMH ({formData.amhValue} {formData.amhUnit}), FSH ({formData.fsh} IU/L), and AFC ({formData.afc} follicles) parameters, you correspond to **AAFA Ovarian Reserve Cluster {results.ovarianReserve.cluster}**.
              </p>
            </div>
          )}

          {/* Clinical Flagged Markers (27 Questions detail outputs) */}
          <div className={styles.findingsSection}>
            <h4 className={styles.sectionTitle}>
              <Activity width={18} height={18} />
              Clinical Flagged Markers ({results.flaggedFactors.length})
            </h4>
            {results.flaggedFactors.length > 0 ? (
              <div className={styles.findingsList}>
                {results.flaggedFactors.map((factor, idx) => (
                  <div key={idx} className={styles.findingItem}>
                    <div className={`${styles.findingBullet} ${factor.level === "red" ? styles.red : styles.amber}`}></div>
                    <div className={styles.findingText}>
                      <strong>{factor.title}</strong>: {factor.label}. <br />
                      <span style={{ fontSize: "0.85rem", opacity: 0.8, display: "inline-block", marginTop: "4px" }}>
                        {factor.detail || "This factor serves as key medical context for reproductive planning."}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className={styles.noFindings}>No red or amber parameters were identified. You present a green reference-level profile.</p>
            )}
          </div>



          <p className={styles.resultsDisclaimer}>
            * This triage evaluation is calibrated against FertiSTAT (Bunting & Boivin, Human Reproduction, 2010) criteria. It is designed to evaluate statistical clinical indicators and does not constitute medical advice or predict personal pregnancy likelihood. All medical pathways require professional diagnostic testing.
          </p>

          {!consumerMode && (
            <PublicAssessmentSavePrompt
              assessmentType="fertility"
              assessmentVersion="1.0"
              answers={formData}
              resultSnapshot={results}
              resultSummary={summarizeAssessmentResult("fertility", results)}
              submissionKey={`fertility-${results.category}-${results.redCount}-${results.amberCount}-${formData.age || ""}`}
            />
          )}

          <button className={styles.btnRestart} onClick={handleRestart}>
            <RotateCcw width={16} height={16} /> Restart Assessment
          </button>
        </div>
      )}
      
      {/* Hidden Premium Report Template for PDF Generation */}
      {results && reportType === "premium" && (
        <div style={{ position: 'absolute', top: '-9999px', left: '-9999px' }}>
          <PremiumReportTemplate 
            results={results} 
            formData={formData} 
            leadName={leadName} 
            reportSettings={reportSettings}
          />
        </div>
      )}
    </div>
  );
}
