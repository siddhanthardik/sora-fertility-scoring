"use client";

import { useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  CalendarDays,
  ClipboardList,
  HeartPulse,
  Lock,
  MessageCircleHeart,
  Microscope,
  ShieldCheck,
} from "lucide-react";
import QuizWizard from "../components/QuizWizard";
import { trackEvent } from "../../lib/analytics";
import { ChunkErrorBoundary } from "../components/ChunkErrorBoundary";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import styles from "./page.module.css";

const FAQS = [
  {
    q: "How can I check my fertility?",
    a: "Checking fertility usually starts by reviewing your age, menstrual cycle patterns, medical history, and how long you have been trying to conceive. A structured online fertility assessment can help organise those details, while blood tests, an ultrasound, and a semen analysis provide clinical measurements.",
  },
  {
    q: "Can I assess my fertility at home?",
    a: "You can review personal health factors, track your cycle dates, and use ovulation predictor kits at home. However, home tools cannot examine egg reserve markers, tubal openness, uterine structure, or sperm parameters, which require clinic-based testing.",
  },
  {
    q: "What does a female fertility assessment include?",
    a: "In a clinical setting, a female fertility evaluation generally includes a detailed menstrual and reproductive history, pelvic examination or ultrasound when indicated, ovulation confirmation, and targeted hormone tests such as thyroid function or AMH based on your situation.",
  },
  {
    q: "Can regular periods mean that fertility is normal?",
    a: "Regular cycles are a helpful sign that ovulation is likely occurring, but they do not guarantee that everything else is unaffected. Factors such as fallopian tube health, endometriosis, uterine fibroids, or a partner's sperm parameters can still influence conception even with predictable cycles.",
  },
  {
    q: "Can I have fertility concerns even if I feel healthy?",
    a: "Yes. Many reproductive factors—including blocked fallopian tubes, mild endometriosis, low sperm count, or age-related changes in egg quality—often cause no day-to-day symptoms.",
  },
  {
    q: "Does an AMH test tell me whether I can get pregnant?",
    a: "No. Anti-Müllerian Hormone (AMH) estimates remaining ovarian reserve and how ovaries may respond to stimulation, but it does not measure egg quality or predict whether you can conceive naturally.",
  },
  {
    q: "Does age affect fertility?",
    a: "Yes, both egg quantity and egg quality gradually change over time, with a clearer shift in the mid-to-late thirties. That said, age is one piece of a wider picture, and many women in their thirties conceive naturally or with appropriate medical support.",
  },
  {
    q: "Should my partner also be evaluated?",
    a: "If you are trying to conceive with a male partner, yes. Male-factor differences contribute to roughly a third to half of fertility challenges, and a semen analysis is straightforward and non-invasive.",
  },
  {
    q: "When should I see a fertility specialist?",
    a: "General clinical guidance suggests consulting a specialist after 12 months of regular unprotected intercourse if you are under 35, or after 6 months if you are 35 or older. Earlier discussion makes sense if you have irregular or absent periods, known endometriosis, past pelvic surgery, recurrent pregnancy loss, or are over 40.",
  },
  {
    q: "Can this online assessment diagnose infertility?",
    a: "No. This questionnaire is an educational awareness tool designed to highlight factors worth discussing with a doctor. Only a qualified clinician using medical history and diagnostic investigations can make a diagnosis.",
  },
];

