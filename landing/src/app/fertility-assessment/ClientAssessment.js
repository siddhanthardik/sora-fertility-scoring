"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ClipboardCheck,
  FileText,
  HelpCircle,
  Lock,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import QuizWizard from "../components/QuizWizard";
import { trackEvent } from "../../lib/analytics";
import { ChunkErrorBoundary } from "../components/ChunkErrorBoundary";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import styles from "./page.module.css";

const COVERAGE_AREAS = [
  {
    title: "Menstrual Cycle & Ovulation",
    desc: "Cycle regularity, typical cycle length, and patterns that can reflect ovulatory rhythm.",
  },
  {
    title: "Medical & Pelvic History",
    desc: "PCOS, endometriosis, thyroid or metabolic conditions, pelvic surgery, and prior reproductive history.",
  },
  {
    title: "Trying & Partner Context",
    desc: "Current fertility goal, duration trying if applicable, fertile-window timing, and known male-factor context.",
  },
  {
    title: "Lifestyle & Optional Labs",
    desc: "Daily habits plus an optional entry for AMH, FSH, or AFC if you already have recent lab reports.",
  },
];

const HOW_IT_WORKS = [
  {
    step: "1",
    title: "Answer guided questions",
    desc: "Move at your own pace through clear, one-step-at-a-time questions with conditional branches.",
  },
  {
    step: "2",
    title: "Receive a structured overview",
    desc: "See your FertiSTAT-calibrated category, plain-language explanation, and highlighted factors immediately.",
  },
  {
    step: "3",
    title: "Save or discuss with a doctor",
    desc: "Optionally create or sign in to a SORA account afterwards to keep your assessment in My Assessments.",
  },
];

const FAQS = [
  {
    q: "Is the assessment free?",
    a: "Yes. Starting and completing the SORA Fertility Assessment and viewing your structured overview on screen is completely free.",
  },
  {
    q: "How long does it take?",
    a: "The questionnaire includes 27 core questions plus 1 optional lab-marker step, and you can move through it at your own pace with your progress saved locally.",
  },
  {
    q: "Is my information private?",
    a: "Yes. You do not need to create an account to begin, and your answers are never included in analytics events or advertising pixels. If you choose to save your results afterwards, they are stored privately under your authenticated SORA account.",
  },
  {
    q: "Does this assessment diagnose infertility?",
    a: "No. This is an educational awareness tool calibrated against FertiSTAT criteria to help organise factors worth discussing with a qualified clinician. It does not diagnose infertility or predict your ability to conceive.",
  },
  {
    q: "Can women with PCOS take the assessment?",
    a: "Yes. The questionnaire specifically asks about PCOS, cycle regularity, and cycle length so those factors are reflected clearly in your overview.",
  },
  {
    q: "Do I need laboratory reports?",
    a: "No. Laboratory values such as AMH, FSH, and AFC are completely optional—you can skip the lab section if you do not have recent test results.",
  },
  {
    q: "Can I access my results later?",
    a: "Yes. After viewing your results, you can create a free SORA account or sign in to save the assessment to My Assessments inside your private My Journey dashboard.",
  },
];

