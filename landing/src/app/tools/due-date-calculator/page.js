"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Baby,
  Calendar,
  CalendarDays,
  ChevronRight,
  Clock,
  HeartPulse,
  Mail,
  Stethoscope,
  Users,
} from "lucide-react";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import AdsterraAd from "../../components/AdsterraAd";
import { trackEvent } from "../../../lib/analytics";
import styles from "../toolEditorial.module.css";
import editorial from "./editorial.module.css";

const METHODS = [
  { id: "natural", label: "Natural Conception" },
  { id: "iui", label: "IUI Procedure" },
  { id: "ivf", label: "IVF Transfer" },
];

const FAQS = [
  {
    q: "How accurate is a pregnancy due date calculator?",
    a: "A due date calculator gives a useful baseline estimate, not an exact birth date. According to NHS guidance, only about 1 in 20 babies arrive on their calculated due date, and most healthy pregnancies deliver between 37 and 42 weeks.",
  },
  {
    q: "Why does gestational age start from my last menstrual period instead of conception?",
    a: "Clinicians count pregnancy from the first day of your last menstrual period (LMP) because most people know when their period started more reliably than the exact day ovulation or fertilisation occurred. This adds roughly two weeks before conception in a typical 28-day cycle.",
  },
  {
    q: "Why is a pregnancy counted as 40 weeks (280 days)?",
    a: "The 280-day convention comes from adding 40 weeks to the first day of the last menstrual period, assuming a 28-day cycle with ovulation around day 14. From the day of conception or IUI, the equivalent estimate is 38 weeks (266 days).",
  },
  {
    q: "What if my menstrual cycles are longer or shorter than 28 days?",
    a: "This calculator's LMP option uses the standard 280-day formula and does not adjust for custom cycle lengths. If your cycles are regularly much shorter or longer than 28 days, or if your periods are irregular, an early first-trimester ultrasound is usually more reliable for dating.",
  },
  {
    q: "How does IVF or IUI due date calculation differ?",
    a: "Because the procedure date and embryo stage are known, IVF and IUI dating do not rely on menstrual cycle assumptions. This calculator adds 266 days for an IUI procedure, 263 days for a Day 3 embryo transfer, and 261 days for a Day 5 blastocyst transfer.",
  },
  {
    q: "Can a first-trimester ultrasound change my due date?",
    a: "Yes. ACOG and NHS guidance note that a first-trimester ultrasound—typically measuring crown-rump length between roughly 10 and 14 weeks—is the most accurate way to confirm or refine gestational age. Your clinician may update your official due date if the scan differs meaningfully from your LMP date.",
  },
  {
    q: "What if I do not remember the first day of my last period?",
    a: "If you do not know your LMP, you can use the ultrasound scan option once you have scan measurements, or enter a known conception, IUI, or IVF transfer date. Otherwise, contact a midwife or doctor so they can arrange an early dating ultrasound.",
  },
  {
    q: "Does the calculator work for twins or multiple pregnancies?",
    a: "The initial gestational age calculation from LMP, IVF transfer, or early scan is the same, but multiple pregnancies follow different clinical monitoring and delivery timelines. Your obstetric team will advise on when birth is usually planned based on the type of twin or multiple pregnancy.",
  },
  {
    q: "What is the difference between gestational age and fetal age?",
    a: "Gestational age is measured from the first day of the last menstrual period (40 weeks total), which is the standard used in antenatal care. Fetal age—sometimes called conceptional age—is measured from conception and is roughly two weeks shorter.",
  },
  {
    q: "When is a pregnancy considered full term?",
    a: "Clinical care generally considers births between 37 weeks and 42 weeks to fall within the normal term window, though specific clinical guidance distinguishes early term (37–38 weeks), full term (39–40 weeks), and late term (41 weeks).",
  },
  {
    q: "Why does the calculator show a full-term window alongside one due date?",
    a: "Showing a single date alone can make the due date feel like a deadline. Displaying an arrival window highlights that normal labour commonly begins in the weeks leading up to or shortly after the 40-week mark.",
  },
  {
    q: "Should I rely on an online calculator if I have irregular periods or PCOS?",
    a: "When ovulation is delayed or unpredictable, an LMP-based estimate can be off by days or weeks. Let your midwife or obstetrician know about irregular cycles so they can prioritise an early dating scan.",
  },
  {
    q: "When should I book my first antenatal appointment?",
    a: "Once you have a positive pregnancy test, contact a midwife, GP, or obstetrician early so antenatal care, baseline screening, and an early dating ultrasound can be scheduled on time.",
  },
];

