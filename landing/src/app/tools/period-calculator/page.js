"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BookmarkPlus,
  CalendarCheck,
  CalendarDays,
  CalendarHeart,
  ChevronRight,
  HeartPulse,
  NotebookPen,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import AdsterraAd from "../../components/AdsterraAd";
import { trackEvent } from "../../../lib/analytics";
import styles from "../toolEditorial.module.css";
import ed from "./editorial.module.css";

const FAQS = [
  {
    q: "How do I calculate my next period date?",
    a: "Start from the first day of full bleeding of your last period and add your typical cycle length in days. For example, if your last period started on 1 March and your cycles usually last 29 days, your next period is likely to start around 30 March.",
  },
  {
    q: "How many days is a normal menstrual cycle?",
    a: "In adults, a typical menstrual cycle falls roughly between 21 and 35 days. A cycle a few days shorter or longer than 28 days can still be normal for you.",
  },
  {
    q: "Is a 28-day cycle compulsory?",
    a: "No. Twenty-eight days is simply a textbook population average. Many healthy women consistently have 25-day or 32-day cycles, or notice slight month-to-month shifts.",
  },
  {
    q: "How is menstrual cycle length calculated?",
    a: "Count Day 1 as the first day of your period and count every day up to—but not including—the first day of your next period.",
  },
  {
    q: "Why is my period early this month?",
    a: "An earlier period often happens when ovulation occurred a few days earlier than usual. Temporary stress, travel, illness, sleep disruption, or natural cycle variation can all shift ovulation timing.",
  },
  {
    q: "Why is my period late?",
    a: "Late periods are commonly caused by delayed ovulation—often linked to stress, illness, weight changes, or hormonal shifts—as well as pregnancy, PCOS, thyroid changes, breastfeeding, or perimenopause.",
  },
  {
    q: "Can stress delay my period?",
    a: "Yes. Significant physical or emotional stress can temporarily alter the brain-to-ovary hormone signals that trigger ovulation, pushing your period back by several days or more.",
  },
  {
    q: "Can a period calculator predict ovulation?",
    a: "It can only offer a rough calendar estimate by counting 14 days back from your projected next period. Because luteal-phase length and ovulation timing vary, a calculator cannot confirm when or whether you actually ovulated.",
  },
  {
    q: "Can a period calculator tell me whether I am pregnant?",
    a: "No. If your period is late and pregnancy is possible, take a home pregnancy test or consult a healthcare provider rather than relying on a date estimate.",
  },
  {
    q: "How many days should a period last?",
    a: "Menstrual bleeding typically lasts between 2 and 7 days, with heavier flow often in the first two days and lighter flow towards the end.",
  },
  {
    q: "Should I track my period every month?",
    a: "Yes, noting at least your start dates across three or more cycles helps you see your own baseline pattern and makes it much easier to spot real changes if you ever consult a doctor.",
  },
  {
    q: "When should I consult a gynaecologist about irregular periods?",
    a: "Consider seeing a clinician if your cycles suddenly become irregular, if you miss three periods in a row (and are not pregnant), or if bleeding becomes unusually heavy, prolonged, or painful.",
  },
];