export default function FertilityAssessmentClient() {
  const startTrackedRef = useRef(false);

  useEffect(() => {
    trackEvent({ event: "fertility_assessment_page_view", tool: "fertility_assessment" });
  }, []);

  const handleStartClick = () => {
    if (!startTrackedRef.current) {
      startTrackedRef.current = true;
      trackEvent({ event: "fertility_assessment_start", tool: "fertility_assessment" });
    }
    const workspace = document.getElementById("assessment-workspace");
    if (workspace) {
      workspace.scrollIntoView({ behavior: "smooth", block: "start" });
      const focusTarget = workspace.querySelector("button, input, select");
      if (focusTarget && typeof focusTarget.focus === "function") {
        focusTarget.focus({ preventScroll: true });
      }
    }
  };

  return (
    <div className={styles.page}>
      <Navbar />

      <main className={styles.main}>
        <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
          <Link href="/">Home</Link>
          <span aria-hidden="true">/</span>
          <Link href="/tools">Fertility Tools</Link>
          <span aria-hidden="true">/</span>
          <span style={{ color: "#242124", fontWeight: 500 }}>Fertility Assessment</span>
        </nav>

        {/* Section 1 — Compact Assessment-First Introduction */}
        <section className={styles.introBanner} aria-labelledby="fa-heading">
          <span className={styles.eyebrow}>FREE ONLINE FERTILITY ASSESSMENT</span>
          <h1 id="fa-heading" className={styles.h1}>
            Understand your fertility health better.
          </h1>
          <p className={styles.leadText}>
            Answer a few questions about your menstrual cycle, reproductive health and lifestyle to receive a structured overview of factors worth discussing with a healthcare professional.
          </p>
          <div className={styles.ctaRow}>
            <button type="button" onClick={handleStartClick} className={styles.primaryCta}>
              Start My Free Assessment <ArrowRight size={17} aria-hidden="true" />
            </button>
            <span className={styles.supportingText}>
              Private assessment · No account required to begin.
            </span>
          </div>
        </section>

        {/* Guided Interactive Assessment */}
        <section
          id="assessment-workspace"
          className={styles.toolSection}
          aria-label="Interactive fertility assessment"
        >
          <ChunkErrorBoundary>
            <QuizWizard publicMode={true} inline={true} />
          </ChunkErrorBoundary>
          <div className={styles.privacyNote}>
            <Lock size={14} aria-hidden="true" />
            <span>
              Private &amp; Anonymous · No account required · Educational awareness, not a medical diagnosis
            </span>
          </div>
        </section>

        <div className={styles.sectionsStack}>
          {/* Section 2 — What the assessment covers */}
          <section className={styles.sectionCard} aria-labelledby="covers-heading">
            <div className={styles.sectionHeader}>
              <ShieldCheck size={21} className={styles.sectionIcon} aria-hidden="true" />
              <h2 id="covers-heading" className={styles.h2}>
                What the assessment covers
              </h2>
            </div>
            <div className={styles.coverGrid}>
              {COVERAGE_AREAS.map((area) => (
                <div key={area.title} className={styles.coverItem}>
                  <h3 className={styles.coverTitle}>{area.title}</h3>
                  <p className={styles.coverDesc}>{area.desc}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Section 3 — How the assessment works */}
          <section className={styles.sectionCard} aria-labelledby="how-heading">
            <div className={styles.sectionHeader}>
              <ClipboardCheck size={21} className={styles.sectionIcon} aria-hidden="true" />
              <h2 id="how-heading" className={styles.h2}>
                How the assessment works
              </h2>
            </div>
            <div className={styles.stepsGrid}>
              {HOW_IT_WORKS.map((item) => (
                <div key={item.step} className={styles.stepBox}>
                  <span className={styles.stepNum}>{item.step}</span>
                  <h3 className={styles.coverTitle}>{item.title}</h3>
                  <p className={styles.coverDesc}>{item.desc}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Section 4 — Genuine sample result preview */}
          <section className={styles.sectionCard} aria-labelledby="sample-heading">
            <div className={styles.sectionHeader}>
              <FileText size={21} className={styles.sectionIcon} aria-hidden="true" />
              <h2 id="sample-heading" className={styles.h2}>
                What your structured overview looks like
              </h2>
            </div>
            <div className={styles.samplePreview}>
              <div>
                <span className={styles.sampleTag}>Sample Preview — Illustrative Example</span>
              </div>
              <div className={styles.sampleBanner}>
                <strong style={{ display: "block", fontSize: "1rem", color: "#3c1628", marginBottom: "4px" }}>
                  Moderate / Proactive Factors Noted (Example)
                </strong>
                <p style={{ margin: 0, fontSize: "0.88rem", color: "#5c5658", lineHeight: 1.55 }}>
                  Plain-language summary explaining which cycle or health factors may be worth discussing with a clinician, alongside practical next steps.
                </p>
              </div>
              <div className={styles.sampleFactor}>
                <span className={styles.dotAmber} aria-hidden="true" />
                <span>
                  <strong>Menstrual Cycle Rhythm:</strong> Highlights irregular or longer cycles as helpful context to bring to an appointment.
                </span>
              </div>
              <div className={styles.sampleFactor}>
                <span className={styles.dotGreen} aria-hidden="true" />
                <span>
                  <strong>Baseline Habits:</strong> Notes lifestyle and medical areas where no concerns were flagged.
                </span>
              </div>
              <div>
                <Link
                  href="/sample-report"
                  style={{ fontSize: "0.88rem", fontWeight: 600, color: "#b85d6f", textDecoration: "underline" }}
                >
                  View full sample report layout
                </Link>
              </div>
            </div>
          </section>

          {/* Section 5 — Frequently asked questions */}
          <section className={styles.sectionCard} aria-labelledby="faq-heading">
            <div className={styles.sectionHeader}>
              <HelpCircle size={21} className={styles.sectionIcon} aria-hidden="true" />
              <h2 id="faq-heading" className={styles.h2}>
                Frequently asked questions
              </h2>
            </div>
            <div className={styles.faqList}>
              {FAQS.map((item) => (
                <details key={item.q} className={styles.faqItem}>
                  <summary className={styles.faqQ}>{item.q}</summary>
                  <p className={styles.faqA}>{item.a}</p>
                </details>
              ))}
            </div>
          </section>

          {/* Section 6 — Final CTA */}
          <section className={styles.finalCtaCard} aria-label="Begin your fertility assessment">
            <Sparkles size={22} color="#b85d6f" aria-hidden="true" />
            <h2 className={styles.h2}>Ready to begin?</h2>
            <p className={styles.leadText} style={{ margin: 0, textAlign: "center" }}>
              Get a calm, structured overview of your fertility factors in one private session.
            </p>
            <button type="button" onClick={handleStartClick} className={styles.primaryCta}>
              Start My Free Assessment <ArrowRight size={17} aria-hidden="true" />
            </button>
            <span className={styles.supportingText}>
              Private assessment · No account required to begin.
            </span>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
