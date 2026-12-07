"use client";

import { useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Activity,
  CalendarDays,
  ClipboardList,
  HeartPulse,
  Lock,
  Microscope,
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
    q: "Can women with PCOS get pregnant naturally?",
    a: "Yes, many women with PCOS conceive without fertility treatment, particularly when ovulation occurs regularly or resumes with tailored health support. When ovulation remains infrequent, medical options are available.",
  },
  {
    q: "Can PCOS be diagnosed through ultrasound alone?",
    a: "No. Seeing multiple small follicles on an ultrasound by itself is not enough for a PCOS diagnosis, and is especially common in younger women. Other diagnostic features must be present and alternative causes excluded.",
  },
  {
    q: "Is AMH enough to diagnose PCOS?",
    a: "No. In the 2023 international guideline, AMH may be used as an alternative to ultrasound in adults when evaluating polycystic ovarian morphology, but it is not a standalone test for PCOS and is not recommended for adolescents.",
  },
  {
    q: "Does PCOS go away?",
    a: "PCOS is a long-term hormonal and metabolic tendency rather than a short-lived infection, so there is no single cure. That said, symptoms often shift over time and can usually be managed effectively with individualised care.",
  },
  {
    q: "What doctor should I consult for PCOS?",
    a: "A gynaecologist is a practical first stop for cycle irregularity or fertility questions, while an endocrinologist can be helpful when insulin resistance, thyroid concerns, or androgen symptoms are prominent.",
  },
];

