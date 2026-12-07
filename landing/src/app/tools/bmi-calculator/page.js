"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  ChevronRight,
  HeartPulse,
  HelpCircle,
  Info,
  Scale,
  Stethoscope,
} from "lucide-react";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import AdsterraAd from "../../components/AdsterraAd";
import { trackEvent } from "../../../lib/analytics";
import styles from "../toolEditorial.module.css";
import editorial from "./editorial.module.css";

const FAQS = [
  {
    q: "What is Body Mass Index (BMI)?",
    a: "BMI is a simple ratio calculated from your height and weight (kg/m²). Clinicians use it as a quick, standardised screening reference alongside medical history and lab tests—not as a standalone diagnosis.",
  },
  {
    q: "Does BMI directly measure body fat or health?",
    a: "No. BMI does not distinguish between muscle mass, bone density, fluid, and body fat, and it does not show where fat is carried. Two people with the same BMI can have very different metabolic and reproductive health profiles.",
  },
  {
    q: "How can a low BMI affect ovulation and fertility?",
    a: "Being underweight (BMI below 18.5 kg/m²) or experiencing rapid weight loss can reduce oestrogen signalling from the brain to the ovaries, leading to irregular cycles or missed ovulation.",
  },
  {
    q: "How can a higher BMI affect fertility?",
    a: "Higher BMI ranges can be associated with insulin resistance and hormonal shifts that sometimes disrupt regular ovulation, particularly alongside conditions such as PCOS. Many people across higher BMI ranges still ovulate and conceive naturally.",
  },
  {
    q: "Are standard WHO BMI cut-offs the same for everyone?",
    a: "The standard WHO adult bands (<18.5, 18.5–24.9, 25.0–29.9, 30.0+) are widely used internationally, though WHO notes that body proportions and metabolic risk vary across populations—including South Asian adults, where clinicians sometimes consider metabolic markers at lower BMI thresholds.",
  },
  {
    q: "Can a BMI calculator tell me if I can get pregnant?",
    a: "No. Fertility depends on many factors—age, ovulation, fallopian tubes, uterine health, and partner sperm health. BMI is only one piece of context.",
  },
  {
    q: "Do fertility clinics use BMI thresholds for IVF?",
    a: "Some fertility clinics and anaesthesia teams review BMI when planning egg retrieval sedation or medication dosing. Ask your specific clinic how they individualise care rather than relying on general online cut-offs.",
  },
  {
    q: "How much weight change helps ovulation if BMI is high?",
    a: "ACOG guidance notes that for individuals with obesity and irregular ovulation, modest lifestyle-supported reductions of around 5% to 10% of baseline weight can often help restore more regular ovulation—without needing extreme dieting.",
  },
  {
    q: "Does BMI matter during pregnancy?",
    a: "Pre-pregnancy BMI helps clinicians tailor antenatal care, such as early glucose screening and recommended gestational weight gain ranges, to support maternal and fetal wellbeing.",
  },
  {
    q: "Does this calculator store my height or weight?",
    a: "No. Your BMI calculation runs locally in your browser without saving your measurements to a personal profile.",
  },
];

