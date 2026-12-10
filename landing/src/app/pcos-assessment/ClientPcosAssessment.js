"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  ClipboardList,
  Lock,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import PcosWizard from "./PcosWizard";
import { trackEvent } from "../../lib/analytics";
import { ChunkErrorBoundary } from "../components/ChunkErrorBoundary";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import styles from "./page.module.css";

const FAQS = [
  {
    q: "What are the first signs of PCOS?",
    a: "Early signs often involve menstrual cycles becoming longer than 35 days or skipping months altogether, alongside persistent acne along the jawline, new coarse hair on the chin or upper lip, or gradual scalp hair thinning. Not everyone notices every sign at once.",
  },
  {
    q: "How do I know if I have PCOS?",
    a: "You cannot confirm PCOS from a symptom list alone. A clinician reviews your menstrual history, checks for clinical or blood-test signs of elevated androgens, and—when needed—orders an ultrasound or AMH test after ruling out conditions like thyroid imbalance.",
  },
  {
    q: "Can I test myself for PCOS at home?",
    a: "You can complete a structured self-assessment and track your cycle dates at home to organise what you are noticing. Blood hormone levels and pelvic ultrasound imaging require a clinic or laboratory.",
  },
  {
    q: "Is PCOS the same as PCOD?",
    a: "In India, PCOD and PCOS are often used interchangeably in everyday conversation. Clinically, both refer to the spectrum of polycystic ovary syndrome, though doctors use international PCOS diagnostic criteria when evaluating hormonal and metabolic features.",
  },
  {
    q: "Can I have PCOS with regular periods?",
    a: "Yes. Under adult diagnostic criteria, someone who has both elevated androgen signs (or blood levels) and polycystic ovarian morphology on ultrasound can still meet the criteria even if their periods arrive regularly.",
  },
  {
    q: "Can thin women have PCOS?",
    a: "Yes. Body weight does not determine whether someone has PCOS. Women with a lower or average BMI can still experience ovulatory irregularity, elevated androgens, and insulin resistance.",
  },
  {
    q: "Does PCOS cause infertility?",
    a: "PCOS can make ovulation less frequent or harder to predict, which can lengthen the time it takes to conceive. However, it does not mean pregnancy is impossible—many women with PCOS conceive naturally or with ovulation support.",
  },
  {
    q: "Can PCOS be diagnosed through ultrasound alone?",
    a: "No. Seeing multiple small follicles on an ultrasound by itself is not enough for a PCOS diagnosis, and is especially common in younger women. Other diagnostic features must be present and alternative causes excluded.",
  },
  {
    q: "What doctor should I consult for PCOS?",
    a: "A gynaecologist is a practical first stop for cycle irregularity or fertility questions, while an endocrinologist can be helpful when insulin resistance, thyroid concerns, or androgen symptoms are prominent.",
  },
];

export default function ClientPcosAssessment() {
  const startTrackedRef = useRef(false);

  useEffect(() => {
    trackEvent({ event: "pcos_assessment_page_view", tool: "pcos_assessment" });
  }, []);

  const handleStartClick = () => {
    if (!startTrackedRef.current) {
      startTrackedRef.current = true;
      trackEvent({ event: "pcos_assessment_start", tool: "pcos_assessment" });
    }
    const workspace = document.getElementById("pcos-assessment-workspace");
    if (workspace) {
      workspace.scrollIntoView({ behavior: "smooth", block: "start" });
      const focusTarget = workspace.querySelector("input, button, select");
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
          <span style={{ color: "#242124", fontWeight: 500 }}>PCOS Assessment</span>
        </nav>

        {/* Phase 2 — Compact Assessment-First Introduction */}
        <section className={styles.introBanner} aria-labelledby="pcos-heading">
          <div className={styles.eyebrowRow}>
            <span className={styles.eyebrow}>PCOS SYMPTOMS &amp; RISK ASSESSMENT</span>
            <span className={styles.stepBadge}>14-Step Guided Screening</span>
          </div>
          <h1 id="pcos-heading" className={styles.h1}>
            Could your symptoms be related to PCOS?
          </h1>
          <p className={styles.leadText}>
            Answer a series of questions about your periods, symptoms and health history to understand whether your experiences may warrant a conversation with a healthcare professional.
          </p>
          <div className={styles.ctaRow}>
            <button type="button" onClick={handleStartClick} className={styles.primaryCta}>
              Start My PCOS Assessment <ArrowRight size={17} aria-hidden="true" />
            </button>
            <span className={styles.supportingText}>
              Free assessment · Private · No account required to begin.
            </span>
          </div>
        </section>

        {/* Interactive 14-Step Assessment */}
        <section
          id="pcos-assessment-workspace"
          className={styles.toolSection}
          aria-label="Interactive PCOS risk assessment"
        >
          <ChunkErrorBoundary>
            <PcosWizard inline={true} publicMode={true} />
          </ChunkErrorBoundary>
          <div className={styles.privacyNote}>
            <Lock size={14} aria-hidden="true" />
            <span>
              Private educational screening · No account required · Does not diagnose PCOS
            </span>
          </div>
        </section>

        <article className={styles.article}>
          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <Activity size={21} className={styles.sectionIcon} aria-hidden="true" />
              <h2 className={styles.h2}>What is PCOS?</h2>
            </div>
            <p className={styles.bodyP}>
              Polycystic ovary syndrome (PCOS) is a common hormonal and metabolic condition involving reproductive hormones, insulin signalling, and how the ovaries mature and release eggs.
            </p>
            <p className={styles.bodyP}>
              Despite the name, PCOS does not usually involve true ovarian cysts—ultrasound findings simply show small follicles paused in development, which by itself is not enough for a diagnosis.
            </p>
          </section>

          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <ClipboardList size={21} className={styles.sectionIcon} aria-hidden="true" />
              <h2 className={styles.h2}>Common areas this 14-step check reviews</h2>
            </div>
            <h3 className={styles.h3}>Menstrual cycle rhythm</h3>
            <p className={styles.bodyP}>
              Cycles longer than 35 days, fewer than 9 periods per year, or skipped months can reflect infrequent ovulation.
            </p>
            <h3 className={styles.h3}>Androgen-related skin &amp; hair signs</h3>
            <p className={styles.bodyP}>
              Persistent jawline or cystic acne, coarse facial or body hair, and gradual scalp hair thinning are common clinical clues.
            </p>
            <h3 className={styles.h3}>Metabolic &amp; family context</h3>
            <p className={styles.bodyP}>
              BMI, waist circumference, skin changes such as acanthosis nigricans, and family history of PCOS or Type 2 Diabetes provide important context—even for women with a lower BMI.
            </p>
          </section>

          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <Stethoscope size={21} className={styles.sectionIcon} aria-hidden="true" />
              <h2 className={styles.h2}>Frequently asked questions</h2>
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

          <section className={styles.finalCtaCard} aria-label="Start PCOS Assessment">
            <Sparkles size={22} color="#b85d6f" aria-hidden="true" />
            <h2 className={styles.h2}>Ready to review your symptoms?</h2>
            <p className={styles.leadText} style={{ margin: 0, textAlign: "center" }}>
              Complete the 14-step screening privately to receive your structured PCOS pattern overview.
            </p>
            <button type="button" onClick={handleStartClick} className={styles.primaryCta}>
              Start My PCOS Assessment <ArrowRight size={17} aria-hidden="true" />
            </button>
            <span className={styles.supportingText}>
              Free assessment · Private · No account required to begin.
            </span>
          </section>
        </article>
      </main>

      <Footer />
    </div>
  );
}
