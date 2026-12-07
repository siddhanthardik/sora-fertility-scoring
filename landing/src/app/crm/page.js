"use client";

import { useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  Filter,
  Heart,
  Loader2,
  Lock,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from "lucide-react";
import ClinicNavbar from "../components/ClinicNavbar";
import Footer from "../components/Footer";
import DemoModal from "../components/DemoModal";
import styles from "./page.module.css";

export default function CRMLanding() {
  const [isDemoModalOpen, setIsDemoModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    clinicName: "",
    email: "",
    phone: "",
    city: "",
    country: "",
    painPoint: "",
  });
  const [formStatus, setFormStatus] = useState("idle");
  const [formError, setFormError] = useState("");

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleInlineSubmit = async (e) => {
    e.preventDefault();
    setFormStatus("loading");
    setFormError("");
    try {
      const response = await fetch("/api/demo-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      if (!response.ok) {
        throw new Error("Failed to send request. Please try again.");
      }
      setFormStatus("success");
    } catch (err) {
      setFormError(err.message || "An unexpected error occurred.");
      setFormStatus("error");
    }
  };

  const scrollToSection = (id) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className={styles.container}>
      <DemoModal
        isOpen={isDemoModalOpen}
        onClose={() => setIsDemoModalOpen(false)}
      />

      <ClinicNavbar onBookDemo={() => setIsDemoModalOpen(true)} />

      <main>
        {/* HERO */}
        <section className={styles.heroSection}>
          <div className={styles.heroInner}>
            <div className={styles.heroContent}>
              <span className={styles.heroPill}>
                <Sparkles size={13} aria-hidden="true" /> Purpose-Built for Reproductive Medicine
              </span>
              <h1 className={styles.heroTitle}>
                Sora CRM — Complete Platform for Modern IVF Clinics
              </h1>
              <p className={styles.heroDesc}>
                Unify lead-to-billing workflows, clinical data, and patient self-service. Designed for clinical precision and patient comfort.
              </p>
              <div className={styles.heroActions}>
                <button
                  type="button"
                  onClick={() => setIsDemoModalOpen(true)}
                  className={styles.btnPrimary}
                >
                  Schedule a Demo <ArrowRight size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection("features")}
                  className={styles.btnSecondary}
                >
                  View Features
                </button>
              </div>
              <div className={styles.trustRow}>
                <span><ShieldCheck size={14} aria-hidden="true" /> HIPAA &amp; GDPR Ready</span>
                <span><ClipboardCheck size={14} aria-hidden="true" /> HL7 / FHIR Compatible</span>
                <span><Clock size={14} aria-hidden="true" /> Go Live in 14 Days</span>
              </div>
            </div>

            <div className={styles.heroVisual}>
              <div className={styles.workspaceCard}>
                <div className={styles.workspaceHeader}>
                  <span className={styles.workspaceTitle}>
                    <span className={styles.roseDot} /> Sora Clinic Workspace — Live Pipeline
                  </span>
                  <span className={styles.quarterBadge}>Q2 Active</span>
                </div>

                <div className={styles.kpiGrid}>
                  <div className={styles.kpiBox}>
                    <span className={styles.kpiLabel}>New Inquiries</span>
                    <strong className={styles.kpiValue}>148</strong>
                    <span className={styles.kpiMetaSage}>+18% this month</span>
                  </div>
                  <div className={styles.kpiBox}>
                    <span className={styles.kpiLabel}>Active IVF Cycles</span>
                    <strong className={styles.kpiValue}>64</strong>
                    <span className={styles.kpiMeta}>12 stimulations today</span>
                  </div>
                  <div className={styles.kpiBox}>
                    <span className={styles.kpiLabel}>Consult Conversion</span>
                    <strong className={`${styles.kpiValue} ${styles.kpiValueRose}`}>42.6%</strong>
                    <span className={styles.kpiMeta}>Avg. 3.2d response</span>
                  </div>
                </div>

                <div className={styles.pipelineHead}>
                  <span>Patient / Intake Stage</span>
                  <span>Assigned Coordinator</span>
                </div>

                <div className={styles.pipelineList}>
                  <div className={styles.pipelineRow}>
                    <div className={styles.pipelineUser}>
                      <span className={styles.avatar}>AM</span>
                      <div>
                        <div className={styles.patientName}>Amina Mansour</div>
                        <div className={styles.patientMeta}>Initial Fertility Consult · Referral</div>
                      </div>
                    </div>
                    <span className={styles.pillNeutral}>Labs Pending</span>
                  </div>
                  <div className={styles.pipelineRow}>
                    <div className={styles.pipelineUser}>
                      <span className={styles.avatar}>EK</span>
                      <div>
                        <div className={styles.patientName}>Elena &amp; David Kowalski</div>
                        <div className={styles.patientMeta}>IVF Cycle #2 · Day 6 Stimulation</div>
                      </div>
                    </div>
                    <span className={styles.pillSage}>Scan 09:30</span>
                  </div>
                  <div className={styles.pipelineRow}>
                    <div className={styles.pipelineUser}>
                      <span className={styles.avatar}>SR</span>
                      <div>
                        <div className={styles.patientName}>Sofia Rossi</div>
                        <div className={styles.patientMeta}>Egg Freezing · Consent Signed</div>
                      </div>
                    </div>
                    <span className={styles.pillRose}>Ready for Billing</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* PILLARS STRIP */}
        <section className={styles.pillarsSection}>
          <div className={styles.pillarsGrid}>
            <div className={styles.pillarItem}>
              <Filter size={18} className={styles.pillarIcon} aria-hidden="true" />
              <h3>Structured Lead Intake</h3>
              <p>Capture every web, WhatsApp, and physician referral inquiry in one unified queue with automated triage and zero dropped leads.</p>
            </div>
            <div className={styles.pillarItem}>
              <CalendarDays size={18} className={styles.pillarIcon} aria-hidden="true" />
              <h3>Coordinated Workflows</h3>
              <p>Synchronize physicians, embryologists, nurses, and financial counselors around a single real-time cycle timeline.</p>
            </div>
            <div className={styles.pillarItem}>
              <Heart size={18} className={styles.pillarIcon} aria-hidden="true" />
              <h3>Patient Engagement</h3>
              <p>Deliver calm, mobile-first cycle updates, medication reminders, and digital consents that reduce clinic phone volume.</p>
            </div>
          </div>
        </section>

        {/* FEATURES */}
        <section id="features" className={styles.featuresSection}>
          <div className={styles.featuresContainer}>
            {/* 01 / INQUIRY & FUNNEL */}
            <div className={styles.splitBlock}>
              <div className={styles.splitContent}>
                <span className={styles.eyebrow}>01 / Inquiry &amp; Funnel</span>
                <h2 className={styles.splitTitle}>Lead Management &amp; Inquiry Pipeline</h2>
                <p className={styles.splitDesc}>
                  Track every prospective patient from first inquiry to completed consultation. Understand which channels bring high-intent patients and ensure timely, empathetic follow-ups.
                </p>
                <ul className={styles.checkList}>
                  <li>
                    <CheckCircle2 size={16} aria-hidden="true" />
                    <span><strong>Funnel tracking:</strong> Visual stages from Inquiry, Triage, Consult Booked, to Active Cycle.</span>
                  </li>
                  <li>
                    <CheckCircle2 size={16} aria-hidden="true" />
                    <span><strong>Automated follow-ups:</strong> Gentle SMS, email, and WhatsApp nudges for incomplete intake forms.</span>
                  </li>
                  <li>
                    <CheckCircle2 size={16} aria-hidden="true" />
                    <span><strong>Inquiry attribution:</strong> Measure ROI across OB/GYN referrals, organic search, and campaigns.</span>
                  </li>
                </ul>
              </div>

              <div className={styles.cardPanel}>
                <div className={styles.cardPanelTop}>
                  <strong>Inquiry Attribution &amp; Conversion</strong>
                  <span>Last 30 Days</span>
                </div>
                <div className={styles.attributionGrid}>
                  <div className={styles.attrBox}>
                    <span className={styles.attrLabel}>Physician Referrals</span>
                    <strong className={styles.attrVal}>54 Leads</strong>
                    <span className={styles.attrPillSage}>61% Consult Rate</span>
                  </div>
                  <div className={styles.attrBox}>
                    <span className={styles.attrLabel}>Website &amp; SORA</span>
                    <strong className={styles.attrVal}>62 Leads</strong>
                    <span className={styles.attrPillRose}>38% Consult Rate</span>
                  </div>
                  <div className={styles.attrBox}>
                    <span className={styles.attrLabel}>WhatsApp Direct</span>
                    <strong className={styles.attrVal}>32 Leads</strong>
                    <span className={styles.attrPillNeutral}>44% Consult Rate</span>
                  </div>
                </div>
                <div className={styles.slaAlert}>
                  <div>
                    <div className={styles.slaTitle}>Follow-up SLA Alert</div>
                    <div className={styles.slaSub}>3 new inquiries awaiting coordinator response (&lt; 2 hrs)</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsDemoModalOpen(true)}
                    className={styles.btnSmallRose}
                  >
                    Assign Now
                  </button>
                </div>
              </div>
            </div>

            {/* 02 / CLINICAL PRECISION */}
            <div className={`${styles.splitBlock} ${styles.splitReverse}`}>
              <div className={styles.cardPanel}>
                <div className={styles.cardPanelTop}>
                  <div>
                    <strong>Stimulation Cycle #204 — Elena Kowalski</strong>
                    <div className={styles.cardPanelSub}>Antagonist Protocol · Dr. Maya Lin</div>
                  </div>
                  <span className={styles.quarterBadge}>Day 6 of 12</span>
                </div>
                <div className={styles.timelineList}>
                  <div className={styles.timelineRow}>
                    <span className={styles.dayBadgeDone}>Day 2</span>
                    <div className={styles.timelineText}>
                      <strong>Baseline Ultrasound &amp; Estradiol</strong>
                      <span>AFC: 14 · E2: 38 pg/mL · Cleared to start</span>
                    </div>
                    <CheckCircle2 size={16} className={styles.iconSage} aria-hidden="true" />
                  </div>
                  <div className={`${styles.timelineRow} ${styles.timelineRowActive}`}>
                    <span className={styles.dayBadgeActive}>Day 6</span>
                    <div className={styles.timelineText}>
                      <strong>Follicle Scan &amp; Bloodwork</strong>
                      <span>Lead follicle 13mm · Add Cetrotide 0.25mg</span>
                    </div>
                    <span className={styles.pillAmber}>In Progress</span>
                  </div>
                  <div className={styles.timelineRow}>
                    <span className={styles.dayBadge}>Day 10</span>
                    <div className={styles.timelineText}>
                      <strong>Trigger Shot Window &amp; Retrieval Prep</strong>
                      <span>Scheduled · Pre-op anesthesia clearance</span>
                    </div>
                    <Clock size={15} className={styles.iconMuted} aria-hidden="true" />
                  </div>
                </div>
              </div>

              <div className={styles.splitContent}>
                <span className={styles.eyebrow}>02 / Clinical Precision</span>
                <h2 className={styles.splitTitle}>Clinical Operations &amp; Cycle Timeline</h2>
                <p className={styles.splitDesc}>
                  Eliminate scattered spreadsheets and sticky notes. Manage every stimulation protocol, scan interval, and lab result in one structured clinical timeline.
                </p>
                <ul className={styles.checkList}>
                  <li>
                    <CheckCircle2 size={16} aria-hidden="true" />
                    <span><strong>Scan intervals:</strong> Automated scheduling for baseline, Day 6, and pre-trigger ultrasounds.</span>
                  </li>
                  <li>
                    <CheckCircle2 size={16} aria-hidden="true" />
                    <span><strong>Bloodwork tracking:</strong> Instant E2, LH, and P4 trend views alongside follicle measurements.</span>
                  </li>
                  <li>
                    <CheckCircle2 size={16} aria-hidden="true" />
                    <span><strong>Stimulation cycle coordination:</strong> One-click dosage adjustments synced directly to the patient app.</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* GOVERNANCE */}
        <section className={styles.governanceSection}>
          <div className={styles.sectionInner}>
            <span className={styles.eyebrow}>Financial &amp; Compliance Core</span>
            <h2 className={styles.sectionTitle}>Built for Clinic Governance</h2>
            <div className={styles.governanceGrid}>
              <div className={styles.governanceItem}>
                <FileText size={18} className={styles.pillarIcon} aria-hidden="true" />
                <h3>Billing Integration</h3>
                <p>Generate itemized IVF cycle packages, split-payment schedules, and insurance-ready invoices automatically from clinical milestones.</p>
              </div>
              <div className={styles.governanceItem}>
                <ClipboardCheck size={18} className={styles.pillarIcon} aria-hidden="true" />
                <h3>Audit-Ready Reporting</h3>
                <p>Exportable clinical outcome logs, SART/ESHRE-aligned cycle summaries, and immutable timestamps for every chart update.</p>
              </div>
              <div className={styles.governanceItem}>
                <Lock size={18} className={styles.pillarIcon} aria-hidden="true" />
                <h3>Role-Scoped Access Controls</h3>
                <p>Granular permissions separating front-desk intake, nursing, embryology, physicians, and billing teams.</p>
              </div>
            </div>
          </div>
        </section>

        {/* 03 / PATIENT EXPERIENCE */}
        <section className={styles.patientSection}>
          <div className={styles.splitBlock}>
            <div className={styles.splitContent}>
              <span className={styles.eyebrow}>03 / Patient Experience</span>
              <h2 className={styles.splitTitle}>A Calm, Guided Patient Portal</h2>
              <p className={styles.splitDesc}>
                Give patients clarity during an emotional journey. Every update from your clinical team appears in a serene, mobile-optimized companion experience.
              </p>
              <div className={styles.portalFeatureList}>
                <div className={styles.portalFeatureCard}>
                  <Smartphone size={17} className={styles.pillarIcon} aria-hidden="true" />
                  <div>
                    <strong>Mobile-optimized cycle status</strong>
                    <span>Clear daily view of upcoming scans, lab results, and next steps.</span>
                  </div>
                </div>
                <div className={styles.portalFeatureCard}>
                  <FileText size={17} className={styles.pillarIcon} aria-hidden="true" />
                  <div>
                    <strong>Digital consent &amp; documents</strong>
                    <span>Secure e-signatures for IVF, ICSI, and PGT-A consents from home.</span>
                  </div>
                </div>
                <div className={styles.portalFeatureCard}>
                  <Clock size={17} className={styles.pillarIcon} aria-hidden="true" />
                  <div>
                    <strong>Medication reminders</strong>
                    <span>Timely push and WhatsApp alerts for evening injections and trigger shots.</span>
                  </div>
                </div>
              </div>
            </div>

            <div className={styles.portalMockCard}>
              <div className={styles.portalMockTop}>
                <strong className={styles.portalMockBrand}>SORA</strong>
                <span className={styles.quarterBadge}>Cycle Day 6</span>
              </div>
              <div className={styles.portalGreeting}>
                <span>Good evening, Elena</span>
                <strong>Tonight&apos;s Protocol</strong>
                <small>20:00 — Gonal-F 225 IU + Cetrotide 0.25mg</small>
              </div>
              <div className={styles.portalItem}>
                <div>
                  <strong>Next Ultrasound</strong>
                  <span>Tomorrow, 09:30 AM · Room 3</span>
                </div>
                <span className={styles.chevron}>›</span>
              </div>
              <div className={styles.portalItem}>
                <div>
                  <strong>Consent Forms</strong>
                  <span>2 of 2 Signed</span>
                </div>
                <span className={styles.pillSage}>Complete</span>
              </div>
            </div>
          </div>
        </section>

        {/* INLINE DEMO FORM */}
        <section id="demo-form" className={styles.demoFormSection}>
          <div className={styles.demoFormCard}>
            <span className={styles.eyebrow}>Get Started</span>
            <h2 className={styles.demoFormTitle}>Book a Clinic Demo</h2>
            <p className={styles.demoFormDesc}>
              See how Sora CRM streamlines your clinic&apos;s intake, cycle coordination, and patient experience in a personalized 25-minute walkthrough.
            </p>

            {formStatus === "success" ? (
              <div className={styles.formSuccess}>
                <Check size={28} />
                <h3>Demo Request Received</h3>
                <p>
                  Thank you, {formData.name || "doctor"}. Our clinic partnerships team will reach out shortly to schedule your walkthrough.
                </p>
              </div>
            ) : (
              <form onSubmit={handleInlineSubmit} className={styles.demoForm}>
                <div className={styles.formGrid}>
                  <div className={styles.formField}>
                    <label htmlFor="crm-name">Full Name *</label>
                    <input
                      id="crm-name"
                      name="name"
                      required
                      value={formData.name}
                      onChange={handleChange}
                      placeholder="Dr. Maya Lin"
                    />
                  </div>
                  <div className={styles.formField}>
                    <label htmlFor="crm-clinic">Clinic Name *</label>
                    <input
                      id="crm-clinic"
                      name="clinicName"
                      required
                      value={formData.clinicName}
                      onChange={handleChange}
                      placeholder="Serenity Fertility Center"
                    />
                  </div>
                  <div className={styles.formField}>
                    <label htmlFor="crm-email">Work Email *</label>
                    <input
                      id="crm-email"
                      name="email"
                      type="email"
                      required
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="maya@serenityivf.com"
                    />
                  </div>
                  <div className={styles.formField}>
                    <label htmlFor="crm-phone">WhatsApp / Phone *</label>
                    <input
                      id="crm-phone"
                      name="phone"
                      type="tel"
                      required
                      value={formData.phone}
                      onChange={handleChange}
                      placeholder="+1 (555) 234-5678"
                    />
                  </div>
                  <div className={styles.formField}>
                    <label htmlFor="crm-city">City</label>
                    <input
                      id="crm-city"
                      name="city"
                      value={formData.city}
                      onChange={handleChange}
                      placeholder="London"
                    />
                  </div>
                  <div className={styles.formField}>
                    <label htmlFor="crm-country">Country</label>
                    <input
                      id="crm-country"
                      name="country"
                      value={formData.country}
                      onChange={handleChange}
                      placeholder="United Kingdom"
                    />
                  </div>
                  <div className={`${styles.formField} ${styles.fullWidth}`}>
                    <label htmlFor="crm-challenge">Biggest Clinic Challenge</label>
                    <textarea
                      id="crm-challenge"
                      name="painPoint"
                      rows={3}
                      value={formData.painPoint}
                      onChange={handleChange}
                      placeholder="e.g., Lead follow-up delays, fragmented cycle spreadsheets, or patient portal adoption..."
                    />
                  </div>
                </div>

                {formStatus === "error" && (
                  <p className={styles.formError}>{formError}</p>
                )}

                <button
                  type="submit"
                  disabled={formStatus === "loading"}
                  className={styles.btnPrimary}
                >
                  {formStatus === "loading" ? (
                    <>Sending Request <Loader2 size={16} className="spin" /></>
                  ) : (
                    <>Request Clinic Demo <ArrowRight size={16} aria-hidden="true" /></>
                  )}
                </button>
              </form>
            )}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
