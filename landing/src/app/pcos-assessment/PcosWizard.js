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
  FileCheck,
  Award,
  BookOpen,
  Download
} from "lucide-react";
import styles from "./PcosWizard.module.css";
import PcosReportTemplate from "./PcosReportTemplate";
import { trackEvent } from "../../lib/analytics";
import { summarizeAssessmentResult } from "@/lib/journey/assessments";
import PublicAssessmentSavePrompt from "@/components/journey/PublicAssessmentSavePrompt";

const CLINIC_ID = process.env.NEXT_PUBLIC_SORA_CLINIC_ID || "clinic_sora_ivf_clinic_613110";

const pcosSteps = [
  {
    section: "Eligibility",
    id: "age",
    question: "What is your current age?",
    hint: "Must be between 18 and 50.",
    type: "number",
    min: 10,
    max: 100,
    key: "age",
    placeholder: "Years"
  },
  {
    section: "Eligibility",
    id: "pregnancy",
    question: "Are you currently pregnant?",
    hint: "This assessment is for non-pregnant women.",
    type: "radio",
    key: "pregnancy",
    options: [
      { val: "yes", label: "Yes" },
      { val: "no", label: "No" }
    ]
  },
  {
    section: "Eligibility",
    id: "menopause",
    question: "Are you post-menopausal?",
    hint: "This assessment is designed for pre-menopausal women.",
    type: "radio",
    key: "menopause",
    options: [
      { val: "yes", label: "Yes" },
      { val: "no", label: "No" }
    ]
  },
  {
    section: "Menstrual History",
    id: "cycleLength",
    question: "What is your typical menstrual cycle length?",
    hint: "Count from the first day of one period to the first day of the next.",
    type: "radio",
    key: "cycleLength",
    options: [
      { val: "regular", label: "Regular (21-35 days)" },
      { val: "irregular", label: "Irregular (36-45 days)" },
      { val: "highlyIrregular", label: "Highly Irregular (>45 days) or Absent" }
    ]
  },
  {
    section: "Menstrual History",
    id: "periodsPerYear",
    question: "How many periods do you have in a typical year?",
    hint: "Exclude times when you were pregnant or using continuous hormonal contraception.",
    type: "radio",
    key: "periodsPerYear",
    options: [
      { val: "nineOrMore", label: "9 or more" },
      { val: "eightOrFewer", label: "8 or fewer" }
    ]
  },
  {
    section: "Physical Symptoms",
    id: "facialHair",
    question: "Do you experience excessive facial or body hair growth?",
    hint: "Think about coarse, dark hair on the chin, upper lip, chest, or abdomen.",
    type: "radio",
    key: "facialHair",
    options: [
      { val: "none", label: "None or minimal" },
      { val: "mild", label: "Mild to moderate" },
      { val: "severe", label: "Severe" }
    ]
  },
  {
    section: "Physical Symptoms",
    id: "acne",
    question: "Do you struggle with acne?",
    hint: "Especially persistent acne along the jawline or cystic acne.",
    type: "radio",
    key: "acne",
    options: [
      { val: "none", label: "None" },
      { val: "mild", label: "Mild or occasional" },
      { val: "severe", label: "Moderate to severe (persistent/cystic)" }
    ]
  },
  {
    section: "Physical Symptoms",
    id: "hairThinning",
    question: "Have you noticed hair thinning or hair loss on your scalp?",
    hint: "Particularly around the crown or widening of the hair part.",
    type: "radio",
    key: "hairThinning",
    options: [
      { val: "none", label: "None" },
      { val: "mild", label: "Mild to moderate (noticeable parting)" }
    ]
  },
  {
    section: "Metabolic Health",
    id: "heightweight",
    question: "What is your height and weight?",
    hint: "This helps calculate BMI, which is an important metabolic indicator.",
    type: "double"
  },
  {
    section: "Metabolic Health",
    id: "waist",
    question: "What is your waist circumference?",
    hint: "Measured around the smallest part of your waist, just above the belly button.",
    type: "radio",
    key: "waist",
    options: [
      { val: "normal", label: "Less than 80 cm (31.5 inches)" },
      { val: "high", label: "80 cm (31.5 inches) or more" },
      { val: "notSure", label: "Not sure" }
    ]
  },
  {
    section: "Metabolic Health",
    id: "acanthosis",
    question: "Have you noticed dark, velvety patches of skin?",
    hint: "Commonly found on the back of the neck, armpits, or groin (Acanthosis Nigricans).",
    type: "radio",
    key: "acanthosis",
    options: [
      { val: "no", label: "No" },
      { val: "yes", label: "Yes" }
    ]
  },
  {
    section: "Family History",
    id: "familyPcos",
    question: "Does anyone in your immediate family have PCOS?",
    hint: "Mother, sister, or daughter.",
    type: "radio",
    key: "familyPcos",
    options: [
      { val: "no", label: "No" },
      { val: "yes", label: "Yes" },
      { val: "notSure", label: "Not sure" }
    ]
  },
  {
    section: "Family History",
    id: "familyDiabetes",
    question: "Does anyone in your immediate family have Type 2 Diabetes?",
    hint: "Mother, father, brother, or sister.",
    type: "radio",
    key: "familyDiabetes",
    options: [
      { val: "no", label: "No" },
      { val: "yes", label: "Yes" },
      { val: "notSure", label: "Not sure" }
    ]
  },
  {
    section: "Fertility Goals",
    id: "tryingDuration",
    question: "Are you currently trying to conceive? If so, for how long?",
    hint: "PCOS can affect ovulation and time to conception.",
    type: "radio",
    key: "tryingDuration",
    options: [
      { val: "notTrying", label: "Not trying or less than 6 months" },
      { val: "sixToTwelve", label: "6 to 12 months" },
      { val: "overTwelve", label: "More than 12 months" }
    ]
  }
];