export default function BmiCalculator() {
  const [unit, setUnit] = useState("metric");
  const [heightCm, setHeightCm] = useState("");
  const [weightKg, setWeightKg] = useState("");
  const [heightFt, setHeightFt] = useState("");
  const [heightIn, setHeightIn] = useState("");
  const [weightLbs, setWeightLbs] = useState("");
  const [results, setResults] = useState(null);
  const [hasTrackedStart, setHasTrackedStart] = useState(false);

  React.useEffect(() => {
    trackEvent({ event: "tool_viewed", tool: "bmi_calculator" });
  }, []);

  const trackStart = () => {
    if (!hasTrackedStart) {
      trackEvent({ event: "tool_started", tool: "bmi_calculator" });
      setHasTrackedStart(true);
    }
  };

  const calculateBMI = (e) => {
    e.preventDefault();
    let bmi = 0;

    if (unit === "metric") {
      if (!heightCm || !weightKg) return;
      const heightM = parseFloat(heightCm) / 100;
      bmi = parseFloat(weightKg) / (heightM * heightM);
    } else {
      if (!heightFt || !weightLbs) return;
      const ft = parseFloat(heightFt);
      const inches = parseFloat(heightIn) || 0;
      const totalInches = ft * 12 + inches;
      const lbs = parseFloat(weightLbs);
      bmi = (lbs / (totalInches * totalInches)) * 703;
    }

    if (isNaN(bmi) || bmi <= 0) return;

    let category = "";
    let fertilityImpact = "";
    let badgeBg = "#edf2ee";
    let badgeColor = "#395745";

    if (bmi < 18.5) {
      category = "Underweight";
      fertilityImpact =
        "Being underweight can cause irregular cycles or interrupt ovulation. Speaking with a fertility specialist or nutritionist can help evaluate your full clinical picture.";
      badgeBg = "#fbf2e3";
      badgeColor = "#82551b";
    } else if (bmi >= 18.5 && bmi < 24.9) {
      category = "Healthy Weight";
      fertilityImpact =
        "In fertility and reproductive care, BMI is used as one baseline reference alongside menstrual cycle regularity, ovulation tracking, and clinical hormone panels.";
      badgeBg = "#edf2ee";
      badgeColor = "#395745";
    } else if (bmi >= 25 && bmi < 29.9) {
      category = "Overweight";
      fertilityImpact =
        "Higher BMI ranges can sometimes influence estrogen balance and ovulatory consistency, though individual metabolic and hormonal profiles vary widely.";
      badgeBg = "#fbf2e3";
      badgeColor = "#82551b";
    } else {
      category = "Obesity";
      fertilityImpact =
        "Elevated BMI can be associated with ovulatory irregularity and hormonal shifts. Always interpret BMI alongside a qualified healthcare provider who evaluates your full clinical picture.";
      badgeBg = "#fae8ea";
      badgeColor = "#913443";
    }

    const clamped = Math.min(40, Math.max(12, bmi));
    const markerPct = ((clamped - 12) / (40 - 12)) * 100;

    setResults({
      bmi: bmi.toFixed(1),
      category,
      fertilityImpact,
      badgeBg,
      badgeColor,
      markerPct: `${markerPct.toFixed(1)}%`,
    });
    trackEvent({ event: "tool_completed", tool: "bmi_calculator" });
  };

  return (
    <div className={styles.page}>
      <Navbar />

      <main className={styles.wrapper}>
        <nav className={styles.breadcrumb} aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <ChevronRight size={14} aria-hidden="true" />
          <Link href="/tools">Tools Hub</Link>
          <ChevronRight size={14} aria-hidden="true" />
          <span className={styles.breadcrumbCurrent}>BMI Calculator</span>
        </nav>

        <section className={editorial.introGrid} aria-label="BMI calculator introduction">
          <div>
            <span className={editorial.eyebrow}>BMI Fertility Calculator</span>
            <h1 className={editorial.h1}>How does BMI relate to fertility and reproductive health?</h1>
            <p className={editorial.leadText}>
              Body Mass Index (BMI) is a simple weight-for-height ratio that clinicians often record alongside blood pressure, cycle history, and hormone tests. Because both very low and higher body weight can influence hormone signalling and ovulation, BMI is one useful reference point—never a diagnosis on its own.
            </p>
            <p className={editorial.leadText}>
              Calculate your BMI below in metric or imperial units, and read what this screening metric can and cannot tell you.
            </p>
          </div>
          <div className={editorial.heroImageWrap}>
            <Image
              src="/bmi-hero.jpg"
              alt="Woman sitting calmly in natural morning daylight preparing fruit and herbal tea"
              width={640}
              height={480}
              priority
              className={editorial.heroImage}
            />
          </div>
        </section>

        <div className={styles.grid}>
          <div className={styles.mainCol}>
            <section className={styles.card} onFocusCapture={trackStart} onClickCapture={trackStart}>
              <h2 className={styles.title} style={{ fontSize: "1.5rem" }}>
                BMI &amp; Reproductive Health Context
              </h2>
              <p className={styles.subtitle}>
                Calculate your Body Mass Index as a baseline screening reference alongside cycle patterns and clinical hormone markers.
              </p>

              <div
                role="tablist"
                aria-label="Measurement unit"
                style={{
                  display: "inline-flex",
                  background: "#faf7f2",
                  border: "1px solid #e6ddd3",
                  borderRadius: "8px",
                  padding: "4px",
                  marginBottom: "20px",
                  gap: "4px",
                }}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={unit === "metric"}
                  onClick={() => setUnit("metric")}
                  style={{
                    padding: "8px 14px",
                    borderRadius: "6px",
                    border: "none",
                    background: unit === "metric" ? "#ffffff" : "transparent",
                    color: unit === "metric" ? "#242124" : "#5c5658",
                    fontWeight: 600,
                    fontSize: "0.875rem",
                    cursor: "pointer",
                  }}
                >
                  Metric (cm / kg)
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={unit === "imperial"}
                  onClick={() => setUnit("imperial")}
                  style={{
                    padding: "8px 14px",
                    borderRadius: "6px",
                    border: "none",
                    background: unit === "imperial" ? "#ffffff" : "transparent",
                    color: unit === "imperial" ? "#242124" : "#5c5658",
                    fontWeight: 600,
                    fontSize: "0.875rem",
                    cursor: "pointer",
                  }}
                >
                  Imperial (ft / lbs)
                </button>
              </div>

              <form onSubmit={calculateBMI}>
                {unit === "metric" ? (
                  <div className={styles.formGrid}>
                    <div className={styles.field}>
                      <label htmlFor="bmi-cm" className={styles.label}>Height (cm)</label>
                      <input
                        id="bmi-cm"
                        type="number"
                        min="100"
                        max="250"
                        required
                        placeholder="e.g. 168"
                        value={heightCm}
                        onChange={(e) => setHeightCm(e.target.value)}
                        className={styles.input}
                      />
                    </div>
                    <div className={styles.field}>
                      <label htmlFor="bmi-kg" className={styles.label}>Weight (kg)</label>
                      <input
                        id="bmi-kg"
                        type="number"
                        min="30"
                        max="250"
                        step="0.1"
                        required
                        placeholder="e.g. 63"
                        value={weightKg}
                        onChange={(e) => setWeightKg(e.target.value)}
                        className={styles.input}
                      />
                    </div>
                  </div>
                ) : (
                  <div className={styles.formGrid}>
                    <div className={styles.field}>
                      <label htmlFor="bmi-ft" className={styles.label}>Height (ft / in)</label>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                        <input
                          id="bmi-ft"
                          type="number"
                          min="3"
                          max="8"
                          required
                          placeholder="ft"
                          value={heightFt}
                          onChange={(e) => setHeightFt(e.target.value)}
                          className={styles.input}
                        />
                        <input
                          aria-label="Height inches"
                          type="number"
                          min="0"
                          max="11"
                          placeholder="in"
                          value={heightIn}
                          onChange={(e) => setHeightIn(e.target.value)}
                          className={styles.input}
                        />
                      </div>
                    </div>
                    <div className={styles.field}>
                      <label htmlFor="bmi-lbs" className={styles.label}>Weight (lbs)</label>
                      <input
                        id="bmi-lbs"
                        type="number"
                        min="65"
                        max="550"
                        step="0.1"
                        required
                        placeholder="e.g. 140"
                        value={weightLbs}
                        onChange={(e) => setWeightLbs(e.target.value)}
                        className={styles.input}
                      />
                    </div>
                  </div>
                )}

                <button type="submit" className={styles.primaryBtn}>
                  Calculate BMI <ArrowRight size={16} aria-hidden="true" />
                </button>
              </form>
            </section>

            {results && (
              <section className={styles.card} aria-live="polite">
                <div className={styles.resultHeader}>
                  <div>
                    <span className={styles.resultLabel}>Calculated Result</span>
                    <div style={{ display: "flex", alignItems: "baseline", gap: "8px" }}>
                      <span className={styles.resultValuePrimary} style={{ fontSize: "2rem" }}>{results.bmi}</span>
                      <span style={{ color: "#5c5658", fontSize: "0.95rem" }}>kg/m&sup2;</span>
                    </div>
                  </div>
                  <span
                    style={{
                      background: results.badgeBg,
                      color: results.badgeColor,
                      padding: "6px 12px",
                      borderRadius: "6px",
                      fontSize: "0.85rem",
                      fontWeight: 600,
                    }}
                  >
                    {results.category}
                  </span>
                </div>

                {/* 4-band BMI reference bar */}
                <div style={{ position: "relative", paddingTop: "18px", marginBottom: "18px" }}>
                  <div
                    style={{
                      position: "absolute",
                      top: 0,
                      left: results.markerPct,
                      transform: "translateX(-50%)",
                      background: "#242124",
                      color: "#ffffff",
                      fontSize: "0.72rem",
                      fontWeight: 700,
                      padding: "2px 6px",
                      borderRadius: "4px",
                    }}
                  >
                    {results.bmi}
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "23% 23% 18% 36%", height: "8px", borderRadius: "6px", overflow: "hidden", gap: "2px" }}>
                    <div style={{ background: "#d6ccc0" }} />
                    <div style={{ background: "#5e7c6b" }} />
                    <div style={{ background: "#c9a87c" }} />
                    <div style={{ background: "#b85d6f" }} />
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "8px", marginTop: "8px", fontSize: "0.75rem", color: "#5c5658" }}>
                    <div><strong>Underweight</strong><br />&lt; 18.5</div>
                    <div><strong>Healthy</strong><br />18.5 &ndash; 24.9</div>
                    <div><strong>Overweight</strong><br />25.0 &ndash; 29.9</div>
                    <div><strong>Obesity</strong><br />30.0+</div>
                  </div>
                </div>

                <h3 style={{ fontFamily: "var(--font-display)", fontSize: "1.05rem", margin: "0 0 8px" }}>
                  How BMI fits into reproductive health
                </h3>
                <p style={{ margin: 0, color: "#5c5658", fontSize: "0.95rem", lineHeight: 1.65 }}>
                  {results.fertilityImpact}
                </p>
              </section>
            )}

            <section className={styles.card}>
              <div style={{ display: "flex", alignItems: "flex-start", gap: "12px" }}>
                <Info size={18} color="#5c5658" style={{ flexShrink: 0, marginTop: "3px" }} aria-hidden="true" />
                <div>
                  <h2 className={styles.resultTitle} style={{ fontSize: "1.05rem", marginBottom: "6px" }}>
                    BMI Limitations &amp; Non-Diagnostic Context
                  </h2>
                  <p className={styles.subtitle} style={{ marginBottom: 0 }}>
                    BMI is a population-level screening metric calculated solely from height and weight. It does not measure body composition, muscle mass, fat distribution, or metabolic health, and it is not a medical diagnosis. Always interpret this number with a qualified healthcare provider who can evaluate your full clinical picture.
                  </p>
                </div>
              </div>
            </section>

            <article className={editorial.article}>
              <section className={editorial.section}>
                <div className={editorial.sectionHeader}>
                  <Scale size={20} className={editorial.sectionIcon} aria-hidden="true" />
                  <h2 className={editorial.h2}>How this BMI calculator works</h2>
                </div>
                <p className={editorial.bodyP}>
                  In metric mode, the calculator divides your weight in kilograms by your height in metres squared (kg/m&sup2;). In imperial mode, it converts feet and inches into total inches and calculates (weight in pounds &divide; height in inches&sup2;) &times; 703.
                </p>
                <p className={editorial.bodyP}>
                  Everything runs locally in your browser without storing your height or weight, and places your result on the standard four-band World Health Organization (WHO) adult reference bar alongside a non-diagnostic reproductive-health note.
                </p>
              </section>

              <section className={editorial.section}>
                <div className={editorial.sectionHeader}>
                  <Activity size={20} className={editorial.sectionIcon} aria-hidden="true" />
                  <h2 className={editorial.h2}>What BMI can and cannot tell you</h2>
                </div>
                <p className={editorial.bodyP}>
                  WHO defines BMI as an inexpensive, standardised screening index for adult populations—not a direct measure of body fat or individual health. Key limitations include:
                </p>
                <ul className={editorial.cleanList}>
                  <li>
                    <strong>Body composition:</strong> BMI cannot tell muscle and bone mass apart from adipose tissue.
                  </li>
                  <li>
                    <strong>Fat distribution:</strong> It does not capture central (visceral) fat around the abdomen, which carries different metabolic implications than subcutaneous fat.
                  </li>
                  <li>
                    <strong>Population differences:</strong> WHO notes that fixed cut-offs may not reflect identical health risks across all ethnic groups and body proportions, which is why clinicians often review waist circumference, blood glucose, and lipids alongside BMI.
                  </li>
                </ul>
              </section>

              <section className={editorial.section}>
                <div className={editorial.sectionHeader}>
                  <HeartPulse size={20} className={editorial.sectionIcon} aria-hidden="true" />
                  <h2 className={editorial.h2}>BMI, ovulation, and fertility planning</h2>
                </div>
                <p className={editorial.bodyP}>
                  Body weight interacts with reproductive hormones in both directions. Very low BMI or energy deficit can suppress the hormonal signals that trigger ovulation, leading to irregular or absent periods. At the other end of the spectrum, higher BMI is often linked with insulin resistance and altered oestrogen metabolism, which can contribute to ovulatory irregularity—particularly alongside PCOS.
                </p>
                <p className={editorial.bodyP}>
                  Guidance from the American College of Obstetricians and Gynecologists (ACOG) notes that for individuals with obesity and ovulatory dysfunction, modest, sustainable lifestyle adjustments aiming for roughly a 5% to 10% reduction in baseline body weight can often help restore more regular ovulation. At the same time, BMI alone never predicts or rules out pregnancy—age, ovarian reserve, tubal patency, and sperm health all matter.
                </p>
              </section>

              <section className={editorial.section}>
                <div className={editorial.sectionHeader}>
                  <Stethoscope size={20} className={editorial.sectionIcon} aria-hidden="true" />
                  <h2 className={editorial.h2}>When to speak with a healthcare professional</h2>
                </div>
                <p className={editorial.bodyP}>
                  Consider discussing your BMI alongside a doctor or gynaecologist if your menstrual cycles are persistently irregular or absent, if you are planning pregnancy with a BMI below 18.5 or at or above 30 kg/m&sup2;, or if you have conditions such as PCOS, thyroid shifts, or prediabetes.
                </p>
                <figure className={editorial.inlinePhoto}>
                  <Image
                    src="/doctors.jpg"
                    alt="Clinicians discussing metabolic and reproductive health markers in a consultation room"
                    width={760}
                    height={420}
                    className={editorial.inlinePhotoImg}
                  />
                  <figcaption className={editorial.inlinePhotoCaption}>
                    A clinician interprets BMI alongside cycle history, blood pressure, and metabolic screening rather than in isolation.
                  </figcaption>
                </figure>
              </section>

              <section className={editorial.section}>
                <div className={editorial.sectionHeader}>
                  <HelpCircle size={20} className={editorial.sectionIcon} aria-hidden="true" />
                  <h2 className={editorial.h2}>Frequently asked questions</h2>
                </div>
                <div className={editorial.faqList}>
                  {FAQS.map((item) => (
                    <details key={item.q} className={editorial.faqItem}>
                      <summary className={editorial.faqSummary}>{item.q}</summary>
                      <p className={editorial.faqAnswer}>{item.a}</p>
                    </details>
                  ))}
                </div>
              </section>

              <section className={editorial.section}>
                <h2 className={editorial.h2}>Related SORA tools &amp; guides</h2>
                <div className={editorial.linksGrid}>
                  <Link href="/fertility-assessment" className={editorial.relatedLink}>
                    Fertility Assessment
                  </Link>
                  <Link href="/pcos-assessment" className={editorial.relatedLink}>
                    PCOS Risk Assessment
                  </Link>
                  <Link href="/tools/ovulation-calculator" className={editorial.relatedLink}>
                    Ovulation Calculator
                  </Link>
                  <Link href="/tools/period-calculator" className={editorial.relatedLink}>
                    Period Calculator
                  </Link>
                  <Link href="/blog" className={editorial.relatedLink}>
                    SORA Fertility Guides &amp; Blog
                  </Link>
                </div>
              </section>

              <aside className={editorial.refBox} aria-label="Medical references">
                <strong>Medical references</strong>
                <ul className={editorial.refList}>
                  <li>
                    World Health Organization (WHO).{" "}
                    <a
                      href="https://www.who.int/europe/news-room/fact-sheets/item/a-healthy-lifestyle---who-recommendations"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Body mass index (BMI) classification and adult screening guidance
                    </a>
                    .
                  </li>
                  <li>
                    American College of Obstetricians and Gynecologists (ACOG).{" "}
                    <a
                      href="https://www.acog.org/clinical/clinical-guidance/practice-bulletin/articles/2021/06/obesity-in-pregnancy"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Practice Bulletin No. 230: Obesity in Pregnancy
                    </a>{" "}
                    (June 2021).
                  </li>
                </ul>
                <p className={editorial.bodyP} style={{ marginTop: "10px", fontSize: "0.84rem" }}>
                  Educational information only; SORA is not affiliated with or endorsed by WHO or ACOG. Always consult a qualified healthcare professional for personal medical advice.
                </p>
              </aside>
            </article>
          </div>

          <aside className={styles.sidebar}>
            <div className={styles.sideCard}>
              <h3 className={styles.sideTitle}>Related Assessments</h3>
              <div className={styles.sideLinks}>
                <Link href="/fertility-assessment" className={styles.sideLink}>
                  <div>
                    <span className={styles.sideLinkTitle}>Fertility Assessment</span>
                    <span className={styles.sideLinkDesc}>Explore cycle patterns &amp; clinical questions.</span>
                  </div>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
                <Link href="/pcos-assessment" className={styles.sideLink}>
                  <div>
                    <span className={styles.sideLinkTitle}>PCOS Assessment</span>
                    <span className={styles.sideLinkDesc}>Review common symptom indicators.</span>
                  </div>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
            </div>

            <AdsterraAd size="300x250" className="ad-desktop-only" />
            <AdsterraAd size="300x250" className="ad-mobile-only" />
          </aside>
        </div>
      </main>

      <Footer />
    </div>
  );
}