export default function DueDateCalculator() {
  const [conceptionMethod, setConceptionMethod] = useState("natural");
  const [naturalMethod, setNaturalMethod] = useState("lmp");
  const [dateInput, setDateInput] = useState("");
  const [usWeeks, setUsWeeks] = useState("");
  const [usDays, setUsDays] = useState("");
  const [iuiDate, setIuiDate] = useState("");
  const [ivfType, setIvfType] = useState("day5");
  const [transferDate, setTransferDate] = useState("");

  const [results, setResults] = useState(null);
  const [email, setEmail] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [sendSuccess, setSendSuccess] = useState(false);
  const [sendError, setSendError] = useState("");
  const [hasTrackedStart, setHasTrackedStart] = useState(false);

  useEffect(() => {
    trackEvent({ event: "tool_viewed", tool: "due_date_calculator" });
  }, []);

  const trackStart = () => {
    if (!hasTrackedStart) {
      trackEvent({ event: "tool_started", tool: "due_date_calculator" });
      setHasTrackedStart(true);
    }
  };

  const calculateDueDate = (e) => {
    e.preventDefault();
    let edd = null;
    let methodString = "";

    if (conceptionMethod === "natural") {
      if (naturalMethod === "lmp" && dateInput) {
        edd = new Date(dateInput);
        edd.setDate(edd.getDate() + 280);
        methodString = "Natural Pregnancy";
      } else if (naturalMethod === "conception" && dateInput) {
        edd = new Date(dateInput);
        edd.setDate(edd.getDate() + 266);
        methodString = "Natural Pregnancy";
      } else if (naturalMethod === "ultrasound" && dateInput && usWeeks) {
        const scanDate = new Date(dateInput);
        const totalDays = (parseInt(usWeeks, 10) || 0) * 7 + (parseInt(usDays, 10) || 0);
        edd = new Date(scanDate);
        edd.setDate(edd.getDate() + (280 - totalDays));
        methodString = "Natural Pregnancy";
      }
    } else if (conceptionMethod === "iui" && iuiDate) {
      edd = new Date(iuiDate);
      edd.setDate(edd.getDate() + 266);
      methodString = "IUI";
    } else if (conceptionMethod === "ivf" && transferDate) {
      edd = new Date(transferDate);
      edd.setDate(edd.getDate() + (ivfType === "day3" ? 263 : 261));
      methodString = `IVF (${ivfType === "day3" ? "Day 3" : "Day 5"} Transfer)`;
    }

    if (!edd) return;

    const lmpStart = new Date(edd.getTime() - 280 * 86400000);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const daysPregnant = Math.max(0, Math.min(294, Math.floor((today - lmpStart) / 86400000)));
    const currentWeeks = Math.floor(daysPregnant / 7);
    const currentDays = daysPregnant % 7;

    let trimester = "First Trimester";
    if (currentWeeks >= 13 && currentWeeks < 27) trimester = "Second Trimester";
    else if (currentWeeks >= 27) trimester = "Third Trimester";

    const fmt = (d) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
    const fmtShort = (d) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

    const arrivalStart = new Date(edd.getTime() - 21 * 86400000);
    const arrivalEnd = new Date(edd.getTime() + 7 * 86400000);
    const trimester1End = new Date(lmpStart.getTime() + 91 * 86400000);
    const conceptionStart = new Date(lmpStart.getTime() + 12 * 86400000);
    const conceptionEnd = new Date(lmpStart.getTime() + 16 * 86400000);

    setResults({
      dueDate: fmt(edd),
      gestationalAge: `${currentWeeks} weeks + ${currentDays} days`,
      currentWeeks,
      trimester,
      method: methodString,
      conceptionWindow: `${fmtShort(conceptionStart)} – ${fmtShort(conceptionEnd)}`,
      trimester1: `${fmt(trimester1End)} (Week 13)`,
      arrivalWindow: `${fmtShort(arrivalStart)} – ${fmtShort(arrivalEnd)}`,
    });
    setSendSuccess(false);
    setSendError("");
    trackEvent({ event: "tool_completed", tool: "due_date_calculator", metadata: { method: methodString } });
  };

  const handleSendPdf = async () => {
    if (!email || !results) {
      setSendError("Please enter an email address.");
      return;
    }
    setIsSending(true);
    setSendSuccess(false);
    setSendError("");
    try {
      const res = await fetch("/api/tools/due-date", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ results, email }),
      });
      if (!res.ok) throw new Error("Failed to send timeline PDF.");
      setSendSuccess(true);
    } catch (err) {
      setSendError(err.message || "Unable to send timeline right now.");
    } finally {
      setIsSending(false);
    }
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
          <span className={styles.breadcrumbCurrent}>Due Date Calculator</span>
        </nav>

        <section className={editorial.introGrid} aria-label="Due date calculator introduction">
          <div>
            <span className={editorial.eyebrow}>Pregnancy Due Date Calculator</span>
            <h1 className={editorial.h1}>When might your baby be due?</h1>
            <p className={editorial.leadText}>
              An estimated due date (EDD) marks 40 weeks from the start of your last menstrual period—or the equivalent milestone after conception, IUI, or an IVF embryo transfer. It gives you and your care team a shared calendar for antenatal checks, scans, and screening windows.
            </p>
            <p className={editorial.leadText}>
              Rather than predicting the exact day labour will begin, a due date marks the midpoint of the full-term window. Most babies are born in the weeks before or after that date.
            </p>
          </div>
          <div className={editorial.heroImageWrap}>
            <Image
              src="/due-date-hero.jpg"
              alt="Expectant mother sitting peacefully in natural daylight beside a notebook"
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
              aria-label="Pregnancy due date calculator"
            >
              <span className={styles.eyebrowPill}>
                <Baby size={14} aria-hidden="true" /> Gestational Milestone Estimator
              </span>
              <h2 className={styles.title} style={{ fontSize: "1.5rem" }}>
                Pregnancy Due Date Calculator
              </h2>
              <p className={styles.subtitle}>
                Estimate your due date and key gestational milestones based on your conception method and cycle dates.
              </p>

              <form onSubmit={calculateDueDate}>
                <div className={styles.field} style={{ marginBottom: "20px" }}>
                  <span className={styles.label}>Conception Method</span>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "10px" }}>
                    {METHODS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setConceptionMethod(m.id)}
                        style={{
                          padding: "10px 12px",
                          borderRadius: "8px",
                          border: conceptionMethod === m.id ? "1px solid #b85d6f" : "1px solid #e6ddd3",
                          background: conceptionMethod === m.id ? "#b85d6f" : "#ffffff",
                          color: conceptionMethod === m.id ? "#ffffff" : "#242124",
                          fontWeight: 600,
                          fontSize: "0.88rem",
                          cursor: "pointer",
                        }}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {conceptionMethod === "natural" && (
                  <div className={styles.formGrid}>
                    <div className={styles.field}>
                      <label htmlFor="dd-basis" className={styles.label}>Calculation Basis</label>
                      <select
                        id="dd-basis"
                        value={naturalMethod}
                        onChange={(e) => setNaturalMethod(e.target.value)}
                        className={styles.input}
                      >
                        <option value="lmp">Last Menstrual Period (LMP)</option>
                        <option value="conception">Conception Date</option>
                        <option value="ultrasound">Ultrasound Scan</option>
                      </select>
                    </div>
                    <div className={styles.field}>
                      <label htmlFor="dd-date" className={styles.label}>
                        {naturalMethod === "lmp" ? "First Day of Last Period" : naturalMethod === "conception" ? "Conception Date" : "Ultrasound Date"}
                      </label>
                      <input
                        id="dd-date"
                        type="date"
                        required
                        value={dateInput}
                        onChange={(e) => setDateInput(e.target.value)}
                        className={styles.input}
                      />
                    </div>
                    {naturalMethod === "ultrasound" && (
                      <>
                        <div className={styles.field}>
                          <label htmlFor="dd-usw" className={styles.label}>Gestational Weeks at Scan</label>
                          <input id="dd-usw" type="number" min="4" max="40" required value={usWeeks} onChange={(e) => setUsWeeks(e.target.value)} className={styles.input} placeholder="e.g., 8" />
                        </div>
                        <div className={styles.field}>
                          <label htmlFor="dd-usd" className={styles.label}>Days (0–6)</label>
                          <input id="dd-usd" type="number" min="0" max="6" value={usDays} onChange={(e) => setUsDays(e.target.value)} className={styles.input} placeholder="0" />
                        </div>
                      </>
                    )}
                  </div>
                )}

                {conceptionMethod === "iui" && (
                  <div className={styles.field} style={{ marginBottom: "18px" }}>
                    <label htmlFor="dd-iui" className={styles.label}>IUI Procedure Date</label>
                    <input id="dd-iui" type="date" required value={iuiDate} onChange={(e) => setIuiDate(e.target.value)} className={styles.input} style={{ maxWidth: "260px" }} />
                  </div>
                )}

                {conceptionMethod === "ivf" && (
                  <div className={styles.formGrid}>
                    <div className={styles.field}>
                      <label htmlFor="dd-ivf-type" className={styles.label}>Embryo Stage</label>
                      <select id="dd-ivf-type" value={ivfType} onChange={(e) => setIvfType(e.target.value)} className={styles.input}>
                        <option value="day5">Day 5 Blastocyst Transfer</option>
                        <option value="day3">Day 3 Embryo Transfer</option>
                      </select>
                    </div>
                    <div className={styles.field}>
                      <label htmlFor="dd-ivf-date" className={styles.label}>Transfer Date</label>
                      <input id="dd-ivf-date" type="date" required value={transferDate} onChange={(e) => setTransferDate(e.target.value)} className={styles.input} />
                    </div>
                  </div>
                )}

                <button type="submit" className={styles.primaryBtn}>
                  Calculate Due Date <ArrowRight size={16} aria-hidden="true" />
                </button>
              </form>
            </section>

            {results && (
              <section className={styles.card} aria-live="polite">
                <div className={styles.resultHeader}>
                  <div>
                    <span className={styles.resultTag} style={{ marginBottom: "10px", display: "inline-block" }}>
                      Week {results.currentWeeks} · {results.trimester}
                    </span>
                    <h2 className={styles.resultTitle}>
                      Estimated Due Date: {results.dueDate}
                    </h2>
                  </div>
                </div>

                <div className={styles.resultRows}>
                  <div className={styles.resultRow}>
                    <span className={styles.resultRowLabel} style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                      <Calendar size={15} color="#b85d6f" aria-hidden="true" /> Conception / Transfer Window
                    </span>
                    <span className={styles.resultRowVal}>{results.conceptionWindow}</span>
                  </div>
                  <div className={styles.resultRow}>
                    <span className={styles.resultRowLabel}>First Trimester End</span>
                    <span className={styles.resultRowVal}>{results.trimester1}</span>
                  </div>
                  <div className={styles.resultRow}>
                    <span className={styles.resultRowLabel}>Full Term Window</span>
                    <span className={styles.resultRowVal}>{results.arrivalWindow}</span>
                  </div>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", marginTop: "20px" }}>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your email for a printable timeline"
                    className={styles.input}
                    style={{ flex: "1 1 220px" }}
                  />
                  <button
                    type="button"
                    onClick={handleSendPdf}
                    disabled={isSending}
                    className={styles.secondaryBtn}
                  >
                    <Mail size={15} aria-hidden="true" />
                    <span>{isSending ? "Sending..." : "Email Pregnancy Timeline PDF"}</span>
                  </button>
                </div>
                {sendError && <p style={{ margin: "8px 0 0", fontSize: "0.84rem", color: "#913443" }}>{sendError}</p>}
                {sendSuccess && <p style={{ margin: "8px 0 0", fontSize: "0.84rem", color: "#395745", fontWeight: 600 }}>Timeline PDF sent to {email}.</p>}

                <div className={styles.noteBox}>
                  <strong>Medical Boundary:</strong> This due date estimate is for educational purposes only. Only about 4% of babies are born on their exact estimated due date; most arrive between 37 and 42 weeks. Always confirm your gestational age with your healthcare provider.
                </div>
              </section>
            )}

            <article className={editorial.article}>
              <section className={editorial.section}>
                <div className={editorial.sectionHeader}>
                  <CalendarDays size={20} className={editorial.sectionIcon} aria-hidden="true" />
                  <h2 className={editorial.h2}>How this calculator works</h2>
                </div>
                <p className={editorial.bodyP}>
                  The SORA Due Date Calculator supports three conception pathways so you can choose the date information you actually have:
                </p>
                <ul className={editorial.cleanList}>
                  <li>
                    <strong>Natural Conception — Last Menstrual Period (LMP):</strong> Adds 280 days (40 weeks) to the first day of your last period.
                  </li>
                  <li>
                    <strong>Natural Conception — Conception Date:</strong> Adds 266 days (38 weeks) to the date of conception.
                  </li>
                  <li>
                    <strong>Natural Conception — Ultrasound Scan:</strong> Uses your scan date alongside the gestational weeks and days recorded on that scan to project forward to 280 days.
                  </li>
                  <li>
                    <strong>IUI Procedure:</strong> Adds 266 days to your intrauterine insemination date.
                  </li>
                  <li>
                    <strong>IVF Transfer:</strong> Adds 263 days for a Day 3 embryo transfer or 261 days for a Day 5 blastocyst transfer.
                  </li>
                </ul>
                <p className={editorial.bodyP}>
                  Alongside the estimated due date, the results display your current gestational week and trimester, an estimated conception or transfer window, the end of the first trimester (Week 13), and an estimated arrival window (from 3 weeks before to 1 week after the due date). Optionally, you can request a printable PDF copy by email; calculations themselves run directly in your browser.
                </p>
                <div className={editorial.calloutNote}>
                  <strong>Important limit:</strong> The LMP option uses the standard 280-day formula and does not take a custom cycle length. This tool provides an educational estimate and cannot replace a clinical dating scan or medical assessment.
                </div>
              </section>

              <section className={editorial.section}>
                <div className={editorial.sectionHeader}>
                  <Clock size={20} className={editorial.sectionIcon} aria-hidden="true" />
                  <h2 className={editorial.h2}>How pregnancy is dated</h2>
                </div>
                <p className={editorial.bodyP}>
                  In obstetric care, pregnancy is measured in weeks and days of <strong>gestational age</strong>, starting from the first day of the last menstrual period rather than the day of fertilisation.
                </p>
                <p className={editorial.bodyP}>
                  That convention exists for a practical reason: most people remember when their last period began far more accurately than the exact day they ovulated or conceived. Because ovulation usually occurs around two weeks after a period starts in a 28-day cycle, gestational age is roughly two weeks ahead of the actual age of the embryo.
                </p>
              </section>

              <section className={editorial.section}>
                <div className={editorial.sectionHeader}>
                  <HeartPulse size={20} className={editorial.sectionIcon} aria-hidden="true" />
                  <h2 className={editorial.h2}>The 40-week convention</h2>
                </div>
                <p className={editorial.bodyP}>
                  According to guidance from the American College of Obstetricians and Gynecologists (ACOG) and the NHS, a pregnancy is conventionally estimated at <strong>280 days (40 weeks)</strong> from the first day of the last menstrual period, assuming a 28-day cycle with ovulation on day 14.
                </p>
                <div className={editorial.trimesterGrid} aria-label="Trimester overview">
                  <div className={editorial.trimesterBox}>
                    <div className={editorial.trimesterTitle}>First Trimester</div>
                    <div className={editorial.trimesterDesc}>Weeks 0 to 12: early organ development and dating scan window.</div>
                  </div>
                  <div className={editorial.trimesterBox}>
                    <div className={editorial.trimesterTitle}>Second Trimester</div>
                    <div className={editorial.trimesterDesc}>Weeks 13 to 26: fetal growth, anomaly scan, and first movements.</div>
                  </div>
                  <div className={editorial.trimesterBox}>
                    <div className={editorial.trimesterTitle}>Third Trimester</div>
                    <div className={editorial.trimesterDesc}>Weeks 27 to 40+: continued growth and preparation for birth.</div>
                  </div>
                </div>
                <p className={editorial.bodyP}>
                  A due date is never a guarantee of when labour will start. NHS guidance notes that only around 1 in 20 babies (roughly 4–5%) are born on their exact due date, and most healthy pregnancies deliver naturally anywhere between 37 and 42 weeks.
                </p>
              </section>

              <section className={editorial.section}>
                <div className={editorial.sectionHeader}>
                  <Activity size={20} className={editorial.sectionIcon} aria-hidden="true" />
                  <h2 className={editorial.h2}>Why due dates can change</h2>
                </div>
                <p className={editorial.bodyP}>
                  An initial estimate from your last period can shift once more clinical information is available. Common reasons include:
                </p>
                <ul className={editorial.cleanList}>
                  <li>
                    <strong>Cycle length differences:</strong> Cycles consistently longer or shorter than 28 days shift when ovulation occurred relative to your last period.
                  </li>
                  <li>
                    <strong>Irregular periods or PCOS:</strong> When cycles vary from month to month, ovulation may take place weeks later than day 14.
                  </li>
                  <li>
                    <strong>Uncertain ovulation or LMP recall:</strong> Light early pregnancy bleeding is sometimes mistaken for a period, or the exact LMP date may be uncertain.
                  </li>
                  <li>
                    <strong>Early ultrasound measurements:</strong> When an early scan differs from your LMP estimate beyond clinical thresholds, your care team updates the official due date.
                  </li>
                </ul>
              </section>

              <section className={editorial.section}>
                <div className={editorial.sectionHeader}>
                  <Stethoscope size={20} className={editorial.sectionIcon} aria-hidden="true" />
                  <h2 className={editorial.h2}>First-trimester ultrasound</h2>
                </div>
                <p className={editorial.bodyP}>
                  ACOG Committee Opinion No. 700 states that a first-trimester ultrasound is the most accurate method to establish or confirm gestational age. In early pregnancy—typically between 10 and 14 weeks in NHS antenatal care—a sonographer measures the baby from head to bottom, known as the <strong>crown-rump length (CRL)</strong>.
                </p>
                <p className={editorial.bodyP}>
                  World Health Organization (WHO) antenatal care guidelines also recommend one early ultrasound scan before 24 weeks of gestation to estimate gestational age accurately, identify multiple pregnancies, and reduce unnecessary inductions for post-term pregnancy. Once your clinician establishes an official due date from an early scan, that clinical date should guide your care rather than an online calculator.
                </p>
              </section>

              <section className={editorial.section}>
                <div className={editorial.sectionHeader}>
                  <Calendar size={20} className={editorial.sectionIcon} aria-hidden="true" />
                  <h2 className={editorial.h2}>What if I do not know my last period date?</h2>
                </div>
                <p className={editorial.bodyP}>
                  If you cannot recall the first day of your last period—or if your periods were irregular before you conceived—do not worry. If you already have an early ultrasound measurement, you can select <strong>Ultrasound Scan</strong> under Natural Conception above, or use a known conception, IUI, or IVF transfer date.
                </p>
                <p className={editorial.bodyP}>
                  If none of those dates are known, contact a midwife, GP, or obstetrician. According to ACOG guidance, when the last menstrual period is uncertain or unreliable, an early ultrasound examination is used to establish the due date directly.
                </p>
              </section>

              <section className={editorial.section}>
                <div className={editorial.sectionHeader}>
                  <Users size={20} className={editorial.sectionIcon} aria-hidden="true" />
                  <h2 className={editorial.h2}>Twins and multiple pregnancies</h2>
                </div>
                <p className={editorial.bodyP}>
                  Initial pregnancy dating—whether from your last period, an IVF transfer date, or a first-trimester scan—works the same way for twin and multiple pregnancies. However, carrying more than one baby changes how pregnancy care and delivery are planned.
                </p>
                <p className={editorial.bodyP}>
                  Multiple pregnancies often involve closer ultrasound monitoring and earlier birth—either spontaneously or through planned delivery—depending on whether babies share a placenta or amniotic sac and on maternal and fetal health. Your obstetric team will set individualised timing rather than aiming strictly for 40 weeks.
                </p>
              </section>

              <section className={editorial.section}>
                <div className={editorial.sectionHeader}>
                  <Stethoscope size={20} className={editorial.sectionIcon} aria-hidden="true" />
                  <h2 className={editorial.h2}>When to contact a healthcare professional</h2>
                </div>
                <p className={editorial.bodyP}>
                  Arrange an early antenatal appointment once you have a positive pregnancy test so your care team can confirm your dates, review any medications or medical conditions, and schedule your dating scan.
                </p>
                <p className={editorial.bodyP}>
                  Seek prompt medical advice at any stage of pregnancy if you experience vaginal bleeding, severe or persistent abdominal or pelvic pain, severe dizziness or fainting, persistent vomiting that prevents keeping fluids down, or—later in pregnancy—a noticeable change or reduction in your baby&rsquo;s movements.
                </p>
                <figure className={editorial.inlinePhoto}>
                  <Image
                    src="/doctors.jpg"
                    alt="Clinicians discussing antenatal care and ultrasound records in a consultation room"
                    width={760}
                    height={420}
                    className={editorial.inlinePhotoImg}
                  />
                  <figcaption className={editorial.inlinePhotoCaption}>
                    An early antenatal visit and dating ultrasound confirm your official due date and tailor care to your pregnancy.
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
                  <Link href="/tools/ovulation-calculator" className={editorial.relatedLink}>
                    Ovulation Calculator
                  </Link>
                  <Link href="/tools/period-calculator" className={editorial.relatedLink}>
                    Period Calculator
                  </Link>
                  <Link href="/fertility-assessment" className={editorial.relatedLink}>
                    Fertility Assessment
                  </Link>
                  <Link href="/pcos-assessment" className={editorial.relatedLink}>
                    PCOS Risk Assessment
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
                    American College of Obstetricians and Gynecologists (ACOG).{" "}
                    <a
                      href="https://www.acog.org/clinical/clinical-guidance/committee-opinion/articles/2017/05/methods-for-estimating-the-due-date"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Committee Opinion No. 700: Methods for Estimating the Due Date
                    </a>{" "}
                    (May 2017; reaffirmed 2022).
                  </li>
                  <li>
                    NHS.{" "}
                    <a
                      href="https://www.nhs.uk/pregnancy/finding-out/due-date-calculator/"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Your pregnancy due date and due date calculator
                    </a>
                    .
                  </li>
                  <li>
                    World Health Organization (WHO).{" "}
                    <a
                      href="https://www.who.int/publications/i/item/9789241549912"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      WHO recommendations on antenatal care for a positive pregnancy experience
                    </a>{" "}
                    (2016; early ultrasound recommendation reaffirmed 2022).
                  </li>
                </ul>
                <p className={editorial.bodyP} style={{ marginTop: "10px", fontSize: "0.84rem" }}>
                  Educational information only; SORA is not affiliated with or endorsed by ACOG, NHS, or WHO. Always confirm gestational age and clinical care plans with a qualified healthcare professional.
                </p>
              </aside>
            </article>
          </div>

          <aside className={styles.sidebar}>
            <div className={styles.sideCard}>
              <span className={styles.sideTitle}>Related Tools &amp; Support</span>
              <div className={styles.sideList}>
                <Link href="/tools/ovulation-calculator" className={styles.sideLink}>
                  <div>
                    <span className={styles.sideLinkName}>Ovulation Calculator</span>
                    <span className={styles.sideLinkDesc}>Cycle window &amp; luteal tracking</span>
                  </div>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
                <Link href="/tools/period-calculator" className={styles.sideLink}>
                  <div>
                    <span className={styles.sideLinkName}>Period Calculator</span>
                    <span className={styles.sideLinkDesc}>Predict upcoming menstrual dates</span>
                  </div>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
                <Link href="/my-journey" className={styles.sideLink}>
                  <div>
                    <span className={styles.sideLinkName}>My Journey</span>
                    <span className={styles.sideLinkDesc}>Organize appointments &amp; notes</span>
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