export default function PeriodCalculator() {
  const [lastPeriodDate, setLastPeriodDate] = useState("");
  const [cycleLength, setCycleLength] = useState(28);
  const [results, setResults] = useState(null);
  const [hasTrackedStart, setHasTrackedStart] = useState(false);

  React.useEffect(() => {
    trackEvent({ event: "tool_viewed", tool: "period_calculator" });
  }, []);

  const trackStart = () => {
    if (!hasTrackedStart) {
      trackEvent({ event: "tool_started", tool: "period_calculator" });
      setHasTrackedStart(true);
    }
  };

  const calculatePeriod = (e) => {
    e.preventDefault();
    if (!lastPeriodDate || !cycleLength) return;

    const startDate = new Date(lastPeriodDate);
    const cycle = parseInt(cycleLength, 10);

    const nextPeriodDate = new Date(startDate);
    nextPeriodDate.setDate(nextPeriodDate.getDate() + cycle);

    const ovulationDate = new Date(nextPeriodDate);
    ovulationDate.setDate(ovulationDate.getDate() - 14);

    const fertileStart = new Date(ovulationDate);
    fertileStart.setDate(fertileStart.getDate() - 5);
    const fertileEnd = new Date(ovulationDate);
    fertileEnd.setDate(fertileEnd.getDate() + 1);

    const formatDate = (date) =>
      date.toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric" });
    const formatShort = (date) =>
      date.toLocaleDateString("en-US", { day: "numeric", month: "short" });

    let fwString = "";
    if (fertileStart.getMonth() === fertileEnd.getMonth()) {
      fwString = `${fertileStart.getDate()}–${fertileEnd.getDate()} ${fertileStart.toLocaleDateString("en-US", { month: "long", year: "numeric" })}`;
    } else {
      fwString = `${formatShort(fertileStart)} – ${formatDate(fertileEnd)}`;
    }

    const outlook = [1, 2, 3].map((n) => {
      const cStart = new Date(startDate);
      cStart.setDate(cStart.getDate() + cycle * n);
      const cEnd = new Date(cStart);
      cEnd.setDate(cEnd.getDate() + 4);
      return {
        label: `Cycle ${n}`,
        range: `${formatShort(cStart)} – ${formatShort(cEnd)}`,
      };
    });

    setResults({
      nextPeriod: formatDate(nextPeriodDate),
      fertileWindow: fwString,
      ovulationEstimate: formatDate(ovulationDate),
      cycle,
      outlook,
    });
    trackEvent({ event: "tool_completed", tool: "period_calculator" });
  };

  return (
    <div className={styles.page}>
      <Navbar />

      <main className={styles.wrapper}>
        <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
          <Link href="/">Home</Link>
          <ChevronRight size={14} aria-hidden="true" />
          <Link href="/tools">Tools Hub</Link>
          <ChevronRight size={14} aria-hidden="true" />
          <span className={styles.breadcrumbCurrent}>Period Calculator</span>
        </nav>

        {/* Section A — Introduction */}
        <section className={ed.introGrid} aria-labelledby="pc-heading">
          <div>
            <span className={ed.eyebrow}>Free Period Calculator</span>
            <h1 id="pc-heading" className={ed.h1}>
              When might your next period arrive?
            </h1>
            <p className={ed.leadText}>
              Having a rough idea of when your next period is due helps with everyday planning—packing supplies for travel, scheduling busy workdays, noticing when a cycle arrives earlier or later than usual, or bringing clear dates to a healthcare visit.
            </p>
            <p className={ed.leadText}>
              Every calculator prediction is an estimate rather than a guarantee, because real menstrual cycles naturally shift by a day or two from month to month.
            </p>
          </div>
          <div className={ed.heroImageWrap}>
            <Image
              src="/hero-fertility.jpg"
              alt="Woman sitting in soft morning light reflecting on her cycle notes"
              width={520}
              height={360}
              className={ed.heroImage}
              priority
            />
          </div>
        </section>

        <div className={styles.grid}>
          <div className={styles.mainCol}>
            <section className={styles.card} onFocusCapture={trackStart} onClickCapture={trackStart}>
              <h2 className={styles.resultTitle} style={{ marginBottom: "8px" }}>
                Estimate Your Next Period
              </h2>
              <p className={styles.subtitle}>
                Enter the first day of your last period and your average cycle length (20 to 45 days).
              </p>

              <form onSubmit={calculatePeriod}>
                <div className={styles.formGrid}>
                  <div className={styles.field}>
                    <label htmlFor="period-lmp" className={styles.label}>First Day of Last Period</label>
                    <input
                      id="period-lmp"
                      type="date"
                      required
                      value={lastPeriodDate}
                      onChange={(e) => setLastPeriodDate(e.target.value)}
                      className={styles.input}
                    />
                  </div>

                  <div className={styles.field}>
                    <label htmlFor="period-cycle" className={styles.label}>Average Cycle Length (days)</label>
                    <div className={styles.stepper}>
                      <button
                        type="button"
                        className={styles.stepperBtn}
                        aria-label="Decrease cycle length"
                        onClick={() => setCycleLength((c) => Math.max(20, Number(c) - 1))}
                      >
                        &minus;
                      </button>
                      <input
                        id="period-cycle"
                        type="number"
                        min="20"
                        max="45"
                        required
                        value={cycleLength}
                        onChange={(e) => setCycleLength(e.target.value)}
                        className={styles.stepperInput}
                      />
                      <button
                        type="button"
                        className={styles.stepperBtn}
                        aria-label="Increase cycle length"
                        onClick={() => setCycleLength((c) => Math.min(45, Number(c) + 1))}
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                <button type="submit" className={styles.primaryBtn}>
                  Estimate Next Cycle <ArrowRight size={16} aria-hidden="true" />
                </button>
              </form>
            </section>

            {results && (
              <section className={styles.card} aria-live="polite">
                <div className={styles.resultHeader}>
                  <h2 className={styles.resultTitle}>Upcoming Cycle Projection</h2>
                  <span className={styles.resultTag}>{results.cycle}-day average</span>
                </div>

                <div className={styles.resultRows}>
                  <div className={styles.resultRow}>
                    <span className={styles.resultRowLabel} style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                      <CalendarDays size={15} color="#b85d6f" aria-hidden="true" /> Next Expected Period
                    </span>
                    <span className={styles.resultRowVal}>{results.nextPeriod}</span>
                  </div>
                  <div className={styles.resultRow}>
                    <span className={styles.resultRowLabel} style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                      <CalendarHeart size={15} color="#5e7c6b" aria-hidden="true" /> Estimated Fertile Window
                    </span>
                    <span className={styles.resultRowVal}>{results.fertileWindow}</span>
                  </div>
                  <div className={styles.resultRow}>
                    <span className={styles.resultRowLabel} style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                      <Sparkles size={15} color="#b85d6f" aria-hidden="true" /> Estimated Ovulation Day
                    </span>
                    <span className={styles.resultRowVal}>{results.ovulationEstimate}</span>
                  </div>
                </div>

                <div style={{ marginTop: "20px" }}>
                  <span className={styles.resultLabel}>3-Month Cycle Outlook</span>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "10px", marginTop: "8px" }}>
                    {results.outlook.map((item) => (
                      <div key={item.label} style={{ background: "#faf7f2", border: "1px solid #e6ddd3", borderRadius: "8px", padding: "12px 14px" }}>
                        <div style={{ fontSize: "0.75rem", color: "#5c5658", marginBottom: "4px" }}>{item.label}</div>
                        <div style={{ fontSize: "0.92rem", fontWeight: 600, color: "#242124" }}>{item.range}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            )}

            <article className={ed.article}>
              {/* Section B — How the SORA Period Calculator works */}
              <section className={ed.section}>
                <div className={ed.sectionHeader}>
                  <CalendarCheck size={20} className={ed.sectionIcon} aria-hidden="true" />
                  <h2 className={ed.h2}>How the SORA Period Calculator works</h2>
                </div>
                <p className={ed.bodyP}>
                  You enter two pieces of information: the first day of your last menstrual period and your average cycle length (from 20 to 45 days, defaulting to 28). The calculator adds your cycle length to your last period start date to project your next expected period, and also displays a three-cycle outlook.
                </p>
                <p className={ed.bodyP}>
                  Alongside your next period date, it shows an estimated ovulation day (calculated by counting 14 days back from the projected next period) and an estimated fertile window spanning five days before through one day after that date. All calculations run directly in your browser—this page does not save your cycle dates, track symptoms, or send reminders, and it is not a medical diagnostic tool.
                </p>
              </section>

              {/* Section C — What is a menstrual cycle? */}
              <section className={ed.section}>
                <div className={ed.sectionHeader}>
                  <CalendarDays size={20} className={ed.sectionIcon} aria-hidden="true" />
                  <h2 className={ed.h2}>What is a menstrual cycle?</h2>
                </div>
                <p className={ed.bodyP}>
                  A menstrual cycle is measured from the first day of bleeding in one period (Day 1) to the day before bleeding begins in the next period. It is different from bleeding duration, which is simply how many days the period itself lasts (often 2 to 7 days).
                </p>
                <p className={ed.bodyP}>
                  For example, if your period begins on 4 April and your next period starts on 3 May, your cycle length is 29 days—even if your bleeding only lasted 5 days. While 28 days is widely used as a textbook average, it is not a rule every body is expected to follow.
                </p>
              </section>

              {/* Section D — What happens during the menstrual cycle? */}
              <section className={ed.section}>
                <div className={ed.sectionHeader}>
                  <Activity size={20} className={ed.sectionIcon} aria-hidden="true" />
                  <h2 className={ed.h2}>What happens during the menstrual cycle?</h2>
                </div>
                <p className={ed.bodyP}>
                  Coordinated hormone signals between the brain (pituitary gland) and the ovaries guide four overlapping stages each cycle:
                </p>
                <div className={ed.timelineGrid}>
                  <div className={ed.phaseBox}>
                    <div className={ed.phaseTitle}>1. Menstruation</div>
                    <div className={ed.phaseDesc}>The uterine lining sheds as menstrual bleeding when pregnancy has not occurred.</div>
                  </div>
                  <div className={ed.phaseBox}>
                    <div className={ed.phaseTitle}>2. Follicular Phase</div>
                    <div className={ed.phaseDesc}>Rising oestrogen matures a follicle in the ovary and rebuilds the uterine lining.</div>
                  </div>
                  <div className={ed.phaseBox}>
                    <div className={ed.phaseTitle}>3. Ovulation</div>
                    <div className={ed.phaseDesc}>An LH surge releases an egg. Timing varies and does not always fall on Day 14.</div>
                  </div>
                  <div className={ed.phaseBox}>
                    <div className={ed.phaseTitle}>4. Luteal Phase</div>
                    <div className={ed.phaseDesc}>Progesterone supports the uterine lining; if no pregnancy occurs, hormone levels fall and a new cycle begins.</div>
                  </div>
                </div>
                <p className={ed.bodyP}>
                  Because the follicular phase can be shorter or longer from person to person and month to month, ovulation does not always happen on Day 14—and a calendar alone cannot pinpoint the exact day an egg is released.
                </p>
              </section>

              {/* Section E — What is a typical cycle length? */}
              <section className={ed.section}>
                <h2 className={ed.h2}>What is a typical cycle length?</h2>
                <p className={ed.bodyP} style={{ marginTop: "10px" }}>
                  General adult guidance from clinical sources such as the NHS notes that cycles commonly range from roughly 21 to 35 days, with small month-to-month shifts of a few days. That range is a broad reference rather than a strict pass-or-fail threshold.
                </p>
                <p className={ed.bodyP}>
                  Cycle patterns also vary naturally across life stages: cycles are often more variable in the first few years after periods begin in adolescence, and again during perimenopause as the body transitions towards menopause.
                </p>
              </section>

              {/* Section F — Why might a period arrive early or late? */}
              <section className={ed.section}>
                <h2 className={ed.h2}>Why might a period arrive early or late?</h2>
                <p className={ed.bodyP} style={{ marginTop: "10px" }}>
                  An early or late period does not automatically signal a medical problem, and a late period does not automatically mean pregnancy. Common reasons cycle timing shifts include:
                </p>
                <ul className={ed.cleanList}>
                  <li>Normal cycle-to-cycle variation in when ovulation occurs.</li>
                  <li>Emotional or physical stress, recent illness, or disruptions to sleep and daily routine.</li>
                  <li>Significant weight gain or loss, or high-intensity physical training.</li>
                  <li>Starting, stopping, or changing hormonal contraception.</li>
                  <li>Pregnancy, breastfeeding, or perimenopause.</li>
                  <li>Hormonal conditions such as polycystic ovary syndrome (PCOS) or thyroid imbalances.</li>
                </ul>
                <p className={ed.bodyP} style={{ marginTop: "12px" }}>
                  If pregnancy is a possibility, taking a pregnancy test is far more reliable than waiting on a calculator prediction.
                </p>
              </section>

              {/* Section G — How to track your menstrual cycle */}
              <section className={ed.section}>
                <div className={ed.sectionHeader}>
                  <NotebookPen size={20} className={ed.sectionIcon} aria-hidden="true" />
                  <h2 className={ed.h2}>How to track your menstrual cycle</h2>
                </div>
                <p className={ed.bodyP}>
                  Tracking three or more consecutive cycles gives a much clearer picture than a single month&apos;s dates. Useful details to jot down in a notebook, phone calendar, or private tracker include:
                </p>
                <ul className={ed.cleanList}>
                  <li>The first day and last day of menstrual bleeding.</li>
                  <li>Calculated cycle length from Day 1 to the next Day 1.</li>
                  <li>Noticeable changes in flow heaviness or clots.</li>
                  <li>Cramps, pelvic pain, or spotting between periods.</li>
                  <li>Other symptoms that disrupt daily life, such as severe fatigue or headaches.</li>
                </ul>
              </section>

              {/* Section H — Periods, ovulation and fertility */}
              <section className={ed.section}>
                <div className={ed.sectionHeader}>
                  <HeartPulse size={20} className={ed.sectionIcon} aria-hidden="true" />
                  <h2 className={ed.h2}>Periods, ovulation and fertility</h2>
                </div>
                <p className={ed.bodyP}>
                  While ovulation generally happens before a period arrives, a predictable calendar date cannot confirm that ovulation occurred in a given cycle or guarantee a fertile window. Irregular cycles can make ovulation harder to time, and when trying to conceive, both partners&apos; health may be relevant.
                </p>
                <p className={ed.bodyP}>
                  If you are exploring conception timing or broader reproductive factors, you can also look at SORA&apos;s{" "}
                  <Link href="/tools/ovulation-calculator" style={{ color: "#913443", fontWeight: 600 }}>
                    Ovulation Calculator
                  </Link>{" "}
                  and{" "}
                  <Link href="/fertility-assessment" style={{ color: "#913443", fontWeight: 600 }}>
                    Fertility Assessment
                  </Link>
                  .
                </p>
              </section>

              {/* Section I — When should someone seek medical advice? */}
              <section className={ed.section}>
                <div className={ed.sectionHeader}>
                  <Stethoscope size={20} className={ed.sectionIcon} aria-hidden="true" />
                  <h2 className={ed.h2}>When should someone seek medical advice?</h2>
                </div>
                <div className={ed.inlinePhoto}>
                  <Image
                    src="/doctors.jpg"
                    alt="Doctor reviewing menstrual cycle notes during a calm clinical consultation"
                    width={720}
                    height={360}
                    className={ed.inlinePhotoImg}
                  />
                  <div className={ed.inlinePhotoCaption}>
                    A healthcare professional can check underlying hormonal or uterine causes when cycle patterns change noticeably.
                  </div>
                </div>
                <p className={ed.bodyP}>
                  Consider consulting a doctor or gynaecologist if your periods suddenly become irregular, repeatedly arrive unusually close together or far apart, or if you miss three periods in a row without being pregnant. Bleeding between periods or after sex, unusually heavy bleeding, prolonged periods, or pain that interferes with everyday activities are also worth discussing.
                </p>
                <p className={ed.bodyP}>
                  Very heavy bleeding accompanied by faintness, severe dizziness, breathlessness, or marked weakness warrants prompt medical attention rather than waiting to track another cycle.
                </p>
              </section>

              {/* Section J — Frequently asked questions */}
              <section className={ed.section}>
                <h2 className={ed.h2}>Frequently asked questions</h2>
                <div className={ed.faqList}>
                  {FAQS.map((item) => (
                    <details key={item.q} className={ed.faqItem}>
                      <summary className={ed.faqSummary}>{item.q}</summary>
                      <p className={ed.faqAnswer}>{item.a}</p>
                    </details>
                  ))}
                </div>
              </section>

              {/* Internal Links */}
              <section className={ed.section} aria-label="Related SORA tools and articles">
                <h2 className={ed.h2}>Related SORA tools and articles</h2>
                <div className={ed.linksGrid}>
                  <Link href="/fertility-assessment" className={ed.relatedLink}>
                    Fertility Assessment
                  </Link>
                  <Link href="/pcos-assessment" className={ed.relatedLink}>
                    PCOS Risk Assessment
                  </Link>
                  <Link href="/tools/ovulation-calculator" className={ed.relatedLink}>
                    Ovulation Calculator
                  </Link>
                  <Link href="/tools/due-date-calculator" className={ed.relatedLink}>
                    Due Date Calculator
                  </Link>
                  <Link href="/blog/what-is-fertility-reproductive-health" className={ed.relatedLink}>
                    What Is Fertility? Understanding Reproductive Health
                  </Link>
                  <Link href="/blog/can-you-get-pregnant-only-on-ovulation-day" className={ed.relatedLink}>
                    Can You Get Pregnant Only on Ovulation Day?
                  </Link>
                </div>
              </section>

              {/* References & Medical Disclaimer (No Author/Review/Last-Reviewed metadata per AGENTS.md) */}
              <aside className={ed.refBox} aria-label="Medical references and disclaimer">
                <div>
                  <strong>References:</strong>
                  <ul className={ed.refList}>
                    <li>
                      World Health Organization (WHO) —{" "}
                      <a href="https://www.who.int/news-room/fact-sheets/detail/menstrual-health" target="_blank" rel="noopener noreferrer">
                        Menstrual Health Fact Sheet
                      </a>
                    </li>
                    <li>
                      National Health Service (NHS) —{" "}
                      <a href="https://www.nhs.uk/conditions/periods/" target="_blank" rel="noopener noreferrer">
                        Periods
                      </a>
                      ,{" "}
                      <a href="https://www.nhs.uk/symptoms/irregular-periods/" target="_blank" rel="noopener noreferrer">
                        Irregular Periods
                      </a>
                      , and{" "}
                      <a href="https://www.nhs.uk/symptoms/missed-or-late-periods/" target="_blank" rel="noopener noreferrer">
                        Missed or Late Periods
                      </a>
                    </li>
                    <li>
                      Mayo Clinic —{" "}
                      <a href="https://www.mayoclinic.org/healthy-lifestyle/womens-health/in-depth/menstrual-cycle/art-20047186" target="_blank" rel="noopener noreferrer">
                        Menstrual cycle: What&apos;s normal, what&apos;s not
                      </a>
                    </li>
                  </ul>
                </div>
                <p style={{ margin: "12px 0 0", fontSize: "0.82rem", color: "#5c5658" }}>
                  <strong>Medical disclaimer:</strong> This period calculator and educational guide are provided for general planning and informational awareness only. They cannot diagnose a menstrual disorder, confirm ovulation, predict pregnancy, or serve as contraception. Always consult a qualified healthcare professional for personal medical advice.
                </p>
              </aside>
            </article>
          </div>

          <aside className={styles.sidebar}>
            <div className={styles.sideCard}>
              <h3 className={styles.sideTitle} style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <BookmarkPlus size={15} color="#b85d6f" aria-hidden="true" /> Save Cycles in My Journey
              </h3>
              <p style={{ fontSize: "0.875rem", color: "#5c5658", lineHeight: 1.55, margin: "0 0 14px" }}>
                Keep a private record of your cycle history, symptoms, and fertile windows over time to spot patterns and prepare for doctor visits.
              </p>
              <Link href="/my-journey/cycle" className={styles.secondaryBtn} style={{ width: "100%", justifyContent: "center" }}>
                Open My Journey
              </Link>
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