export default function PcosWizard({
  clinicId = CLINIC_ID,
  onComplete,
  inline = false,
  publicMode = false,
  consumerMode = false,
  onSavedToAccount,
}) {
  const leadStepIndex = pcosSteps.length;
  const resultStepIndex = pcosSteps.length + 1;
  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState(null);
  const [retrySubmitData, setRetrySubmitData] = useState(null);
  const [showAnswerReview, setShowAnswerReview] = useState(false);
  const startedEventSentRef = useRef(false);
  const completedEventSentRef = useRef(false);
  const currentStepRef = useRef(0);
  const resultsRef = useRef(null);
  
  const [formData, setFormData] = useState({
    age: "",
    pregnancy: "",
    menopause: "",
    cycleLength: "",
    periodsPerYear: "",
    facialHair: "",
    acne: "",
    hairThinning: "",
    height: "",
    weight: "",
    bmi: "",
    waist: "",
    acanthosis: "",
    familyPcos: "",
    familyDiabetes: "",
    tryingDuration: "",
  });

  const [leadName, setLeadName] = useState("");
  const [leadEmail, setLeadEmail] = useState("");
  const [leadPhone, setLeadPhone] = useState("");
  const [countryCode, setCountryCode] = useState("+91");
  const [leadConsent, setLeadConsent] = useState(false);

  // Restore saved quiz progress
  useEffect(() => {
    try {
      const saved = localStorage.getItem("sora_quiz_save_pcos");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Date.now() - parsed.timestamp < 24 * 60 * 60 * 1000) {
          // eslint-disable-next-line react-hooks/set-state-in-effect
          if (parsed.formData) setFormData(parsed.formData);
          if (parsed.currentStep !== undefined) setCurrentStep(parsed.currentStep);
        } else {
          localStorage.removeItem("sora_quiz_save_pcos");
        }
      }
    } catch (e) {
      console.error("Failed to restore pcos quiz state:", e);
    }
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
        localStorage.setItem("sora_quiz_save_pcos", JSON.stringify(payload));
      } catch (e) {}
    }
  }, [formData, currentStep, results]);

  useEffect(() => {
    currentStepRef.current = currentStep;
    resultsRef.current = results;
  }, [currentStep, results]);

  useEffect(() => {
    if (!publicMode || consumerMode || typeof window === "undefined") return undefined;
    const handlePageHide = () => {
      if (currentStepRef.current > 0 && !resultsRef.current && !completedEventSentRef.current) {
        trackEvent({
          event: "pcos_assessment_abandon",
          tool: "pcos_assessment",
          metadata: { step: currentStepRef.current },
        });
      }
    };
    window.addEventListener("pagehide", handlePageHide);
    return () => window.removeEventListener("pagehide", handlePageHide);
  }, [publicMode, consumerMode]);

  useEffect(() => {
    const cardElement = document.getElementById("pcosWizardCard");
    if (cardElement) cardElement.scrollTop = 0;
  }, [currentStep]);

  const requestAssessment = async (overrideData = null) => {
    const payloadToAssess = overrideData || formData;
    const response = await fetch("/api/pcos-assessment", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Sora-Clinic-Id": clinicId },
      body: JSON.stringify(payloadToAssess),
    });
    const result = await response.json().catch(() => null);

    if (!response.ok || !result?.assessment) {
      throw new Error(result?.message || "Assessment service failed.");
    }

    return result.assessment;
  };

  const completePublicAssessment = async (finalData) => {
    setError("");
    setLoading(true);
    setRetrySubmitData(finalData);
    try {
      const assessmentData = await requestAssessment(finalData);
      setRetrySubmitData(null);
      setResults(assessmentData);
      try {
        localStorage.removeItem("sora_quiz_save_pcos");
      } catch {}

      if (publicMode && !consumerMode && !completedEventSentRef.current) {
        completedEventSentRef.current = true;
        trackEvent({ event: "pcos_assessment_complete", tool: "pcos_assessment" });
        trackEvent({ event: "pcos_assessment_result_view", tool: "pcos_assessment" });
      }

      if (consumerMode) {
        const key = `pcos-${assessmentData.score}-${assessmentData.category}-${finalData.age || ""}`;
        const saveRes = await fetch("/api/my-journey/assessments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            assessment_type: "pcos",
            assessment_version: "1.0",
            submission_key: key,
            answers: finalData,
            result_snapshot: assessmentData,
            result_summary: summarizeAssessmentResult("pcos", assessmentData),
          }),
        }).catch(() => null);
        const savedJson = saveRes ? await saveRes.json().catch(() => null) : null;
        if (savedJson?.success && savedJson.result) {
          onSavedToAccount?.(savedJson.result);
        }
      }

      setCurrentStep(resultStepIndex);
    } catch (err) {
      setError(err.message || "Unable to generate your PCOS overview. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const trackStepProgress = (step) => {
    if (!publicMode || consumerMode) return;
    if (!startedEventSentRef.current) {
      startedEventSentRef.current = true;
      trackEvent({ event: "pcos_assessment_start", tool: "pcos_assessment" });
    }
    if (step?.id) {
      trackEvent({
        event: "pcos_assessment_step_complete",
        tool: "pcos_assessment",
        metadata: { step: currentStep + 1, step_id: step.id },
      });
    }
  };

  const handleNext = () => {
    const step = pcosSteps[currentStep];
    setError("");
    let nextData = formData;

    if (step.id === "age") {
      const val = Number(formData.age);
      if (!val || val < 10 || val > 100) {
        setError("Please enter a valid age.");
        return;
      }
      if (val < 18 || val > 50) {
        setError("This screening is designed for women aged 18-50. Please consult your physician for personalized advice.");
        return;
      }
    } else if (step.id === "pregnancy" && formData.pregnancy === "yes") {
      setError("This screening is intended for non-pregnant individuals. Please consult your OB/GYN.");
      return;
    } else if (step.id === "menopause" && formData.menopause === "yes") {
      setError("This screening is intended for pre-menopausal individuals. Please consult your doctor.");
      return;
    } else if (step.id === "heightweight") {
      const h = Number(formData.height);
      const w = Number(formData.weight);
      if (!h || !w || h < 130 || h > 220 || w < 30 || w > 250) {
        setError("Please enter realistic height (130-220 cm) and weight (30-250 kg).");
        return;
      }
      const bmiVal = Number((w / ((h / 100) ** 2)).toFixed(1));
      nextData = { ...formData, bmi: bmiVal };
      setFormData(nextData);
    } else if (step.type === "radio") {
      const val = formData[step.key];
      if (!val) {
        setError("Please select an option.");
        return;
      }
    }

    trackStepProgress(step);

    if (currentStep + 1 === leadStepIndex && (publicMode || consumerMode)) {
      completePublicAssessment(nextData);
      return;
    }

    setCurrentStep(prev => prev + 1);
  };

  const handleBack = () => {
    setError("");
    setCurrentStep(prev => prev - 1);
  };

  const handleRadioSelect = (step, option, autoAdvance = false) => {
    const updatedData = { ...formData, [step.key]: option.val };
    setFormData(updatedData);
    setError("");

    // Enforce eligibility rules even when clicking radio options directly
    if (step.id === "pregnancy" && option.val === "yes") {
      setError("This screening is intended for non-pregnant individuals. Please consult your OB/GYN.");
      return;
    }
    if (step.id === "menopause" && option.val === "yes") {
      setError("This screening is intended for pre-menopausal individuals. Please consult your doctor.");
      return;
    }

    if (autoAdvance) {
      setTimeout(() => {
        trackStepProgress(step);
        if (currentStep + 1 === leadStepIndex && (publicMode || consumerMode)) {
          completePublicAssessment(updatedData);
        } else {
          setCurrentStep(prev => prev + 1);
        }
      }, 220);
    }
  };

  const handleLeadSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    if (!leadName.trim() || !leadEmail.trim() || !leadPhone.trim() || !leadConsent) {
      setError("Please fill in all details and accept the consent.");
      return;
    }

    setError("");
    setLoading(true);

    try {
      // 1. Calculate Score Server Side
      const assessmentData = await requestAssessment();
      setResults(assessmentData);
      
      // Wipe auto-save on completion
      try { localStorage.removeItem("sora_quiz_save_pcos"); } catch(e) {}
      
      // 2. Submit Lead
      const payload = {
        clinicId,
        name: leadName,
        email: leadEmail,
        phone: `${countryCode} ${leadPhone}`,
        source: "pcos_assessment",
        age: formData.age,
        pcos_assessment_score: assessmentData.score,
        pcos_risk_level: assessmentData.category,
        pcos_pattern: assessmentData.patternInsights?.join(", "),
        pcos_responses: formData,
        lead_priority: assessmentData.score >= 50 ? "HIGH" : "NORMAL"
      };

      await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      trackEvent({ event: "tool_completed", tool: "pcos_assessment" });

      if (consumerMode) {
        const key = `pcos-${assessmentData.score}-${assessmentData.category}-${formData.age || ""}`;
        const saveRes = await fetch("/api/my-journey/assessments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            assessment_type: "pcos",
            assessment_version: "1.0",
            submission_key: key,
            answers: formData,
            result_snapshot: assessmentData,
            result_summary: summarizeAssessmentResult("pcos", assessmentData),
          }),
        }).catch(() => null);
        const savedJson = saveRes ? await saveRes.json().catch(() => null) : null;
        if (savedJson?.success && savedJson.result) {
          onSavedToAccount?.(savedJson.result);
        }
      }

      setCurrentStep(resultStepIndex);
    } catch (err) {
      setError(err.message || "Failed to process assessment.");
    } finally {
      setLoading(false);
    }
  };

  if (currentStep === resultStepIndex && results) {
    return (
      <div>
        <PcosReportTemplate
          assessment={results}
          patientData={{ name: leadName || "Personal Screening", age: formData.age, bmi: formData.bmi }}
          onClose={onComplete}
        />

        <div style={{ maxWidth: "820px", margin: "16px auto 0", padding: "0 16px", display: "grid", gap: "14px" }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", justifyContent: "center" }}>
            <button
              type="button"
              onClick={() => setShowAnswerReview((prev) => !prev)}
              className={styles.btnBackText}
              style={{ border: "1px solid #d6ccc0", borderRadius: "10px", padding: "9px 16px", background: "#fff" }}
            >
              {showAnswerReview ? "Hide My Answers" : "Review & Edit My Answers"}
            </button>
            <button
              type="button"
              onClick={() => {
                setResults(null);
                setShowAnswerReview(false);
                setCurrentStep(0);
              }}
              className={styles.btnBackText}
              style={{ border: "1px solid #d6ccc0", borderRadius: "10px", padding: "9px 16px", background: "#fff" }}
            >
              <RotateCcw size={15} /> Start New Assessment
            </button>
          </div>

          {showAnswerReview && (
            <div style={{ padding: "16px", borderRadius: "14px", background: "#faf7f2", border: "1px solid #e9e2d9", display: "grid", gap: "8px" }}>
              {pcosSteps.map((s, idx) => (
                <div
                  key={s.id}
                  style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", fontSize: "0.86rem", paddingBottom: "6px", borderBottom: "1px solid #efe7dd" }}
                >
                  <span>
                    <strong>{s.question}</strong>:{" "}
                    {s.id === "heightweight"
                      ? `${formData.height} cm / ${formData.weight} kg (BMI ${formData.bmi})`
                      : formData[s.key] || "—"}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setResults(null);
                      setShowAnswerReview(false);
                      setCurrentStep(idx);
                    }}
                    style={{ background: "transparent", border: "none", color: "#b85d6f", fontWeight: 600, cursor: "pointer", textDecoration: "underline", flexShrink: 0 }}
                  >
                    Edit
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {!consumerMode && (
          <div style={{ maxWidth: "820px", margin: "0 auto", padding: "0 16px 32px" }}>
            <PublicAssessmentSavePrompt
              assessmentType="pcos"
              assessmentVersion="1.0"
              answers={formData}
              resultSnapshot={results}
              resultSummary={summarizeAssessmentResult("pcos", results)}
              submissionKey={`pcos-${results.score}-${results.category}-${formData.age || ""}`}
            />
          </div>
        )}
      </div>
    );
  }

  const progressPct = Math.round(Math.min(((currentStep + 1) / pcosSteps.length) * 100, 100));

  return (
    <div className={`${styles.wizardContainer} ${inline ? styles.wizardContainerInline : ""}`} id="pcosWizardCard">
      <div className={styles.wizardHeader}>
        <div className={styles.progressHeader}>
          <span className={styles.progressText}>
            Step {Math.min(currentStep + 1, pcosSteps.length)} of {pcosSteps.length} — {pcosSteps[currentStep]?.section || "Assessment"}
          </span>
          <span className={styles.progressPctPill}>{progressPct}%</span>
        </div>
        <div className={styles.progressBar}>
          <div className={styles.progressFill} style={{ width: `${progressPct}%` }}></div>
        </div>
      </div>

      <div className={`${styles.wizardBody} ${inline ? styles.wizardBodyInline : ""}`} style={{ pointerEvents: loading ? 'none' : 'auto', opacity: loading ? 0.8 : 1 }}>
        {error && (
          <div className={styles.errorMessage}>
            <AlertTriangle size={18} />
            <span>{error}</span>
            {retrySubmitData && (
              <button
                type="button"
                disabled={loading}
                onClick={() => completePublicAssessment(retrySubmitData)}
                style={{ marginLeft: "auto", background: "#fff", border: "1px solid #913443", color: "#913443", borderRadius: "8px", padding: "5px 10px", fontSize: "0.82rem", fontWeight: 600, cursor: "pointer" }}
              >
                {loading ? "Retrying..." : "Retry"}
              </button>
            )}
          </div>
        )}

        {currentStep < leadStepIndex && (
          <div className={styles.stepContent}>
            <div className={styles.sectionBadge}>{pcosSteps[currentStep].section}</div>
            <h2 className={styles.questionText}>{pcosSteps[currentStep].question}</h2>
            {pcosSteps[currentStep].hint && <p className={styles.questionHint}>{pcosSteps[currentStep].hint}</p>}

            {pcosSteps[currentStep].type === "radio" && (
              <div className={styles.optionsGrid}>
                {pcosSteps[currentStep].options.map(opt => (
                  <button 
                    key={opt.val}
                    className={`${styles.optionBtn} ${formData[pcosSteps[currentStep].key] === opt.val ? styles.selected : ""}`}
                    onClick={() => handleRadioSelect(pcosSteps[currentStep], opt, true)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            {pcosSteps[currentStep].type === "number" && (
              <div className={styles.inputGroup}>
                <input 
                  type="number" 
                  className={styles.numInput}
                  value={formData[pcosSteps[currentStep].key]} 
                  onChange={(e) => setFormData(prev => ({...prev, [pcosSteps[currentStep].key]: e.target.value}))}
                  placeholder={pcosSteps[currentStep].placeholder}
                />
              </div>
            )}

            {pcosSteps[currentStep].type === "double" && (
              <div className={styles.doubleInputGrid}>
                <div className={styles.inputField}>
                  <label>Height (cm)</label>
                  <input type="number" className={styles.numInput} placeholder="e.g. 165" value={formData.height} onChange={(e) => setFormData(prev => ({...prev, height: e.target.value}))}/>
                </div>
                <div className={styles.inputField}>
                  <label>Weight (kg)</label>
                  <input type="number" className={styles.numInput} placeholder="e.g. 60" value={formData.weight} onChange={(e) => setFormData(prev => ({...prev, weight: e.target.value}))}/>
                </div>
              </div>
            )}
            
            <div className={styles.stepActions} style={{ display: 'flex', justifyContent: currentStep > 0 ? 'space-between' : 'flex-end', alignItems: 'center', gap: '12px' }}>
              {currentStep > 0 && (
                <button type="button" className={styles.btnBackText} onClick={handleBack} disabled={loading}>
                  <ChevronLeft size={16} /> Back
                </button>
              )}
              <button className={`${styles.btnPrimary} ${styles.btnNext}`} onClick={handleNext} disabled={loading}>
                {loading ? "Generating Overview..." : <>Continue <ArrowRight size={18}/></>}
              </button>
            </div>
          </div>
        )}

        {currentStep === leadStepIndex && (
          <div className={styles.leadCaptureSection}>
            <div className={styles.leadHeader}>
              <div className={styles.leadIcon}><FileCheck size={32} color="var(--color-primary)"/></div>
              <h2>Your assessment is ready.</h2>
              <p>Where should we send your secure risk report?</p>
            </div>
            
            <form onSubmit={handleLeadSubmit} className={styles.leadForm}>
              <div className={styles.inputGroup}>
                <label>Full Name</label>
                <div className={styles.inputWrapper}>
                  <User size={18} className={styles.inputIcon}/>
                  <input type="text" placeholder="Jane Doe" value={leadName} onChange={e => setLeadName(e.target.value)} required />
                </div>
              </div>
              <div className={styles.inputGroup}>
                <label>Email Address</label>
                <div className={styles.inputWrapper}>
                  <Mail size={18} className={styles.inputIcon}/>
                  <input type="email" placeholder="jane@example.com" value={leadEmail} onChange={e => setLeadEmail(e.target.value)} required />
                </div>
              </div>
              <div className={styles.inputGroup}>
                <label>Mobile Number</label>
                <div className={styles.phoneWrapper}>
                  <input type="text" className={styles.countryCodeInput} value={countryCode} onChange={e => setCountryCode(e.target.value)} required style={{width: "60px"}}/>
                  <div className={styles.inputWrapper} style={{flex: 1}}>
                    <Phone size={18} className={styles.inputIcon}/>
                    <input type="tel" placeholder="9876543210" value={leadPhone} onChange={e => setLeadPhone(e.target.value)} required />
                  </div>
                </div>
              </div>

              <div className={styles.consentCheckbox}>
                <input type="checkbox" id="consentBox" checked={leadConsent} onChange={e => setLeadConsent(e.target.checked)}/>
                <label htmlFor="consentBox">I consent to SORA processing my health inputs to generate a report, in accordance with the Privacy Policy.</label>
              </div>

              <button type="submit" disabled={loading} className={`${styles.btnPrimary} ${styles.btnSubmit}`}>
                {loading ? "Generating Report..." : "View My Report"} <Sparkles size={18}/>
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