export default function ClientPcosAssessment() {
  useEffect(() => {
    trackEvent({ event: "tool_viewed", tool: "pcos_assessment" });
    trackEvent({ event: "tool_started", tool: "pcos_assessment" });
  }, []);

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

        {/* Section A — Introduction */}
        <section className={styles.heroGrid} aria-labelledby="pcos-heading">
          <div>
            <span className={styles.eyebrow}>PCOS Symptoms &amp; Risk Assessment</span>
            <h1 id="pcos-heading" className={styles.h1}>
              Could your symptoms be related to PCOS?
            </h1>
            <p className={styles.leadText}>
              People arrive at a PCOS self-assessment from very different starting points—irregular or missed periods, persistent jawline acne, unwanted facial hair, scalp hair thinning, weight shifts, difficulty conceiving, or a recent ultrasound report mentioning polycystic ovaries.
            </p>
            <p className={styles.leadText}>
              Recognising one or more of these signs does not automatically mean you have polycystic ovary syndrome, because thyroid changes, stress, and other hormonal shifts can look similar. This short check helps you organise your symptoms before speaking with a doctor.
            </p>
          </div>
          <div className={styles.heroImageWrap}>
            <Image
              src="/hero-pcos.png"
              alt="Woman in calm natural light reflecting on menstrual and hormonal health"
              width={540}
              height={380}
              className={styles.heroImage}
              priority
            />
          </div>
        </section>

        {/* Prominent Assessment Tool */}
        <section className={styles.toolSection} aria-label="Interactive PCOS risk assessment">
          <ChunkErrorBoundary>
            <PcosWizard inline={true} />
          </ChunkErrorBoundary>
          <div className={styles.privacyNote}>
            <Lock size={14} aria-hidden="true" />
            <span>
              Private educational screening • No account required • Does not diagnose PCOS
            </span>
          </div>
        </section>

        <article className={styles.article}>
          {/* Section B — What is PCOS? */}
          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <Activity size={22} className={styles.sectionIcon} aria-hidden="true" />
              <h2 className={styles.h2}>What is PCOS?</h2>
            </div>
            <p className={styles.bodyP}>
              Polycystic ovary syndrome (PCOS) is a common hormonal and metabolic condition affecting women of reproductive age. It involves an interplay between reproductive hormones, insulin signalling, and how the ovaries mature and release eggs.
            </p>
            <p className={styles.bodyP}>
              Despite the name, PCOS does not usually involve true ovarian cysts. On an ultrasound, ovaries described as &ldquo;polycystic&rdquo; simply show a higher number of small, immature egg-containing follicles paused in development. Having that ultrasound appearance by itself is not the same as having PCOS—many healthy women, especially in their teens and early twenties, have multiple small follicles without any hormonal syndrome.
            </p>
            <p className={styles.bodyP}>
              Androgen hormones (sometimes called male-type hormones, though all women produce them) also play a central role. When androgen activity is slightly higher than usual, it can interfere with regular ovulation and trigger skin or hair changes. Because these pathways interact differently in each person, PCOS looks very different from one woman to the next.
            </p>
          </section>

          {/* Section C — Common PCOS symptoms */}
          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <ClipboardList size={22} className={styles.sectionIcon} aria-hidden="true" />
              <h2 className={styles.h2}>Common PCOS symptoms</h2>
            </div>
            <p className={styles.bodyP}>
              Not everyone with PCOS experiences every symptom, and symptoms alone cannot confirm a diagnosis. Body weight does not determine whether someone has PCOS either—women with a lower BMI can still experience hormonal and ovulatory features.
            </p>

            <h3 className={styles.h3}>Irregular or absent periods &amp; infrequent ovulation</h3>
            <p className={styles.bodyP}>
              Cycles consistently longer than 35 days, fewer than eight periods a year, or months without bleeding often point to infrequent or delayed ovulation.
            </p>

            <h3 className={styles.h3}>Acne, unwanted hair, and scalp hair thinning</h3>
            <p className={styles.bodyP}>
              Higher androgen activity can stimulate oil glands and hair follicles, leading to persistent lower-face or cystic acne, coarse hair growth on the chin, upper lip, chest, or abdomen (hirsutism), or gradual thinning along the scalp parting.
            </p>

            <h3 className={styles.h3}>Metabolic health, insulin resistance, and skin changes</h3>
            <p className={styles.bodyP}>
              Many women with PCOS experience insulin resistance, meaning the body needs more insulin to keep blood sugar steady. Higher insulin levels can in turn encourage the ovaries to produce more androgens. Some people notice weight gain around the midsection or dark, velvety patches of skin on the back of the neck, underarms, or groin—known as acanthosis nigricans—which can be a visual clue of insulin resistance.
            </p>
          </section>

          {/* Section D — PCOS and menstrual cycles */}
          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <CalendarDays size={22} className={styles.sectionIcon} aria-hidden="true" />
              <h2 className={styles.h2}>PCOS and menstrual cycles</h2>
            </div>
            <p className={styles.bodyP}>
              In a typical ovulatory cycle, rising hormones mature one dominant follicle, release an egg, and trigger a period roughly two weeks later if pregnancy does not occur. When hormonal signalling is disrupted in PCOS, follicles may pause before maturing, causing ovulation to happen late or not at all—leading to unpredictable cycles or long gaps between periods.
            </p>
            <p className={styles.bodyP}>
              Irregular periods can also stem from thyroid disorders, elevated prolactin, perimenopause, significant stress, or low energy availability, so it is worth having prolonged gaps (such as going more than three months without a period) checked by a clinician. Recording the start date of each bleed in a simple log or using our{" "}
              <Link href="/tools/period-calculator" style={{ color: "#913443", fontWeight: 600 }}>
                Period Calculator
              </Link>{" "}
              gives your doctor a clear timeline.
            </p>
          </section>

          {/* Section E — PCOS and fertility */}
          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <HeartPulse size={22} className={styles.sectionIcon} aria-hidden="true" />
              <h2 className={styles.h2}>PCOS and fertility</h2>
            </div>
            <p className={styles.bodyP}>
              Irregular ovulation can make the fertile window harder to pinpoint and may lengthen the time it takes to conceive. Even so, PCOS does not mean you cannot become pregnant—many women with PCOS conceive naturally, and when ovulation remains infrequent, clinician-guided treatments to support ovulation are well established.
            </p>
            <p className={styles.bodyP}>
              If you are planning a pregnancy with a partner, a fertility evaluation typically considers both partners together rather than assuming PCOS is the sole factor. To explore broader reproductive factors or estimate fertile windows, you can use SORA&apos;s{" "}
              <Link href="/fertility-assessment" style={{ color: "#913443", fontWeight: 600 }}>
                Fertility Assessment
              </Link>{" "}
              or{" "}
              <Link href="/tools/ovulation-calculator" style={{ color: "#913443", fontWeight: 600 }}>
                Ovulation Calculator
              </Link>
              .
            </p>
          </section>

          {/* Section F — How is PCOS diagnosed? */}
          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <Microscope size={22} className={styles.sectionIcon} aria-hidden="true" />
              <h2 className={styles.h2}>How is PCOS diagnosed?</h2>
            </div>
            <p className={styles.bodyP}>
              Under the 2023 International Evidence-Based Guideline for PCOS, an adult diagnosis generally requires at least two of the following three features—only after other conditions such as thyroid disease or high prolactin have been excluded:
            </p>
            <ul className={styles.cleanList}>
              <li><strong>Clinical or biochemical hyperandrogenism:</strong> physical signs such as excess facial/body hair or elevated androgen levels on a blood test.</li>
              <li><strong>Ovulatory dysfunction:</strong> persistently irregular or infrequent menstrual cycles.</li>
              <li><strong>Polycystic ovarian morphology on ultrasound</strong>—or, in appropriate adult diagnostic pathways, an elevated AMH blood test as an alternative to ultrasound.</li>
            </ul>
            <p className={styles.bodyP} style={{ marginTop: "14px" }}>
              An ultrasound is not always necessary if both irregular cycles and androgen signs are already clearly present, and neither an ultrasound nor an AMH test can diagnose PCOS on its own. Diagnostic rules also differ for adolescents, where irregular cycles and multifollicular ovaries can overlap with normal puberty and AMH is not recommended for diagnosis.
            </p>
          </section>

          {/* Section G — What does the SORA PCOS Risk Assessment tell you? */}
          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <ClipboardList size={22} className={styles.sectionIcon} aria-hidden="true" />
              <h2 className={styles.h2}>What does the SORA PCOS Risk Assessment tell you?</h2>
            </div>
            <p className={styles.bodyP}>
              The SORA questionnaire asks 14 structured questions across eligibility, menstrual history, androgen-related physical symptoms, metabolic indicators (BMI, waist circumference, and acanthosis nigricans), family history of PCOS or Type 2 diabetes, and trying-to-conceive duration.
            </p>
            <p className={styles.bodyP}>
              Your answers produce a 0–100 pattern-match score grouped into four categories—<em>Low Pattern Match</em>, <em>Moderate Pattern Match</em>, <em>High Pattern Match</em>, or <em>Very High Pattern Match</em>—alongside any dominant symptom cluster (such as metabolic, androgen-related, or lean-BMI pattern) and an optional downloadable summary.
            </p>
            <div className={styles.calloutBox}>
              <strong>Important:</strong> This assessment is an educational screening tool. It cannot diagnose PCOS or replace a consultation with a qualified healthcare professional.
            </div>
          </section>

          {/* Section H & I — Next steps & Managing PCOS */}
          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <Stethoscope size={22} className={styles.sectionIcon} aria-hidden="true" />
              <h2 className={styles.h2}>Next steps and clinician-guided management</h2>
            </div>
            <div className={styles.inlinePhoto}>
              <Image
                src="/doctors.jpg"
                alt="Clinician discussing hormonal and metabolic evaluation options with a patient"
                width={720}
                height={360}
                className={styles.inlinePhotoImg}
              />
              <div className={styles.inlinePhotoCaption}>
                Investigations and management plans depend on your symptoms, metabolic health, and whether pregnancy is a current goal.
              </div>
            </div>
            <p className={styles.bodyP}>
              If your assessment highlights several matching patterns, consider booking an appointment with a gynaecologist or endocrinologist. Bringing a record of your menstrual dates and symptoms helps your doctor decide whether hormone panels, metabolic screening (such as glucose or lipid checks), or a pelvic ultrasound are appropriate for you—not everyone needs every test.
            </p>
            <p className={styles.bodyP}>
              Long-term PCOS care is individualised rather than one-size-fits-all. Depending on your priorities, a clinician may discuss balanced nutrition and regular movement without weight stigma, cycle regulation, metabolic health support, targeted treatments for acne or unwanted hair, ovulation support when trying to conceive, and emotional wellbeing. Avoid self-prescribing hormonal medicines or unverified supplements without medical guidance.
            </p>
          </section>

          {/* Section J — When should someone seek medical advice? */}
          <section className={styles.section}>
            <h2 className={styles.h2}>When should someone seek medical advice?</h2>
            <p className={styles.bodyP} style={{ marginTop: "10px" }}>
              Consider scheduling a medical visit if you experience persistently irregular or absent periods, new or rapidly worsening facial or body hair, noticeable scalp hair thinning, persistent cystic acne, difficulty conceiving, or symptoms affecting your mood and daily wellbeing. Sudden severe pelvic pain or heavy, unusual bleeding warrants prompt clinical attention rather than an online questionnaire.
            </p>
          </section>

          {/* Section K — Frequently asked questions */}
          <section className={styles.section}>
            <h2 className={styles.h2}>Frequently asked questions</h2>
            <div className={styles.faqList}>
              {FAQS.map((item) => (
                <details key={item.q} className={styles.faqItem}>
                  <summary className={styles.faqSummary}>{item.q}</summary>
                  <p className={styles.faqAnswer}>{item.a}</p>
                </details>
              ))}
            </div>
          </section>

          {/* Internal Links */}
          <section className={styles.section} aria-label="Related SORA tools and articles">
            <h2 className={styles.h2}>Related SORA tools and articles</h2>
            <div className={styles.linksGrid}>
              <Link href="/fertility-assessment" className={styles.relatedLink}>
                Fertility Assessment
              </Link>
              <Link href="/tools/period-calculator" className={styles.relatedLink}>
                Period Calculator
              </Link>
              <Link href="/tools/ovulation-calculator" className={styles.relatedLink}>
                Ovulation Calculator
              </Link>
              <Link href="/tools/bmi-calculator" className={styles.relatedLink}>
                BMI Fertility Calculator
              </Link>
              <Link href="/blog/what-is-fertility-reproductive-health" className={styles.relatedLink}>
                What Is Fertility? Understanding Reproductive Health
              </Link>
              <Link href="/blog/can-you-get-pregnant-naturally-with-low-amh-what-you-need-to-know" className={styles.relatedLink}>
                Getting Pregnant Naturally with Low AMH
              </Link>
            </div>
          </section>

          {/* Medical References & Disclaimer */}
          <aside className={styles.editorialBox} aria-label="Medical references and disclaimer">
            <div>
              <strong>References:</strong>
              <ul className={styles.refList}>
                <li>
                  Monash Centre for Health Research and Implementation (MCHRI) —{" "}
                  <a href="https://www.monash.edu/medicine/mchri/pcos/guideline" target="_blank" rel="noopener noreferrer">
                    International Evidence-Based Guideline for the Assessment and Management of Polycystic Ovary Syndrome (2023)
                  </a>
                </li>
                <li>
                  World Health Organization (WHO) —{" "}
                  <a href="https://www.who.int/" target="_blank" rel="noopener noreferrer">
                    Polycystic Ovary Syndrome Fact Sheet &amp; Reproductive Health Resources
                  </a>
                </li>
                <li>
                  National Health Service (NHS) —{" "}
                  <a href="https://www.nhs.uk/conditions/polycystic-ovary-syndrome-pcos/" target="_blank" rel="noopener noreferrer">
                    Polycystic Ovary Syndrome (PCOS)
                  </a>
                </li>
                <li>
                  American Society for Reproductive Medicine (ASRM) —{" "}
                  <a href="https://www.asrm.org/" target="_blank" rel="noopener noreferrer">
                    Polycystic Ovary Syndrome Clinical Guidance
                  </a>
                </li>
              </ul>
            </div>
            <p style={{ margin: "12px 0 0", fontSize: "0.82rem", color: "#5c5658" }}>
              <strong>Medical disclaimer:</strong> This page and the SORA PCOS Risk Assessment are provided for educational awareness only and do not constitute medical diagnosis or treatment. SORA is not endorsed by Monash University, WHO, NHS, or ASRM. Always consult a qualified clinician for personal medical advice.
            </p>
          </aside>
        </article>
      </main>

      <Footer />
    </div>
  );
}