export default function FertilityAssessmentClient() {
  useEffect(() => {
    trackEvent({ event: "tool_viewed", tool: "fertility_assessment" });
    trackEvent({ event: "tool_started", tool: "fertility_assessment" });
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
          <span style={{ color: "#242124", fontWeight: 500 }}>Fertility Assessment</span>
        </nav>

        {/* Section A — Introduction */}
        <section className={styles.heroGrid} aria-labelledby="fa-heading">
          <div>
            <span className={styles.eyebrow}>Free Online Fertility Assessment</span>
            <h1 id="fa-heading" className={styles.h1}>
              A clearer picture of your fertility starts with understanding your health.
            </h1>
            <p className={styles.leadText}>
              People look into their reproductive health for many reasons. You might be planning a pregnancy months from now, actively trying to conceive, noticing irregular menstrual cycles, or living with a condition such as PCOS or endometriosis. Or you may simply want a structured overview before speaking with a clinician.
            </p>
            <p className={styles.leadText}>
              Exploring your fertility does not mean something is wrong. This brief, private questionnaire helps you organise the health and cycle details that matter most, so your next conversation with a doctor feels calmer and better prepared.
            </p>
          </div>
          <div className={styles.heroImageWrap}>
            <Image
              src="/hero-fertility.jpg"
              alt="Woman sitting calmly in natural morning light while reflecting on her reproductive health"
              width={540}
              height={380}
              className={styles.heroImage}
              priority
            />
          </div>
        </section>

        {/* Prominent Assessment Tool */}
        <section className={styles.toolSection} aria-label="Interactive fertility assessment">
          <ChunkErrorBoundary>
            <QuizWizard publicMode={true} inline={true} />
          </ChunkErrorBoundary>
          <div className={styles.privacyNote}>
            <Lock size={14} aria-hidden="true" />
            <span>
              Private &amp; Anonymous • No account required • Informational awareness, not a medical diagnosis
            </span>
          </div>
        </section>

        <article className={styles.article}>
          {/* Section B — What the SORA Fertility Assessment does */}
          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <ShieldCheck size={22} className={styles.sectionIcon} aria-hidden="true" />
              <h2 className={styles.h2}>What the SORA Fertility Assessment does</h2>
            </div>
            <p className={styles.bodyP}>
              The questionnaire takes about four to five minutes to complete and does not require creating an account or signing in. It walks through 27 core questions—plus one optional lab question if you have an AMH result to hand—across ten everyday health areas:
            </p>
            <ul className={styles.cleanList}>
              <li><strong>Personal context:</strong> your current goal (actively trying, planning ahead, or checking awareness), age, height, and weight.</li>
              <li><strong>Trying &amp; partner context:</strong> previous live births, how long you have been trying (if applicable), fertile-window timing, and any known partner sperm factor.</li>
              <li><strong>Menstrual cycles &amp; hormonal background:</strong> cycle regularity, typical cycle length, PCOS history, thyroid conditions, diabetes, and family history of early menopause.</li>
              <li><strong>Reproductive, pelvic &amp; medical history:</strong> prior pregnancy losses, ectopic pregnancy, endometriosis, pelvic pain, uterine or pelvic surgery, past infections including tuberculosis, and prior cancer treatment.</li>
              <li><strong>Lifestyle &amp; optional labs:</strong> smoking, caffeine, alcohol, recreational drug use, stress levels, and an optional AMH lab entry.</li>
            </ul>
            <p className={styles.bodyP} style={{ marginTop: "14px" }}>
              Once you finish, SORA generates a structured awareness summary highlighting which factors may be worth discussing with a healthcare professional, along with an optional downloadable PDF summary you can bring to an appointment. Treat the summary as an organised starting point for discussion rather than a score of your ability to conceive.
            </p>
          </section>

          {/* Section C — What can influence fertility? */}
          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <HeartPulse size={22} className={styles.sectionIcon} aria-hidden="true" />
              <h2 className={styles.h2}>What can influence fertility?</h2>
            </div>
            <p className={styles.bodyP}>
              Fertility reflects several systems working together rather than a single symptom or number. Having one risk factor does not automatically mean infertility, just as feeling completely well does not rule out an underlying issue.
            </p>

            <h3 className={styles.h3}>Age and reproductive health</h3>
            <p className={styles.bodyP}>
              Women are born with all the eggs they will ever have, and both egg number and chromosomal quality change gradually over time, particularly from the mid-thirties onward. Understanding how age fits into your timeline helps you decide when to seek guidance or explore options—without treating any specific birthday as an abrupt cut-off.
            </p>

            <h3 className={styles.h3}>Menstrual cycle patterns and ovulation</h3>
            <p className={styles.bodyP}>
              For conception to occur, an ovary must release an egg (ovulation). Cycles that consistently fall between 21 and 35 days often suggest regular ovulation, though a predictable period alone does not confirm tubal or partner factors. Conversely, very long, short, or absent cycles can signal that ovulation is infrequent or irregular.
            </p>

            <h3 className={styles.h3}>PCOS and hormonal conditions</h3>
            <p className={styles.bodyP}>
              Polycystic ovary syndrome (PCOS) is a common hormonal condition that can delay or prevent ovulation. Irregular periods are one possible clue, though they do not automatically mean PCOS—thyroid imbalances, high prolactin, significant weight shifts, and stress can also alter cycle rhythm.
            </p>

            <h3 className={styles.h3}>Endometriosis and pelvic conditions</h3>
            <p className={styles.bodyP}>
              Endometriosis occurs when tissue similar to the uterine lining grows outside the uterus, sometimes causing inflammation, painful periods, or scarring around the ovaries and fallopian tubes. Previous pelvic infections, pelvic tuberculosis, fibroids, or pelvic surgeries can also affect how the tubes and uterus function.
            </p>

            <h3 className={styles.h3}>Previous reproductive history and thyroid health</h3>
            <p className={styles.bodyP}>
              A prior pregnancy does not guarantee there are no new hurdles, while past pregnancy losses or an ectopic pregnancy provide important context for tailored care. Untreated thyroid disorders or poorly controlled diabetes can likewise interfere with ovulation and early pregnancy support, and both are often manageable once identified.
            </p>

            <h3 className={styles.h3}>Male-factor fertility</h3>
            <p className={styles.bodyP}>
              When trying with a male partner, fertility is shared equally. Differences in sperm count, movement (motility), or shape (morphology) contribute to a substantial share of conception delays, which is why evaluating both partners together saves time and unnecessary guesswork.
            </p>
          </section>

          {/* Section D — What a fertility assessment can and cannot tell you */}
          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <CalendarDays size={22} className={styles.sectionIcon} aria-hidden="true" />
              <h2 className={styles.h2}>What a fertility assessment can and cannot tell you</h2>
            </div>
            <p className={styles.bodyP}>
              An online female fertility assessment is a structured self-review—not a medical examination. Understanding where a questionnaire ends and clinical testing begins helps set realistic expectations.
            </p>

            <div className={styles.tableWrap}>
              <table className={styles.compareTable}>
                <thead>
                  <tr>
                    <th>Method</th>
                    <th>What it can show</th>
                    <th>What it cannot confirm on its own</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>Online Self-Assessment</strong></td>
                    <td>Patterns in age, cycle history, medical background, and timing worth raising with a doctor.</td>
                    <td>Egg quality, tubal openness, embryo implantation, IVF outcomes, or a diagnosis of infertility.</td>
                  </tr>
                  <tr>
                    <td><strong>Blood Hormone Tests (e.g. AMH, TSH)</strong></td>
                    <td>Ovarian reserve estimates and thyroid or hormonal balance at the time of testing.</td>
                    <td>Whether an egg will fertilise or implant, or your exact chance of natural pregnancy.</td>
                  </tr>
                  <tr>
                    <td><strong>Pelvic Ultrasound</strong></td>
                    <td>Uterine shape, fibroids, ovarian appearance, and antral follicle count (AFC).</td>
                    <td>Whether the fallopian tubes are open (requires specialised tubal imaging).</td>
                  </tr>
                  <tr>
                    <td><strong>Semen Analysis</strong></td>
                    <td>Sperm concentration, motility, and morphology for a male partner.</td>
                    <td>Female ovulation, uterine environment, or guaranteed fertilisation.</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <p className={styles.bodyP}>
              In short, no online fertility test for women can tell you whether you can become pregnant, whether your fallopian tubes are open, or whether a specific treatment such as IVF will succeed. Only a specialist interpreting clinical tests alongside your personal history can give you an individualised medical assessment.
            </p>
          </section>

          {/* Section E — What might happen during a clinical fertility evaluation? */}
          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <Microscope size={22} className={styles.sectionIcon} aria-hidden="true" />
              <h2 className={styles.h2}>What might happen during a clinical fertility evaluation?</h2>
            </div>
            <div className={styles.inlinePhoto}>
              <Image
                src="/doctors.jpg"
                alt="Reproductive health specialist reviewing fertility evaluation notes during a patient consultation"
                width={720}
                height={360}
                className={styles.inlinePhotoImg}
              />
              <div className={styles.inlinePhotoCaption}>
                A clinician tailors investigations to your history rather than ordering every test automatically.
              </div>
            </div>
            <p className={styles.bodyP}>
              If you decide to book a fertility evaluation, your doctor will start by listening to your menstrual, medical, and trying-to-conceive history. Not everyone needs every test. Depending on your circumstances, a specialist may consider:
            </p>
            <ul className={styles.cleanList}>
              <li><strong>Ovulation confirmation:</strong> reviewing cycle tracking, mid-luteal progesterone blood work, or ultrasound follicle tracking.</li>
              <li><strong>Pelvic ultrasound:</strong> checking the uterus, endometrial lining, and ovaries.</li>
              <li><strong>Ovarian reserve &amp; hormone panels:</strong> tests such as AMH, cycle-day FSH/estradiol, or thyroid-stimulating hormone (TSH) when clinically indicated. Because lab methods and personal context vary, your doctor interprets numbers against your age and ultrasound findings rather than a single rigid cut-off.</li>
              <li><strong>Tubal assessment:</strong> procedures such as a hysterosalpingogram (HSG) or sonosalpingography where tubal factors are suspected.</li>
              <li><strong>Partner semen analysis:</strong> a standard, non-invasive test for a male partner before planning treatment.</li>
            </ul>
          </section>

          {/* Section F — When should someone seek professional advice? */}
          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <MessageCircleHeart size={22} className={styles.sectionIcon} aria-hidden="true" />
              <h2 className={styles.h2}>When should someone seek professional advice?</h2>
            </div>
            <p className={styles.bodyP}>
              Major reproductive-health guidelines offer general timelines to help you decide when a fertility check is worthwhile—though they are flexible guides, not rigid rules:
            </p>
            <ul className={styles.cleanList}>
              <li><strong>Under age 35:</strong> consulting a specialist is generally suggested after 12 months of regular, unprotected intercourse without pregnancy.</li>
              <li><strong>Age 35 or older:</strong> an evaluation is typically recommended after 6 months of trying.</li>
              <li><strong>Over age 40:</strong> speaking with a specialist sooner—or right when you begin planning—can help you understand your options without losing time.</li>
              <li><strong>Earlier at any age:</strong> irregular or absent periods, known endometriosis, past pelvic surgery or pelvic tuberculosis, two or more pregnancy losses, or a known partner sperm concern are all valid reasons to seek advice right away.</li>
            </ul>
          </section>

          {/* Section G — Preparing for a fertility consultation */}
          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <ClipboardList size={22} className={styles.sectionIcon} aria-hidden="true" />
              <h2 className={styles.h2}>Preparing for a fertility consultation</h2>
            </div>
            <p className={styles.bodyP}>
              Walking into an appointment with a few notes already written down helps you get clearer answers in less time. Before your visit, consider gathering:
            </p>
            <ul className={styles.cleanList}>
              <li>The start date of your last menstrual period, your typical cycle length, and whether cycles vary.</li>
              <li>How long you have been trying to conceive, if applicable.</li>
              <li>Any previous pregnancies and their outcomes.</li>
              <li>Relevant medical diagnoses, pelvic or abdominal surgeries, and family reproductive history.</li>
              <li>A list of current medications, thyroid or metabolic treatments, and supplements.</li>
              <li>Copies of recent blood tests, AMH or hormone panels, ultrasound reports, or prior semen analyses.</li>
              <li>Two or three specific questions you want answered before you leave.</li>
            </ul>
          </section>

          {/* Section H — Frequently asked questions */}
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
          <section className={styles.section} aria-label="Related SORA tools and guides">
            <h2 className={styles.h2}>Related SORA tools and articles</h2>
            <p className={styles.bodyP} style={{ marginTop: "8px" }}>
              Explore our other free reproductive-health tools and evidence-aligned guides:
            </p>
            <div className={styles.linksGrid}>
              <Link href="/tools/period-calculator" className={styles.relatedLink}>
                Period Calculator
              </Link>
              <Link href="/tools/ovulation-calculator" className={styles.relatedLink}>
                Ovulation Calculator
              </Link>
              <Link href="/pcos-assessment" className={styles.relatedLink}>
                PCOS Risk Assessment
              </Link>
              <Link href="/tools/egg-freezing-planner" className={styles.relatedLink}>
                Egg Freezing Planner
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
              <Link href="/blog/can-you-get-pregnant-only-on-ovulation-day" className={styles.relatedLink}>
                Can You Get Pregnant Only on Ovulation Day?
              </Link>
            </div>
          </section>

          {/* References & Medical Disclaimer */}
          <aside className={styles.editorialBox} aria-label="Medical references and disclaimer">
            <div>
              <strong>References:</strong>
              <ul className={styles.refList}>
                <li>
                  Indian Council of Medical Research (ICMR) —{" "}
                  <a href="https://www.icmr.gov.in/" target="_blank" rel="noopener noreferrer">
                    Standard Treatment Workflow: Female Infertility
                  </a>
                </li>
                <li>
                  American Society for Reproductive Medicine (ASRM) —{" "}
                  <a href="https://www.asrm.org/" target="_blank" rel="noopener noreferrer">
                    Fertility Evaluation of Infertile Women
                  </a>
                </li>
                <li>
                  World Health Organization (WHO) —{" "}
                  <a href="https://www.who.int/news-room/fact-sheets/detail/infertility" target="_blank" rel="noopener noreferrer">
                    Infertility Fact Sheet
                  </a>
                </li>
              </ul>
            </div>
            <p style={{ margin: "12px 0 0", fontSize: "0.82rem", color: "#5c5658" }}>
              <strong>Medical disclaimer:</strong> This page and the SORA Fertility Assessment are provided for general educational awareness and appointment preparation only. They do not constitute medical advice, diagnosis, or treatment, and SORA is not endorsed by ICMR, ASRM, or WHO. Always consult a qualified reproductive-health clinician regarding personal medical decisions.
            </p>
          </aside>
        </article>
      </main>

      <Footer />
    </div>
  );
}
