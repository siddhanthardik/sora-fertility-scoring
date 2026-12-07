"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  CalendarDays,
  ChevronRight,
  Clock,
  Download,
  HeartPulse,
  HelpCircle,
  Mail,
  ShieldAlert,
  Snowflake,
  Stethoscope,
  TestTube,
} from "lucide-react";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import AdsterraAd from "../../components/AdsterraAd";
import { trackEvent } from "../../../lib/analytics";
import { evaluateEggFreezingPlan } from "../../../lib/eggFreezing";
import styles from "../toolEditorial.module.css";
import editorial from "./editorial.module.css";

const TIMELINE_OPTIONS = [
  { value: "Within 2 years", label: "Within 2 years" },
  { value: "2–5 years", label: "2–5 years" },
  { value: "5+ years / Unsure", label: "5+ years / Unsure" },
];

const FAQS = [
  {
    q: "What is the best age to freeze my eggs?",
    a: "There is no single right age for everyone, though HFEA and ASRM evidence shows that eggs frozen at a younger age—particularly before age 35—generally have higher survival, fertilisation, and live-birth rates than eggs frozen in the late 30s or 40s. The practical decision balances biological timing with your personal circumstances.",
  },
  {
    q: "Does freezing my eggs guarantee a baby later?",
    a: "No. Both ASRM and HFEA emphasise that egg freezing is not a guarantee or an insurance policy. Some eggs may not survive thawing, some may not fertilise or develop into viable embryos, and not every embryo transfer results in a live birth.",
  },
  {
    q: "How long does one egg freezing cycle take?",
    a: "From starting ovarian stimulation injections to the egg retrieval procedure typically takes around two to three weeks, following initial consultation, blood tests, and baseline ultrasound checks.",
  },
  {
    q: "Is the egg retrieval procedure painful?",
    a: "Egg retrieval is performed as a minor day procedure under sedation or light anaesthetic, so you should not feel pain during the collection itself. Mild cramping, bloating, or pelvic soreness for a few days afterward is common.",
  },
  {
    q: "What do AMH and antral follicle count (AFC) actually tell me?",
    a: "AMH (a blood test) and AFC (an ultrasound count of small resting follicles) help fertility specialists estimate how your ovaries may respond to stimulation medication and how many eggs might be retrieved in a cycle. Neither test measures egg quality or independently predicts whether you can conceive naturally.",
  },
  {
    q: "How many eggs do I need to freeze?",
    a: "There is no universal number. How many eggs a clinician suggests aiming for depends on your age at freezing, your ovarian reserve, whether more than one cycle is practical, and how many children you hope to have.",
  },
  {
    q: "Will I need more than one cycle of egg freezing?",
    a: "Possibly. Some people retrieve a number of mature eggs they feel comfortable with in one cycle, while others—especially if ovarian reserve is lower or if freezing at an older age—discuss whether a second cycle makes sense.",
  },
  {
    q: "Can I freeze my eggs if I have PCOS?",
    a: "Yes. People with PCOS often have a higher antral follicle count and AMH level, which can mean a strong response to stimulation—but it also requires careful medication dosing and monitoring to reduce the risk of ovarian hyperstimulation syndrome (OHSS).",
  },
  {
    q: "How long can frozen eggs be stored?",
    a: "Modern vitrification preserves eggs in liquid nitrogen without deterioration over time. Legal storage limits and consent renewal rules vary by country and clinic—for example, UK regulations allow storage for up to 55 years with written consent renewed every 10 years.",
  },
  {
    q: "What happens when I am ready to use my frozen eggs?",
    a: "The eggs are warmed in the laboratory, and surviving mature eggs are usually fertilised using intracytoplasmic sperm injection (ICSI) to create embryos, which are then cultured and transferred into the uterus—or tested if clinically indicated.",
  },
  {
    q: "Are there health risks to babies born from frozen eggs?",
    a: "Current ASRM and ESHRE evidence indicates that obstetric and neonatal outcomes—such as birth weight, gestational age, and congenital anomaly rates—for pregnancies from vitrified oocytes are comparable to those from fresh IVF/ICSI cycles.",
  },
  {
    q: "Why are thawing and future IVF costs separate from freezing costs?",
    a: "Initial clinic fees usually cover stimulation monitoring, retrieval, and freezing, while annual storage is billed separately each year. Thawing, ICSI fertilisation, embryo culture, and embryo transfer happen later if and when you return to use the eggs.",
  },
  {
    q: "What if I freeze my eggs and end up conceiving naturally later?",
    a: "That happens often—HFEA notes that a large proportion of people who freeze eggs never return to use them. Before starting, it helps to ask your clinic about future options for stored eggs if you no longer need them.",
  },
];

