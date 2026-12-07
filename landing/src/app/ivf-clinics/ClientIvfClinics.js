"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import ClinicNavbar from "../components/ClinicNavbar";
import DemoModal from "../components/DemoModal";
import styles from "./page.module.css";

const CAPABILITIES = [
  {
    num: "01",
    title: "Clinic Lead Management",
    description:
      "Capture, organise, and track prospective patients from initial inquiry through consultation booking with clear ownership and follow-up stages.",
  },
  {
    num: "02",
    title: "Patient Assessment Integration",
    description:
      "Embed SORA's domain-restricted fertility assessment directly on your clinic website to collect structured cycle, age, and history context before the first call.",
  },
  {
    num: "03",
    title: "Patient Engagement",
    description:
      "Provide prospective patients with a calm, educational intake experience that prepares them for clinical conversations without overwhelming medical jargon.",
  },
  {
    num: "04",
    title: "Clinical Workflow Management",
    description:
      "Coordinate handoffs between intake coordinators, fertility nurses, and physicians with standardized pre-consultation notes and status tracking.",
  },
  {
    num: "05",
    title: "Clinic Dashboard",
    description:
      "Monitor incoming assessment completions, active lead stages, and pending follow-ups from a single, distraction-free operational view.",
  },
  {
    num: "06",
    title: "Structured Reporting",
    description:
      "Review inquiry volume, assessment completion patterns, and stage progression to help your clinic plan staffing and consultation capacity.",
  },
];

const HERO_LEADS = [
  {
    name: "Elena M.",
    submitted: "Submitted 2h ago",
    status: "Completed",
    statusTone: "sage",
    context: "Age 34 · Day 3 · IVF Inquiry",
    stage: "Consult Ready",
    stageTone: "rose",
  },
  {
    name: "Priya K.",
    submitted: "Submitted 5h ago",
    status: "Completed",
    statusTone: "sage",
    context: "Age 31 · PCOS · Egg Freezing",
    stage: "Nurse Review",
    stageTone: "neutral",
  },
  {
    name: "Hannah R.",
    submitted: "Submitted yesterday",
    status: "In Progress",
    statusTone: "amber",
    context: "Age 37 · Secondary Infertility",
    stage: "Follow-up",
    stageTone: "amber",
  },
  {
    name: "Claire D.",
    submitted: "Submitted 2d ago",
    status: "Completed",
    statusTone: "sage",
    context: "Age 29 · Donor / IUI Consult",
    stage: "Scheduled",
    stageTone: "neutral",
  },
];

