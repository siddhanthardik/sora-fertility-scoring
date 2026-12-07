"use client";

import React, { useState } from "react";
import {
  Activity,
  ArrowRight,
  BookmarkPlus,
  CalendarDays,
  CalendarHeart,
  ChevronRight,
  Egg,
  HeartPulse,
  RefreshCw,
  Stethoscope,
  TestTube,
  Thermometer,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import AdsterraAd from "../../components/AdsterraAd";
import { trackEvent } from "../../../lib/analytics";
import { calculateOvulationWindow } from "../../../lib/ovulation";
import styles from "../toolEditorial.module.css";
import editorial from "./editorial.module.css";

const FAQS = [
  {
    q: "How do I calculate my ovulation date?",
    a: "A calendar-based ovulation calculator estimates your next period by adding your average cycle length to the first day of your last period, then subtracts an assumed 14-day luteal phase. Because cycle lengths and luteal phases vary, this gives a general estimate rather than an exact biological date.",
  },
  {
    q: "When am I most fertile?",
    a: "According to the American Society for Reproductive Medicine (ASRM), the fertile window is the six-day interval ending on the day of ovulation—the five days before ovulation and ovulation day itself. Pregnancy is most likely when intercourse occurs in the three days ending on ovulation day.",
  },
  {
    q: "How many days after my period do I ovulate?",
    a: "There is no single number of days after a period when everyone ovulates. Ovulation typically happens about 10 to 16 days before the next period starts, so in a shorter 24-day cycle it may occur around cycle day 8–14, whereas in a 34-day cycle it may occur around cycle day 18–24.",
  },
  {
    q: "Does ovulation always happen on day 14?",
    a: "No. Day 14 is simply the midpoint of a textbook 28-day cycle with a 14-day luteal phase. Even people whose periods arrive regularly every month can ovulate earlier or later than day 14 from one cycle to the next.",
  },
  {
    q: "How long does ovulation last?",
    a: "The release of the egg happens quickly, and the egg itself can only be fertilised for roughly 12 to 24 hours after release. The wider fertile window lasts about six days because sperm can survive for up to five days in the reproductive tract.",
  },
  {
    q: "How many days does the fertile window last?",
    a: "Clinically, the fertile window spans six days: the five days leading up to ovulation plus the day of ovulation itself. Because sperm can survive for up to five days while the egg remains viable for roughly 12 to 24 hours, those six days represent the interval when conception is possible.",
  },
  {
    q: "Can I get pregnant before ovulation?",
    a: "Yes. Because sperm can survive for up to five days in favourable cervical mucus, intercourse in the days leading up to ovulation can result in pregnancy if viable sperm are present when the egg is released.",
  },
  {
    q: "Can I get pregnant after ovulation?",
    a: "Once the egg is released, it survives for only about 12 to 24 hours. After that window passes, conception does not occur in that cycle—though because calendar estimates cannot pinpoint the exact hour of ovulation, a cycle that ovulated later than expected can still be fertile later than a calculator predicted.",
  },
  {
    q: "What are the signs of ovulation?",
    a: "Common clues include clearer, wetter, stretchy cervical mucus (similar to raw egg white), a positive urinary LH ovulation predictor test just before ovulation, and a subtle upward shift in basal body temperature after ovulation has occurred. Some people also notice brief one-sided pelvic discomfort.",
  },
  {
    q: "Can an ovulation calculator confirm ovulation?",
    a: "No. A calendar calculator only estimates when ovulation might occur based on cycle dates. It cannot measure hormones, detect an LH surge, track basal body temperature, or confirm that an ovary actually released an egg.",
  },
  {
    q: "Can I use an ovulation calculator with irregular periods?",
    a: "You can enter an average cycle length, but calendar estimates are much less reliable when cycle lengths vary noticeably from month to month. Tracking cervical mucus, using ovulation predictor kits, or speaking with a clinician is usually more informative for irregular cycles.",
  },
  {
    q: "Can PCOS affect ovulation?",
    a: "Yes. Polycystic ovary syndrome (PCOS) is commonly associated with irregular, delayed, or absent ovulation, though patterns differ widely from person to person. Having PCOS does not automatically mean infertility, and many people with PCOS conceive with appropriate support.",
  },
  {
    q: "Are ovulation predictor kits reliable?",
    a: "Urinary ovulation predictor kits (OPKs) detect the luteinising hormone (LH) surge that typically precedes ovulation by about 24 to 36 hours. They are helpful for timing, though an LH surge does not directly prove egg release, and people with PCOS can sometimes have elevated baseline LH or multiple surges.",
  },
  {
    q: "How can I confirm whether ovulation has occurred?",
    a: "At home, a sustained upward shift in basal body temperature suggests retrospectively that ovulation likely occurred. In a clinical setting, a doctor can check mid-luteal serum progesterone levels or use transvaginal ultrasound monitoring to confirm ovulation.",
  },
];

export default function OvulationCalculator() {
  const [lastPeriod, setLastPeriod] = useState("");
  const [cycleLength, setCycleLength] = useState(28);
  const [results, setResults] = useState(null);
  const [hasTrackedStart, setHasTrackedStart] = useState(false);

  React.useEffect(() => {
    trackEvent({ event: "tool_viewed", tool: "ovulation_calculator" });
  }, []);

  const trackStart = () => {
    if (!hasTrackedStart) {
      trackEvent({ event: "tool_started", tool: "ovulation_calculator" });
      setHasTrackedStart(true);
    }
  };

  const calculateOvulation = (e) => {
    e.preventDefault();
    const computed = calculateOvulationWindow({ lastPeriod, cycleLength });
    if (!computed) return;
    setResults(computed);
    trackEvent({ event: "tool_completed", tool: "ovulation_calculator" });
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
          <span className={styles.breadcrumbCurrent}>Ovulation Calculator</span>
        </nav>

        <section className={editorial.introGrid} aria-label="Ovulation calculator introduction">
          <div>
            <span className={editorial.eyebrow}>Ovulation Calculator</span>
            <h1 className={editorial.h1}>When are you most likely to be ovulating?</h1>
            <p className={editorial.leadText}>
              Ovulation is the point in your menstrual cycle when an ovary releases an egg. Whether you are trying to conceive, learning how your cycle behaves, or trying to make sense of irregular dates, knowing roughly when ovulation tends to happen helps put the rest of your cycle in context.
            </p>
            <p className={editorial.leadText}>
              This calculator gives a calendar-based estimate of your likely ovulation day and fertile window. Because bodies do not run on fixed schedules, actual ovulation timing can shift from cycle to cycle.
            </p>
          </div>
          <div className={editorial.heroImageWrap}>
            <Image
              src="/ovulation-hero.jpg"
              alt="Woman sitting by a sunlit window writing cycle notes in a linen journal"
              width={640}
              height={480}
              priority
              className={editorial.heroImage}
            />
          </div>
        </section>

        <div className={styles.grid}>
          <div className={styles.mainCol}>
            <section
              className={styles.card}
              onFocusCapture={trackStart}
              onClickCapture={trackStart}
              aria-label="Ovulation and fertile window calculator"
            >
              <span className={styles.eyebrowPill}>
                <CalendarHeart size={14} aria-hidden="true" /> Cycle Estimation Tool
              </span>
              <h2 className={styles.title} style={{ fontSize: "1.5rem" }}>
                Ovulation &amp; Fertile Window Calculator
              </h2>
              <p className={styles.subtitle}>
                Estimate your most fertile days and likely ovulation date using your last menstrual period and typical cycle length.
              </p>

              <form onSubmit={calculateOvulation}>
                <div className={styles.formGrid}>
                  <div className={styles.field}>
                    <label htmlFor="ov-lmp" className={styles.label}>
                      First day of last menstrual period
                    </label>
                    <input
                      id="ov-lmp"
                      type="date"
                      value={lastPeriod}
                      onChange={(e) => setLastPeriod(e.target.value)}
                      required
                      className={styles.input}
                    />
                  </div>

                  <div className={styles.field}>
                    <label htmlFor="ov-cycle" className={styles.label}>
                      Average cycle length (days)
                    </label>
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
                        id="ov-cycle"
                        type="number"
                        min="20"
                        max="45"
                        value={cycleLength}
                        onChange={(e) => setCycleLength(e.target.value)}
                        required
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
                    <span className={styles.hint}>Typical range: 21&ndash;35 days</span>
                  </div>
                </div>

                <button type="submit" className={styles.primaryBtn}>
                  Calculate Fertile Window <ArrowRight size={16} aria-hidden="true" />
                </button>
              </form>
            </section>

            {results && (
              <section className={styles.card} aria-live="polite">
                <div className={styles.resultHeader}>
                  <h2 className={styles.resultTitle}>Your Estimated Cycle Window</h2>
                  <span className={styles.resultTag}>{results.cycleDays}-Day Baseline</span>
                </div>

                <div className={styles.resultHighlight}>
                  <div>
                    <span className={styles.resultLabel}>Estimated Fertile Window</span>
                    <div className={styles.resultValuePrimary}>
                      {results.windowStart} &ndash; {results.windowEnd}
                    </div>
                  </div>
                  <div>
                    <span className={styles.resultLabel}>Likely Ovulation Day</span>
                    <div className={styles.resultValueAccent}>{results.ovulation}</div>
                  </div>
                </div>

                <div className={styles.resultRows}>
                  <div className={styles.resultRow}>
                    <span className={styles.resultRowLabel}>Luteal Phase Assumption</span>
                    <span className={styles.resultRowVal}>14 days</span>
                  </div>
                  <div className={styles.resultRow}>
                    <span className={styles.resultRowLabel}>Next Expected Period</span>
                    <span className={styles.resultRowVal}>{results.nextPeriod}</span>
                  </div>
                  <div className={styles.resultRow}>
                    <span className={styles.resultRowLabel}>Cycle Day Window</span>
                    <span className={styles.resultRowVal}>
                      Days {results.windowDayStart}&ndash;{results.windowDayEnd}
                    </span>
                  </div>
                </div>

                <div className={styles.resultActions}>
                  <Link href="/my-journey/cycle" className={styles.secondaryBtn}>
                    <BookmarkPlus size={15} aria-hidden="true" /> Save to My Journey
                  </Link>
                  <button
                    type="button"
                    onClick={() => setResults(null)}
                    className={styles.secondaryBtn}
                  >
                    <RefreshCw size={15} aria-hidden="true" /> Recalculate
                  </button>
                </div>
              </section>
            )}

            <article className={editorial.article}>
              <section className={editorial.section}>
                <div className={editorial.sectionHeader}>
                  <CalendarDays size={20} className={editorial.sectionIcon} aria-hidden="true" />
                  <h2 className={editorial.h2}>How the SORA Ovulation Calculator works</h2>
                </div>
                <p className={editorial.bodyP}>
                  The calculator asks for two inputs: the first day of your last menstrual period and your average cycle length (between 20 and 45 days, with 28 days prefilled as a starting point).
                </p>
                <p className={editorial.bodyP}>
                  From those two numbers, it estimates your next expected period by adding your cycle length to your last period start date. It then counts back 14 days to estimate your likely ovulation day, and displays an estimated six-day fertile window spanning the five days before that ovulation date through the estimated ovulation day itself, along with the corresponding cycle-day range.
                </p>
                <div className={editorial.calloutNote}>
                  <strong>Important assumption and limits:</strong> The 14-day luteal phase is a standard mathematical assumption used for calendar estimation, not a measurement of your body. Your calculation runs locally in your browser without storing menstrual history automatically, and this tool cannot confirm ovulation, detect an LH surge, measure hormone levels, track basal body temperature, or predict pregnancy.
                </div>
              </section>

              <section className={editorial.section}>
                <div className={editorial.sectionHeader}>
                  <Egg size={20} className={editorial.sectionIcon} aria-hidden="true" />
                  <h2 className={editorial.h2}>What is ovulation?</h2>
                </div>
                <p className={editorial.bodyP}>
                  Ovulation is the release of a mature egg from one of the ovaries. In the first half of the cycle, rising oestrogen helps mature a follicle and thicken the lining of the uterus. A sharp rise in luteinising hormone (LH) then signals the ovary to release the egg.
                </p>
                <p className={editorial.bodyP}>
                  Once released, the egg can only be fertilised for a relatively short time—typically around 12 to 24 hours. Sperm, by contrast, can survive inside the female reproductive tract for up to five days when cervical mucus is favourable. After ovulation, progesterone rises to support the uterine lining; if fertilisation does not happen, hormone levels fall and the next period begins.
                </p>
                <p className={editorial.bodyP}>
                  Although textbooks often use a 28-day cycle as an example, ovulation timing varies widely between people and can also shift from month to month in the same person. It does not always happen on day 14.
                </p>
              </section>

              <section className={editorial.section}>
                <div className={editorial.sectionHeader}>
                  <HeartPulse size={20} className={editorial.sectionIcon} aria-hidden="true" />
                  <h2 className={editorial.h2}>Understanding the fertile window</h2>
                </div>
                <p className={editorial.bodyP}>
                  The American Society for Reproductive Medicine (ASRM) defines the fertile window as the six-day interval ending on the day of ovulation—that is, the five days leading up to ovulation plus ovulation day itself. Because sperm can live for several days while the egg remains viable for only hours, the days leading up to ovulation matter just as much as the day of release.
                </p>

                <div className={editorial.windowBar} aria-label="Cycle phase overview">
                  <div className={editorial.windowPhase}>
                    <div className={editorial.phaseTitle}>Early Follicular Phase</div>
                    <div className={editorial.phaseDesc}>
                      Menstruation and follicle growth; conception is unlikely in typical cycles.
                    </div>
                  </div>
                  <div className={editorial.windowPhasePeak}>
                    <div className={editorial.phaseTitle}>6-Day Fertile Window</div>
                    <div className={editorial.phaseDesc}>
                      5 days before ovulation + ovulation day (ASRM). Highest chance in the last 3 days.
                    </div>
                  </div>
                  <div className={editorial.windowPhase}>
                    <div className={editorial.phaseTitle}>Luteal Phase</div>
                    <div className={editorial.phaseDesc}>
                      After the egg&rsquo;s 12&ndash;24 hour window closes until the next period starts.
                    </div>
                  </div>
                </div>

                <p className={editorial.bodyP}>
                  <strong>Hypothetical example (28-day cycle):</strong> If someone happens to have a 28-day cycle and ovulates on cycle day 14, their six-day fertile window would fall roughly from cycle day 9 through cycle day 14. That is only an illustration, not a universal schedule—calendar estimates cannot guarantee which days are fertile for an individual in any given month.
                </p>
              </section>

              <section className={editorial.section}>
                <div className={editorial.sectionHeader}>
                  <Activity size={20} className={editorial.sectionIcon} aria-hidden="true" />
                  <h2 className={editorial.h2}>When does ovulation usually happen?</h2>
                </div>
                <p className={editorial.bodyP}>
                  Rather than happening a fixed number of days after a period ends, ovulation more consistently occurs roughly 10 to 16 days before the next period starts. Because the length of the first half of the cycle (the follicular phase) varies more than the second half, two people with different cycle lengths will usually ovulate on different cycle days.
                </p>
                <ul className={editorial.cleanList}>
                  <li>
                    <strong>Cycle day:</strong> Counted forward from day 1 (the first day of menstrual bleeding).
                  </li>
                  <li>
                    <strong>Ovulation day:</strong> The specific cycle day an egg is released—not a fixed number across all cycles.
                  </li>
                  <li>
                    <strong>Days before ovulation:</strong> The five days preceding release that make up most of the fertile window.
                  </li>
                  <li>
                    <strong>Next expected period:</strong> Typically arrives 10 to 16 days after ovulation if pregnancy does not occur.
                  </li>
                </ul>
                <p className={editorial.bodyP}>
                  If your cycles are irregular or vary noticeably from month to month, counting forward from your last period becomes much less predictive because the next period start date itself is shifting.
                </p>
              </section>

              <section className={editorial.section}>
                <div className={editorial.sectionHeader}>
                  <Thermometer size={20} className={editorial.sectionIcon} aria-hidden="true" />
                  <h2 className={editorial.h2}>Signs that ovulation may be approaching</h2>
                </div>
                <p className={editorial.bodyP}>
                  Calendar estimates are often more useful when paired with physical observations. Each method has specific strengths and limits, and no single symptom offers definitive proof of ovulation on its own.
                </p>

                <h3 className={editorial.h3}>Cervical mucus changes</h3>
                <p className={editorial.bodyP}>
                  As oestrogen rises before ovulation, vaginal discharge often becomes clearer, wetter, and noticeably slippery or stretchy—often compared to raw egg white. This mucus helps sperm travel and survive. While cervical mucus gives helpful real-time clues that fertility is increasing, it does not prove that an egg was released.
                </p>

                <h3 className={editorial.h3}>Urinary LH ovulation predictor kits (OPKs)</h3>
                <p className={editorial.bodyP}>
                  Home test strips measure luteinising hormone (LH) in urine. A positive test reflects the LH surge that usually precedes ovulation by roughly 24 to 36 hours. However, an LH surge is a hormonal signal rather than direct confirmation of egg release, and some people (including those with PCOS) can see baseline elevation or multiple surges.
                </p>

                <h3 className={editorial.h3}>Basal body temperature (BBT)</h3>
                <p className={editorial.bodyP}>
                  After ovulation, progesterone causes a slight, sustained rise in resting body temperature—often around 0.2&deg;C to 0.5&deg;C—measured first thing in the morning before getting out of bed. Because this rise happens after ovulation, BBT charting confirms a pattern retrospectively rather than giving advance notice for the current cycle.
                </p>

                <h3 className={editorial.h3}>Mid-cycle discomfort and other symptoms</h3>
                <p className={editorial.bodyP}>
                  Some people feel brief, mild one-sided lower abdominal aching around ovulation (sometimes called <em>mittelschmerz</em>), or notice subtle shifts in libido or breast tenderness. These sensations vary widely and cannot reliably establish ovulation by themselves.
                </p>
              </section>

              <section className={editorial.section}>
                <div className={editorial.sectionHeader}>
                  <TestTube size={20} className={editorial.sectionIcon} aria-hidden="true" />
                  <h2 className={editorial.h2}>Why ovulation dates can change</h2>
                </div>
                <p className={editorial.bodyP}>
                  Even among people with regular periods, ovulation does not land on the exact same cycle day every month. Common reasons ovulation can shift earlier or later include:
                </p>
                <ul className={editorial.cleanList}>
                  <li>Normal month-to-month biological variation in follicle development.</li>
                  <li>Acute stress, travel, or significant changes in sleep and daily routine.</li>
                  <li>Recent illness, fever, or recovery from infection.</li>
                  <li>Marked weight loss, weight gain, or intense physical training.</li>
                  <li>Breastfeeding or recent pregnancy.</li>
                  <li>Polycystic ovary syndrome (PCOS) or thyroid conditions.</li>
                  <li>Perimenopause, when hormonal signalling becomes less predictable.</li>
                  <li>Starting, stopping, or changing hormonal contraception.</li>
                </ul>
                <p className={editorial.bodyP}>
                  An occasional delayed ovulation does not automatically point to an underlying medical condition. Still, repeated shifts worth noting are useful to record if you later speak with a doctor.
                </p>
              </section>

              <section className={editorial.section}>
                <div className={editorial.sectionHeader}>
                  <Activity size={20} className={editorial.sectionIcon} aria-hidden="true" />
                  <h2 className={editorial.h2}>Ovulation and PCOS</h2>
                </div>
                <p className={editorial.bodyP}>
                  Polycystic ovary syndrome (PCOS) is one of the most common reasons for irregular or infrequent ovulation. Not everyone with PCOS has the same cycle pattern—some people have long cycles of 35 days or more, some skip periods for months, and others ovulate intermittently.
                </p>
                <p className={editorial.bodyP}>
                  When cycles are irregular, calendar-based ovulation calculators become far less predictive because the gap between periods keeps changing. An ovulation calculator cannot diagnose PCOS or confirm whether ovulation occurred, and having PCOS does not mean someone cannot conceive. If your cycles are consistently irregular or ovulation feels uncertain, a clinician can arrange targeted blood tests or ultrasound checks, and you can explore symptom patterns in our{" "}
                  <Link href="/pcos-assessment">PCOS Risk Assessment</Link>.
                </p>
              </section>

              <section className={editorial.section}>
                <div className={editorial.sectionHeader}>
                  <HeartPulse size={20} className={editorial.sectionIcon} aria-hidden="true" />
                  <h2 className={editorial.h2}>If you are trying to conceive</h2>
                </div>
                <p className={editorial.bodyP}>
                  Guidance from the ASRM Practice Committee notes that because the fertile window spans six days ending on ovulation day, having intercourse every one to two days during this window is associated with the highest pregnancy rates. At the same time, slightly less frequent intercourse—such as two to three times per week—achieves nearly equivalent results for many couples without the pressure of a rigid timetable.
                </p>
                <p className={editorial.bodyP}>
                  Treat calendar estimates as a loose guide rather than a strict instruction. Combining rough cycle awareness with cervical mucus observations or ovulation predictor kits can help if cycles vary, and remember that fertility evaluation involves both partners. Calendar tools should also never be relied on as contraception.
                </p>
                <p className={editorial.bodyP}>
                  To map upcoming period dates alongside your cycle, try our{" "}
                  <Link href="/tools/period-calculator">Period Calculator</Link>, or take the{" "}
                  <Link href="/fertility-assessment">SORA Fertility Assessment</Link> for a structured overview of cycle and reproductive factors.
                </p>
              </section>

              <section className={editorial.section}>
                <div className={editorial.sectionHeader}>
                  <Stethoscope size={20} className={editorial.sectionIcon} aria-hidden="true" />
                  <h2 className={editorial.h2}>When to seek medical advice</h2>
                </div>
                <p className={editorial.bodyP}>
                  Consider speaking with a gynaecologist or fertility specialist if your periods are persistently irregular or absent, if you are unsure whether you are ovulating, if you have symptoms suggestive of PCOS or a thyroid condition, or if you experience persistent pelvic pain or unusual bleeding.
                </p>
                <p className={editorial.bodyP}>
                  If you are trying to conceive, ASRM guidance recommends seeking a fertility evaluation after 12 months of regular, unprotected intercourse if you are under 35, or after 6 months if you are 35 or older. Earlier evaluation—without waiting—is recommended for people over 40 or anyone with known risk factors such as irregular cycles, endometriosis, tubal disease, or recurrent pregnancy loss. Depending on your situation, a clinician may review your menstrual history alongside targeted hormone blood tests, semen analysis, or ultrasound rather than ordering every test for every person.
                </p>
                <figure className={editorial.inlinePhoto}>
                  <Image
                    src="/doctors.jpg"
                    alt="Clinicians discussing reproductive health records in a calm clinical consultation room"
                    width={760}
                    height={420}
                    className={editorial.inlinePhotoImg}
                  />
                  <figcaption className={editorial.inlinePhotoCaption}>
                    A clinician can tailor blood tests or ultrasound checks to your cycle history rather than relying on calendar averages alone.
                  </figcaption>
                </figure>
              </section>

              <section className={editorial.section}>
                <div className={editorial.sectionHeader}>
                  <CalendarDays size={20} className={editorial.sectionIcon} aria-hidden="true" />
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
                  <Link href="/tools/period-calculator" className={editorial.relatedLink}>
                    Period Calculator
                  </Link>
                  <Link href="/fertility-assessment" className={editorial.relatedLink}>
                    Fertility Assessment
                  </Link>
                  <Link href="/pcos-assessment" className={editorial.relatedLink}>
                    PCOS Risk Assessment
                  </Link>
                  <Link href="/tools/due-date-calculator" className={editorial.relatedLink}>
                    Due Date Calculator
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
                    American Society for Reproductive Medicine (ASRM).{" "}
                    <a
                      href="https://www.asrm.org/practice-guidance/practice-committee-documents/optimizing-natural-fertility-a-committee-opinion-2021/"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Optimizing natural fertility: a committee opinion
                    </a>{" "}
                    (published January 2022).
                  </li>
                  <li>
                    NHS.{" "}
                    <a
                      href="https://www.nhs.uk/conditions/periods/fertility-in-the-menstrual-cycle/"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Periods and fertility in the menstrual cycle
                    </a>
                    .
                  </li>
                  <li>
                    American Society for Reproductive Medicine (ASRM).{" "}
                    <a
                      href="https://www.asrm.org/practice-guidance/practice-committee-documents/fertility-evaluation-of-infertile-women-a-committee-opinion-2026/"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Fertility evaluation of infertile women: a committee opinion
                    </a>
                    .
                  </li>
                  <li>
                    World Health Organization (WHO).{" "}
                    <a href="https://www.who.int/" target="_blank" rel="noopener noreferrer">
                      World Health Organization reproductive health resources
                    </a>
                    .
                  </li>
                </ul>
                <p className={editorial.bodyP} style={{ marginTop: "10px", fontSize: "0.84rem" }}>
                  Educational information only; SORA is not affiliated with or endorsed by ASRM, NHS, or WHO. Always consult a qualified healthcare professional for personal medical advice.
                </p>
              </aside>
            </article>
          </div>

          <aside className={styles.sidebar}>
            <div className={styles.sideCard}>
              <h3 className={styles.sideTitle}>Related Tools</h3>
              <div className={styles.sideLinks}>
                <Link href="/tools/period-calculator" className={styles.sideLink}>
                  <div>
                    <span className={styles.sideLinkTitle}>Period Calculator</span>
                    <span className={styles.sideLinkDesc}>Predict upcoming menstrual dates.</span>
                  </div>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
                <Link href="/fertility-assessment" className={styles.sideLink}>
                  <div>
                    <span className={styles.sideLinkTitle}>Fertility Assessment</span>
                    <span className={styles.sideLinkDesc}>Review cycle patterns &amp; next steps.</span>
                  </div>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
                <Link href="/pcos-assessment" className={styles.sideLink}>
                  <div>
                    <span className={styles.sideLinkTitle}>PCOS Assessment</span>
                    <span className={styles.sideLinkDesc}>Screen irregular cycle patterns.</span>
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