export default function EggFreezingPlanner() {
  const [age, setAge] = useState(32);
  const [timeline, setTimeline] = useState("2–5 years");
  const [amh, setAmh] = useState("");
  const [pcos, setPcos] = useState("no");
  const [earlyMenopause, setEarlyMenopause] = useState("no");
  const [surgery, setSurgery] = useState("no");

  const [results, setResults] = useState(null);
  const [email, setEmail] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [sendSuccess, setSendSuccess] = useState(false);
  const [hasTrackedStart, setHasTrackedStart] = useState(false);
  const resultsRef = useRef(null);

  useEffect(() => {
    trackEvent({ event: "tool_viewed", tool: "egg_freezing_planner" });
  }, []);

  const trackStart = () => {
    if (!hasTrackedStart) {
      trackEvent({ event: "tool_started", tool: "egg_freezing_planner" });
      setHasTrackedStart(true);
    }
  };

  const handleCalculate = (e) => {
    e.preventDefault();
    const evaluated = evaluateEggFreezingPlan({
      age,
      timeline,
      amh,
      pcos,
      earlyMenopause,
      surgery,
    });

    setResults(evaluated);
    setSendSuccess(false);
    trackEvent({ event: "tool_completed", tool: "egg_freezing_planner" });

    setTimeout(() => {
      resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 80);
  };

  const handleSendPdf = async () => {
    if (!email || !results) return;
    setIsSending(true);
    try {
      const res = await fetch("/api/tools/egg-freezing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ results, email }),
      });
      if (res.ok) setSendSuccess(true);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSending(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!results) return;
    setIsSending(true);
    try {
      const res = await fetch("/api/tools/egg-freezing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ results }),
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "SORA_Egg_Freezing_Planner.pdf";
        document.body.appendChild(a);
        a.click();
        a.remove();
        trackEvent({ event: "report_downloaded", tool: "egg_freezing_planner" });
      }
    } catch (err) {
      console.error(err);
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
          <span className={styles.breadcrumbCurrent}>Egg Freezing Planner</span>
        </nav>

        <section className={editorial.introGrid} aria-label="Egg freezing planner introduction">
          <div>
            <span className={editorial.eyebrow}>Egg Freezing Planner</span>
            <h1 className={editorial.h1}>Thinking about freezing your eggs? Start with a clearer plan.</h1>
            <p className={editorial.leadText}>
              Egg freezing (oocyte cryopreservation) involves collecting and rapidly freezing unfertilised eggs so they can be stored for potential future fertility treatment. People consider it for medical reasons—such as before cancer treatment or ovarian surgery—or to keep options open when family building feels further away.
            </p>
            <p className={editorial.leadText}>
              It is not something everyone needs, and it does not guarantee a future pregnancy. This planner helps you organise your age, timeline, and clinical context so a conversation with a fertility specialist feels clearer and less rushed.
            </p>
          </div>
          <div className={editorial.heroImageWrap}>
            <Image
              src="/egg-freezing-hero.jpg"
              alt="Woman sitting calmly at a sunlit desk with a notebook and tea"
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
              aria-label="Egg freezing planning tool"
            >
              <span className={styles.eyebrowPill}>
                <Snowflake size={14} aria-hidden="true" /> Fertility Preservation Planner
              </span>
              <h2 className={styles.title} style={{ fontSize: "1.5rem" }}>
                Egg Freezing Planner
              </h2>
              <p className={styles.subtitle}>
                Organize your age, family-building timeline, and clinical history to frame a focused conversation with a reproductive specialist — without quoting guaranteed success rates.
              </p>

              <form onSubmit={handleCalculate}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.82rem", fontWeight: 600, color: "#242124", paddingBottom: "8px", borderBottom: "1px solid #f4efe8", marginBottom: "16px" }}>
                  <span>01 · Age &amp; Timeline</span>
                  <span style={{ color: "#7d7678", fontWeight: 500 }}>Required</span>
                </div>

                <div className={styles.field} style={{ marginBottom: "18px" }}>
                  <label htmlFor="ef-age" className={styles.label}>Current Age (years)</label>
                  <input
                    id="ef-age"
                    type="number"
                    min="18"
                    max="48"
                    required
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    className={styles.input}
                    style={{ maxWidth: "220px" }}
                  />
                </div>

                <div className={styles.field} style={{ marginBottom: "24px" }}>
                  <span className={styles.label}>Family-Building Timeline</span>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "10px" }}>
                    {TIMELINE_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setTimeline(opt.value)}
                        style={{
                          padding: "10px 12px",
                          borderRadius: "8px",
                          border: timeline === opt.value ? "1px solid #b85d6f" : "1px solid #e6ddd3",
                          background: timeline === opt.value ? "#f8ecee" : "#ffffff",
                          color: timeline === opt.value ? "#b85d6f" : "#242124",
                          fontWeight: timeline === opt.value ? 600 : 500,
                          fontSize: "0.88rem",
                          cursor: "pointer",
                        }}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.82rem", fontWeight: 600, color: "#242124", paddingBottom: "8px", borderBottom: "1px solid #f4efe8", marginBottom: "16px" }}>
                  <span>02 · Clinical Context</span>
                  <span style={{ color: "#7d7678", fontWeight: 500 }}>Optional</span>
                </div>

                <div className={styles.field} style={{ marginBottom: "18px" }}>
                  <label htmlFor="ef-amh" className={styles.label}>Known AMH Level (ng/mL, optional)</label>
                  <input
                    id="ef-amh"
                    type="number"
                    step="0.1"
                    min="0"
                    placeholder="e.g., 2.4"
                    value={amh}
                    onChange={(e) => setAmh(e.target.value)}
                    className={styles.input}
                    style={{ maxWidth: "220px" }}
                  />
                </div>

                {[
                  { label: "PCOS Diagnosis", value: pcos, setter: setPcos },
                  { label: "Family History of Early Menopause", value: earlyMenopause, setter: setEarlyMenopause },
                  { label: "Prior Ovarian Surgery or Cancer Treatment", value: surgery, setter: setSurgery },
                ].map((row) => (
                  <div key={row.label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", padding: "10px 0", borderBottom: "1px solid #f4efe8" }}>
                    <span style={{ fontSize: "0.9rem", color: "#242124" }}>{row.label}</span>
                    <div style={{ display: "flex", gap: "6px", flexShrink: 0 }}>
                      {["yes", "no"].map((ans) => (
                        <button
                          key={ans}
                          type="button"
                          onClick={() => row.setter(ans)}
                          style={{
                            padding: "5px 12px",
                            borderRadius: "6px",
                            border: row.value === ans ? "1px solid #b85d6f" : "1px solid #e6ddd3",
                            background: row.value === ans ? "#f8ecee" : "#ffffff",
                            color: row.value === ans ? "#b85d6f" : "#5c5658",
                            fontSize: "0.82rem",
                            fontWeight: 600,
                            cursor: "pointer",
                            textTransform: "capitalize",
                          }}
                        >
                          {ans}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}

                <div style={{ marginTop: "22px" }}>
                  <button type="submit" className={styles.primaryBtn}>
                    View Planning Stage Summary <ArrowRight size={16} aria-hidden="true" />
                  </button>
                </div>
              </form>
            </section>

            {results && (
              <section ref={resultsRef} className={styles.card} aria-live="polite">
                <div className={styles.resultHeader}>
                  <div>
                    <span style={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "#7d7678", display: "block", marginBottom: "4px" }}>
                      Educational Planning Summary
                    </span>
                    <h2 className={styles.resultTitle}>{results.category}</h2>
                  </div>
                  <span className={styles.resultTag}>{results.tag}</span>
                </div>

                <p className={styles.subtitle} style={{ marginBottom: "20px" }}>
                  {results.categoryDesc}
                </p>

                <div style={{ background: "#faf7f2", border: "1px solid #e6ddd3", borderRadius: "10px", padding: "18px", marginBottom: "16px" }}>
                  <strong style={{ display: "block", fontSize: "0.92rem", marginBottom: "4px" }}>
                    Download or Email PDF Summary
                  </strong>
                  <p style={{ fontSize: "0.84rem", color: "#5c5658", margin: "0 0 12px" }}>
                    Receive a structured, printer-friendly summary of your inputs and suggested specialist questions.
                  </p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className={styles.input}
                      style={{ flex: "1 1 200px" }}
                    />
                    <button
                      type="button"
                      onClick={handleSendPdf}
                      disabled={isSending || !email}
                      className={styles.primaryBtn}
                      style={{ marginTop: 0 }}
                    >
                      <Mail size={15} aria-hidden="true" />
                      <span>{isSending ? "Sending..." : "Send PDF Summary"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadPdf}
                      disabled={isSending}
                      className={styles.secondaryBtn}
                    >
                      <Download size={15} aria-hidden="true" />
                      <span>Download PDF</span>
                    </button>
                  </div>
                  {sendSuccess && (
                    <p style={{ margin: "10px 0 0", fontSize: "0.84rem", color: "#395745", fontWeight: 600 }}>
                      Your PDF summary has been sent to {email}.
                    </p>
                  )}
                </div>

                <div className={styles.noteBox}>
                  <strong>Medical Boundary:</strong> This is an educational planning aid, not a medical assessment, clinical prognosis, or personalised medical recommendation. Ovarian reserve tests such as AMH (ng/mL) and antral follicle count help clinicians assess expected response to ovarian stimulation, but cannot independently establish natural fertility or guarantee future pregnancy.
                </div>
              </section>
            )}

            <article className={editorial.article}>
              <section className={editorial.section}>
                <div className={editorial.sectionHeader}>
                  <CalendarDays size={20} className={editorial.sectionIcon} aria-hidden="true" />
                  <h2 className={editorial.h2}>How this planner works</h2>
                </div>
                <p className={editorial.bodyP}>
                  The planner takes your current age (18–48) and your general family-building timeline, along with optional clinical context if you have it: a known AMH level, a PCOS diagnosis, a family history of early menopause, or prior ovarian surgery or cancer treatment.
                </p>
                <p className={editorial.bodyP}>
                  Using those inputs, it groups your situation into an educational planning summary—without making a clinical prognosis or medical recommendation—and lets you download or email a PDF summary of your notes.
                </p>
                <div className={editorial.calloutNote}>
                  <strong>What it does not do:</strong> This tool does not estimate how many eggs you would retrieve, predict embryo quality or live-birth probabilities, or provide clinic pricing quotations.
                </div>
              </section>

              <section className={editorial.section}>
                <div className={editorial.sectionHeader}>
                  <Snowflake size={20} className={editorial.sectionIcon} aria-hidden="true" />
                  <h2 className={editorial.h2}>What happens during egg freezing</h2>
                </div>
                <p className={editorial.bodyP}>
                  A typical egg freezing cycle mirrors the first half of IVF and usually spans about two to three weeks from starting stimulation medication to collection:
                </p>
                <div className={editorial.processGrid} aria-label="Egg freezing process steps">
                  <div className={editorial.processStep}>
                    <div className={editorial.stepTitle}>1. Ovarian Stimulation</div>
                    <div className={editorial.stepDesc}>
                      Daily hormone injections over roughly 8–14 days encourage multiple follicles to mature at once.
                    </div>
                  </div>
                  <div className={editorial.processStep}>
                    <div className={editorial.stepTitle}>2. Monitoring</div>
                    <div className={editorial.stepDesc}>
                      Short clinic visits for transvaginal ultrasound scans and blood tests track follicle growth and adjust doses.
                    </div>
                  </div>
                  <div className={editorial.processStep}>
                    <div className={editorial.stepTitle}>3. Egg Retrieval</div>
                    <div className={editorial.stepDesc}>
                      A minor day procedure under sedation uses ultrasound guidance to collect fluid from mature follicles.
                    </div>
                  </div>
                  <div className={editorial.processStep}>
                    <div className={editorial.stepTitle}>4. Vitrification</div>
                    <div className={editorial.stepDesc}>
                      Mature eggs are rapidly cooled to sub-zero temperatures and stored in liquid nitrogen tanks.
                    </div>
                  </div>
                </div>
              </section>

              <section className={editorial.section}>
                <div className={editorial.sectionHeader}>
                  <Clock size={20} className={editorial.sectionIcon} aria-hidden="true" />
                  <h2 className={editorial.h2}>Age and egg freezing</h2>
                </div>
                <p className={editorial.bodyP}>
                  Both ASRM and HFEA highlight that the single most important factor in egg freezing outcomes is your age at the time the eggs are frozen—not your age when you later return to use them. As age increases, both the number of remaining eggs and the proportion that are chromosomally normal gradually decline.
                </p>
                <p className={editorial.bodyP}>
                  It helps to separate three different kinds of information when reading about age: population-level evidence on eggs frozen in a given age band (for example, higher live-birth rates per cycle for eggs frozen under 35 compared with later 30s or 40s), rough estimates of how many eggs might be needed for a chance at a future birth, and your own individual clinical prognosis. No age guarantees a future baby, and ASRM explicitly notes that current long-term outcome data for planned egg freezing cohorts remain limited because many people have not yet returned to thaw their eggs.
                </p>
              </section>

              <section className={editorial.section}>
                <div className={editorial.sectionHeader}>
                  <TestTube size={20} className={editorial.sectionIcon} aria-hidden="true" />
                  <h2 className={editorial.h2}>Ovarian reserve: AMH and antral follicle count</h2>
                </div>
                <p className={editorial.bodyP}>
                  Before starting a cycle, clinics commonly check two ovarian reserve markers: <strong>anti-Müllerian hormone (AMH)</strong> via a blood test and <strong>antral follicle count (AFC)</strong> via a pelvic ultrasound. Together, they help your specialist estimate how your ovaries are likely to respond to stimulation medication and how many eggs might be collected in one cycle.
                </p>
                <p className={editorial.bodyP}>
                  What these tests cannot do is just as important: neither AMH nor AFC measures egg quality, and neither test independently predicts whether you can conceive naturally. A lower AMH does not mean natural pregnancy is impossible, and a higher AMH does not remove age-related changes in egg quality.
                </p>
              </section>

              <section className={editorial.section}>
                <div className={editorial.sectionHeader}>
                  <Activity size={20} className={editorial.sectionIcon} aria-hidden="true" />
                  <h2 className={editorial.h2}>How many eggs might be needed</h2>
                </div>
                <p className={editorial.bodyP}>
                  There is no single target number of eggs that works for everyone. Because some eggs do not survive warming, some do not fertilise, and not every embryo develops or implants, fertility specialists usually discuss a broad target range rather than a fixed guarantee.
                </p>
                <p className={editorial.bodyP}>
                  Any estimate depends on your age when the eggs are frozen, your ovarian reserve, your medical history, and how many children you hope to have—which is why some people consider more than one retrieval cycle while others stop after one. Treat online summaries as orientation only, not as a clinical prescription.
                </p>
              </section>

              <section className={editorial.section}>
                <div className={editorial.sectionHeader}>
                  <HeartPulse size={20} className={editorial.sectionIcon} aria-hidden="true" />
                  <h2 className={editorial.h2}>What happens when frozen eggs are used</h2>
                </div>
                <p className={editorial.bodyP}>
                  When you decide to use stored eggs—whether months or years later—the eggs are thawed in the embryology laboratory. Because freezing can toughen the egg&rsquo;s outer shell (the zona pellucida), clinics typically fertilise surviving mature eggs using <strong>intracytoplasmic sperm injection (ICSI)</strong>, where a single sperm is injected directly into each egg.
                </p>
                <p className={editorial.bodyP}>
                  Fertilised eggs are cultured for several days to monitor embryo development. An embryo is then transferred into the uterus, and any additional viable embryos may be frozen for future attempts. Before starting, it is also worth asking how your clinic handles storage consent renewals and unused eggs.
                </p>
              </section>

              <section className={editorial.section}>
                <div className={editorial.sectionHeader}>
                  <CalendarDays size={20} className={editorial.sectionIcon} aria-hidden="true" />
                  <h2 className={editorial.h2}>Costs and practical planning</h2>
                </div>
                <p className={editorial.bodyP}>
                  Egg freezing involves both upfront and ongoing costs, and clinics structure packages differently. When comparing clinics, ask for an itemised breakdown covering:
                </p>
                <ul className={editorial.cleanList}>
                  <li>Initial specialist consultation, infectious disease screening, AMH bloodwork, and baseline ultrasound.</li>
                  <li>Ovarian stimulation and trigger medications (often billed separately from clinic cycle fees).</li>
                  <li>Monitoring scans, blood tests, egg retrieval procedure, anaesthesia, and laboratory vitrification.</li>
                  <li>Ongoing annual storage fees and consent renewal administration.</li>
                  <li>Future thawing, ICSI fertilisation, embryo culture, and embryo transfer fees when you return to use the eggs.</li>
                </ul>
                <p className={editorial.bodyP}>
                  This planner does not generate clinic price quotes; always request a written fee schedule directly from the clinic you are considering.
                </p>
              </section>

              <section className={editorial.section}>
                <div className={editorial.sectionHeader}>
                  <ShieldAlert size={20} className={editorial.sectionIcon} aria-hidden="true" />
                  <h2 className={editorial.h2}>Limitations and risks</h2>
                </div>
                <p className={editorial.bodyP}>
                  A realistic decision weighs both potential benefits and real trade-offs. Hormone injections can cause bloating, mood changes, injection-site discomfort, and—less commonly—ovarian hyperstimulation syndrome (OHSS), which clinics monitor closely to prevent or manage.
                </p>
                <p className={editorial.bodyP}>
                  Egg retrieval is a minor surgical procedure carrying small risks of bleeding, infection, or discomfort afterward. There is also the emotional and financial possibility that a cycle yields fewer mature eggs than hoped, that a cycle is cancelled, or that thawed eggs later fail to produce a live birth. At the same time, HFEA notes that many people who freeze eggs never need to use them.
                </p>
              </section>

              <section className={editorial.section}>
                <div className={editorial.sectionHeader}>
                  <Stethoscope size={20} className={editorial.sectionIcon} aria-hidden="true" />
                  <h2 className={editorial.h2}>Questions to ask a fertility specialist</h2>
                </div>
                <ul className={editorial.cleanList}>
                  <li>Based on my age, AMH, and antral follicle count, what range of mature eggs might I realistically expect from one cycle?</li>
                  <li>What are your clinic&rsquo;s egg survival rates after vitrification and warming, and how many thawed-egg cycles has your lab performed?</li>
                  <li>Are stimulation medications, anaesthesia, blood tests, and the first year of storage included in your quoted cycle fee?</li>
                  <li>What are the annual storage fees, legal storage limits, and options if I later decide not to use my stored eggs?</li>
                  <li>How do you monitor and adjust dosing to lower the risk of OHSS, especially if I have PCOS or high ovarian reserve?</li>
                </ul>
                <figure className={editorial.inlinePhoto}>
                  <Image
                    src="/doctors.jpg"
                    alt="Fertility specialists reviewing clinical records in a consultation room"
                    width={760}
                    height={420}
                    className={editorial.inlinePhotoImg}
                  />
                  <figcaption className={editorial.inlinePhotoCaption}>
                    Bringing your baseline questions to a consultation helps you compare realistic expectations, risks, and itemised costs.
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
                  <Link href="/tools/ovulation-calculator" className={editorial.relatedLink}>
                    Ovulation Calculator
                  </Link>
                  <Link href="/tools/period-calculator" className={editorial.relatedLink}>
                    Period Calculator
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
                    American Society for Reproductive Medicine (ASRM).{" "}
                    <a
                      href="https://www.asrm.org/practice-guidance/practice-committee-documents/evidence-based-outcomes-after-oocyte-cryopreservation-for-donor-oocyte-in-vitro-fertilization-and-planned-oocyte-cryopreservation-a-guideline-2021/"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Evidence-based outcomes after oocyte cryopreservation for donor oocyte in vitro fertilization and planned oocyte cryopreservation: a guideline
                    </a>{" "}
                    (2021).
                  </li>
                  <li>
                    Human Fertilisation and Embryology Authority (HFEA).{" "}
                    <a
                      href="https://www.hfea.gov.uk/treatments/fertility-preservation/egg-freezing/"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Egg freezing: process, success rates and storage rules
                    </a>
                    .
                  </li>
                  <li>
                    European Society of Human Reproduction and Embryology (ESHRE).{" "}
                    <a
                      href="https://www.eshre.eu/Guidelines-and-Legal/Guidelines/Female-Fertility-Preservation"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Guideline on Female Fertility Preservation
                    </a>
                    .
                  </li>
                </ul>
                <p className={editorial.bodyP} style={{ marginTop: "10px", fontSize: "0.84rem" }}>
                  Educational information only; SORA is not affiliated with or endorsed by ASRM, HFEA, or ESHRE. Always consult a qualified fertility specialist for personal medical advice.
                </p>
              </aside>
            </article>
          </div>

          <aside className={styles.sidebar}>
            <div className={styles.sideCard}>
              <span className={styles.sideTitle}>Related SORA Tools</span>
              <div className={styles.sideList}>
                <Link href="/fertility-assessment" className={styles.sideLink}>
                  <div>
                    <span className={styles.sideLinkName}>Fertility Assessment</span>
                    <span className={styles.sideLinkDesc}>Holistic baseline readiness check</span>
                  </div>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
                <Link href="/tools/ovulation-calculator" className={styles.sideLink}>
                  <div>
                    <span className={styles.sideLinkName}>Ovulation Calculator</span>
                    <span className={styles.sideLinkDesc}>Cycle window &amp; luteal tracking</span>
                  </div>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
                <Link href="/pcos-assessment" className={styles.sideLink}>
                  <div>
                    <span className={styles.sideLinkName}>PCOS Assessment</span>
                    <span className={styles.sideLinkDesc}>Screen irregular cycle patterns</span>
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