export default function ClientIvfClinics() {
  const [isDemoModalOpen, setIsDemoModalOpen] = useState(false);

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
              <span className={styles.eyebrow}>SORA B2B Clinic Platform</span>
              <h1 className={styles.heroTitle}>
                Structured CRM &amp; Patient Intake for Modern IVF Clinics
              </h1>
              <p className={styles.heroDesc}>
                Unify clinic lead management, embeddable fertility assessment intake, and clinical workflow coordination in one calm, structured workspace built for reproductive care teams.
              </p>
              <div className={styles.heroActions}>
                <button
                  type="button"
                  onClick={() => setIsDemoModalOpen(true)}
                  className={styles.btnPrimary}
                >
                  Request a Clinic Demo <ArrowRight size={16} aria-hidden="true" />
                </button>
                <Link href="/clinic/login" className={styles.btnSecondary}>
                  Clinic Login
                </Link>
              </div>
              <p className={styles.heroNote}>
                <Link href="/clinic/register" className={styles.inlineLink}>
                  Register a clinic account
                </Link>
              </p>
            </div>

            <div className={styles.heroVisual}>
              <div className={styles.dashboardCard}>
                <div className={styles.dashboardHeader}>
                  <div>
                    <div className={styles.dashboardTitle}>Clinic Leads Dashboard</div>
                    <div className={styles.dashboardSubtitle}>
                      Incoming patient intake &amp; pre-consultation pipeline
                    </div>
                  </div>
                  <span className={styles.liveBadge}>
                    <span className={styles.liveDot} /> Live Intake
                  </span>
                </div>

                <div className={styles.tableHeader}>
                  <span>Patient Lead</span>
                  <span>Assessment Status</span>
                  <span>Cycle / Age Context</span>
                  <span className={styles.alignRight}>Stage</span>
                </div>

                <div className={styles.tableBody}>
                  {HERO_LEADS.map((lead) => (
                    <div key={lead.name} className={styles.tableRow}>
                      <div>
                        <div className={styles.leadName}>{lead.name}</div>
                        <div className={styles.leadSub}>{lead.submitted}</div>
                      </div>
                      <div>
                        <span
                          className={`${styles.statusPill} ${
                            lead.statusTone === "sage" ? styles.pillSage : styles.pillAmber
                          }`}
                        >
                          {lead.status}
                        </span>
                      </div>
                      <div className={styles.leadContext}>{lead.context}</div>
                      <div className={styles.alignRight}>
                        <span
                          className={`${styles.stageText} ${
                            lead.stageTone === "rose"
                              ? styles.stageRose
                              : lead.stageTone === "amber"
                              ? styles.stageAmber
                              : ""
                          }`}
                        >
                          {lead.stage}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className={styles.dashboardFooter}>
                  <span>Showing 4 recent intake records</span>
                  <strong>Pre-consultation summaries attached</strong>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* PLATFORM CAPABILITIES */}
        <section id="features" className={styles.capabilitiesSection}>
          <div className={styles.sectionInner}>
            <div className={styles.sectionHeader}>
              <span className={styles.eyebrow}>Platform Capabilities</span>
              <h2 className={styles.sectionTitle}>
                Designed around the realities of fertility clinic intake and coordination
              </h2>
            </div>

            <div className={styles.capabilitiesList}>
              {CAPABILITIES.map((cap) => (
                <div key={cap.num} className={styles.capabilityItem}>
                  <span className={styles.capabilityNum}>{cap.num}</span>
                  <div>
                    <h3 className={styles.capabilityTitle}>{cap.title}</h3>
                    <p className={styles.capabilityDesc}>{cap.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* WORKFLOW & STRUCTURED HANDOFF */}
        <section id="workflow" className={styles.splitSection}>
          <div className={styles.sectionInner}>
            <div className={styles.splitBlock}>
              <div className={styles.splitContent}>
                <span className={styles.eyebrow}>01 · Embeddable Intake</span>
                <h2 className={styles.splitTitle}>
                  Domain-restricted assessment widget on your clinic&apos;s own site
                </h2>
                <p className={styles.splitDesc}>
                  Add SORA&apos;s guided fertility assessment to your clinic&apos;s consultation or contact pages. Access is restricted to your authorized clinic domains, keeping patient intake seamless and on-brand.
                </p>
                <ul className={styles.checkList}>
                  <li>
                    <CheckCircle2 size={17} aria-hidden="true" />
                    <span>Authorized domain-only widget embedding</span>
                  </li>
                  <li>
                    <CheckCircle2 size={17} aria-hidden="true" />
                    <span>Guided cycle, age, and reproductive history questions</span>
                  </li>
                </ul>
              </div>

              <div className={styles.splitVisual}>
                <div className={styles.previewCard}>
                  <div className={styles.previewTopBar}>
                    <span className={styles.previewUrl}>yourclinic.com/fertility-assessment</span>
                    <span className={styles.previewTag}>SORA Widget Active</span>
                  </div>
                  <div className={styles.previewStep}>STEP 2 OF 4 · CYCLE CONTEXT</div>
                  <div className={styles.previewQuestion}>
                    How would you describe your current menstrual cycle?
                  </div>
                  <div className={styles.previewOptions}>
                    <div className={`${styles.previewOption} ${styles.previewOptionActive}`}>
                      Regular (24–35 days)
                    </div>
                    <div className={styles.previewOption}>
                      Irregular or unpredictable
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div id="portal" className={`${styles.splitBlock} ${styles.splitReverse}`}>
              <div className={styles.splitVisual}>
                <div className={styles.handoffCard}>
                  <div className={styles.handoffHeader}>
                    <div>
                      <div className={styles.handoffEyebrow}>Pre-Consultation Summary</div>
                      <div className={styles.handoffName}>Elena M. · Age 34</div>
                    </div>
                    <span className={styles.handoffPill}>Ready for Consult</span>
                  </div>
                  <div className={styles.handoffGrid}>
                    <div className={styles.handoffStat}>
                      <span className={styles.handoffStatLabel}>Primary Goal</span>
                      <strong className={styles.handoffStatVal}>IVF Consultation</strong>
                    </div>
                    <div className={styles.handoffStat}>
                      <span className={styles.handoffStatLabel}>Cycle Pattern</span>
                      <strong className={styles.handoffStatVal}>Regular · Day 3</strong>
                    </div>
                    <div className={styles.handoffStat}>
                      <span className={styles.handoffStatLabel}>Prior History</span>
                      <strong className={styles.handoffStatVal}>12+ months trying</strong>
                    </div>
                  </div>
                </div>
              </div>

              <div className={styles.splitContent}>
                <span className={styles.eyebrow}>02 · Structured Handoff</span>
                <h2 className={styles.splitTitle}>
                  Organized pre-consultation summaries in your lead pipeline
                </h2>
                <p className={styles.splitDesc}>
                  Every completed assessment automatically creates a structured lead entry in your Clinic Dashboard—giving coordinators and clinicians clear context before the first conversation begins.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* BOTTOM CTA */}
        <section id="demo" className={styles.ctaSection}>
          <div className={styles.ctaInner}>
            <span className={styles.eyebrow}>Get Started</span>
            <h2 className={styles.ctaTitle}>
              Bring structured intake to your fertility clinic
            </h2>
            <p className={styles.ctaDesc}>
              Schedule a walkthrough of the SORA B2B Clinic Platform with our team, or sign in to your existing clinic workspace.
            </p>
            <div className={styles.ctaActions}>
              <button
                type="button"
                onClick={() => setIsDemoModalOpen(true)}
                className={styles.btnPrimary}
              >
                Request a Clinic Demo
              </button>
              <Link href="/clinic/login" className={styles.btnSecondary}>
                Clinic Login
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className={styles.clinicFooter}>
        <div className={styles.clinicFooterInner}>
          <div className={styles.footerBrand}>
            <div className={styles.footerLogo}>SORA</div>
            <p className={styles.footerTagline}>
              Reproductive-health and fertility companion for patients and modern IVF clinics.
            </p>
          </div>

          <div className={styles.footerCol}>
            <div className={styles.footerColTitle}>Explore</div>
            <Link href="/my-journey">Fertility Journey</Link>
            <Link href="/pcos-assessment">PCOS</Link>
            <Link href="/tools">Free Tools</Link>
            <Link href="/blog">Learn</Link>
          </div>

          <div className={styles.footerCol}>
            <div className={styles.footerColTitle}>Company &amp; Account</div>
            <Link href="/ivf-clinics">For IVF Clinics</Link>
            <Link href="/clinic/login">Clinic Login</Link>
            <Link href="/clinic/register">Register Clinic</Link>
          </div>

          <div className={styles.footerCol}>
            <div className={styles.footerColTitle}>Legal</div>
            <Link href="/privacy-policy">Privacy Policy</Link>
            <Link href="/terms-of-service">Terms of Service</Link>
          </div>
        </div>
        <div className={styles.footerLegalBar}>
          © {new Date().getFullYear()} SORA Fertility. All rights reserved. Medical Disclaimer: Information provided is for educational purposes only and does not replace professional medical advice.
        </div>
      </footer>
    </div>
  );
}
