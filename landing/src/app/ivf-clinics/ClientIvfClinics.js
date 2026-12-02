"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Filter,
  LayoutDashboard,
  Shield,
  Smartphone,
} from "lucide-react";
import ClinicNavbar from "../components/ClinicNavbar";
import DemoModal from "../components/DemoModal";
import styles from "./page.module.css";

const CAPABILITIES = [
  {
    icon: Filter,
    title: "Clinic Lead Management",
    description:
      "Organise incoming patient inquiries, track consultation stages, and assign follow-ups in one structured pipeline.",
  },
  {
    icon: ClipboardCheck,
    title: "Patient Assessment Integration",
    description:
      "Embed SORA's fertility assessment widget on your clinic website with domain-verified configuration and direct lead routing.",
  },
  {
    icon: Smartphone,
    title: "Patient Engagement",
    description:
      "Share clear pre-consultation summaries and structured educational touchpoints so prospective patients arrive prepared.",
  },
  {
    icon: CalendarDays,
    title: "Clinical Workflow Management",
    description:
      "Coordinate scan schedules, lab milestones, and cycle follow-ups across your clinical and coordination teams.",
  },
  {
    icon: LayoutDashboard,
    title: "Clinic Dashboard",
    description:
      "Give clinic administrators and care coordinators a dedicated workspace for leads, settings, widget configuration, and billing.",
  },
  {
    icon: BarChart3,
    title: "Structured Reporting",
    description:
      "Generate and review structured assessment summaries and track inquiry activity across your clinic account.",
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
              <span className={styles.badge}>SORA B2B Clinic Platform</span>
              <h1 className={styles.heroTitle}>
                Structured CRM &amp; Patient Intake for Modern IVF Clinics
              </h1>
              <p className={styles.heroDesc}>
                Unify clinic lead management, embeddable fertility assessment intake, patient engagement, and clinical workflow coordination in a dedicated clinic workspace.
              </p>
              <div className={styles.heroActions}>
                <button
                  type="button"
                  onClick={() => setIsDemoModalOpen(true)}
                  className={styles.btnPrimary}
                >
                  Request a Clinic Demo <ArrowRight size={17} aria-hidden="true" />
                </button>
                <Link href="/clinic/login" className={styles.btnSecondary}>
                  Clinic Login
                </Link>
              </div>
              <p className={styles.heroNote}>
                Already a registered clinic?{" "}
                <Link href="/clinic/login" className={styles.inlineLink}>
                  Sign in to your clinic dashboard
                </Link>{" "}
                or{" "}
                <Link href="/clinic/register" className={styles.inlineLink}>
                  register a clinic account
                </Link>
                .
              </p>
            </div>

            <div className={styles.heroVisual}>
              <div className={styles.screenshotCard}>
                <Image
                  src="/crm-hero-dashboard.png"
                  alt="SORA Clinic CRM dashboard interface"
                  width={620}
                  height={460}
                  className={styles.screenshot}
                  priority
                />
              </div>
            </div>
          </div>
        </section>

        {/* CAPABILITIES GRID */}
        <section id="features" className={styles.capabilitiesSection}>
          <div className={styles.sectionInner}>
            <div className={styles.sectionHeader}>
              <span className={styles.eyebrow}>Platform Capabilities</span>
              <h2 className={styles.sectionTitle}>
                Built for fertility clinic operations
              </h2>
              <p className={styles.sectionSubtitle}>
                Practical tools for inquiry intake, team coordination, and clinic-level reporting.
              </p>
            </div>

            <div className={styles.capabilitiesGrid}>
              {CAPABILITIES.map((cap) => {
                const Icon = cap.icon;
                return (
                  <div key={cap.title} className={styles.capabilityCard}>
                    <div className={styles.capabilityIcon}>
                      <Icon size={22} aria-hidden="true" />
                    </div>
                    <h3 className={styles.capabilityTitle}>{cap.title}</h3>
                    <p className={styles.capabilityDesc}>{cap.description}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* WORKFLOW & SCREENSHOTS */}
        <section id="workflow" className={styles.splitSection}>
          <div className={styles.sectionInner}>
            <div className={styles.splitBlock}>
              <div className={styles.splitContent}>
                <span className={styles.eyebrow}>Lead Management &amp; Intake</span>
                <h2 className={styles.splitTitle}>
                  From website assessment to booked consultation
                </h2>
                <p className={styles.splitDesc}>
                  Embed SORA&apos;s clinic-configured assessment widget on your website. Prospective patients complete a structured intake, and your team receives organized lead details in the clinic dashboard.
                </p>
                <ul className={styles.checkList}>
                  <li>
                    <CheckCircle2 size={18} aria-hidden="true" />
                    <span>Domain-restricted widget embed configuration</span>
                  </li>
                  <li>
                    <CheckCircle2 size={18} aria-hidden="true" />
                    <span>Centralized lead pipeline with status updates</span>
                  </li>
                  <li>
                    <CheckCircle2 size={18} aria-hidden="true" />
                    <span>Structured assessment summaries for pre-consult review</span>
                  </li>
                </ul>
              </div>
              <div className={styles.splitVisual}>
                <Image
                  src="/crm-lead-funnel.png"
                  alt="SORA clinic lead funnel view"
                  width={540}
                  height={380}
                  className={styles.splitImage}
                />
              </div>
            </div>

            <div className={`${styles.splitBlock} ${styles.splitReverse}`}>
              <div className={styles.splitContent}>
                <span className={styles.eyebrow}>Clinical Workflow &amp; Reporting</span>
                <h2 className={styles.splitTitle}>
                  Clear visibility across cycle milestones
                </h2>
                <p className={styles.splitDesc}>
                  Keep clinical teams aligned on patient progress, follow-up timelines, and clinic-level reporting without switching between disconnected spreadsheets.
                </p>
                <ul className={styles.checkList}>
                  <li>
                    <CheckCircle2 size={18} aria-hidden="true" />
                    <span>Structured cycle milestone and appointment tracking</span>
                  </li>
                  <li>
                    <CheckCircle2 size={18} aria-hidden="true" />
                    <span>Clinic settings, notification preferences, and billing controls</span>
                  </li>
                  <li>
                    <CheckCircle2 size={18} aria-hidden="true" />
                    <span>Role-scoped clinic workspace separate from consumer accounts</span>
                  </li>
                </ul>
              </div>
              <div className={styles.splitVisual}>
                <Image
                  src="/crm-cycle-tracking.png"
                  alt="SORA clinical cycle tracking view"
                  width={540}
                  height={380}
                  className={styles.splitImage}
                />
              </div>
            </div>

            <div id="portal" className={styles.splitBlock}>
              <div className={styles.splitContent}>
                <span className={styles.eyebrow}>Patient Engagement</span>
                <h2 className={styles.splitTitle}>
                  Accessible patient touchpoints
                </h2>
                <p className={styles.splitDesc}>
                  Give prospective patients a calm, mobile-friendly assessment and report experience branded for your clinic&apos;s intake workflow.
                </p>
                <ul className={styles.checkList}>
                  <li>
                    <CheckCircle2 size={18} aria-hidden="true" />
                    <span>Mobile-responsive assessment and PDF report delivery</span>
                  </li>
                  <li>
                    <CheckCircle2 size={18} aria-hidden="true" />
                    <span>Customizable primary color and button label in widget settings</span>
                  </li>
                </ul>
              </div>
              <div className={styles.splitVisual}>
                <Image
                  src="/patient-portal-mobile.png"
                  alt="SORA mobile patient experience"
                  width={440}
                  height={460}
                  className={styles.splitImage}
                />
              </div>
            </div>
          </div>
        </section>

        {/* GOVERNANCE & DEMO CTA */}
        <section id="demo" className={styles.ctaSection}>
          <div className={styles.ctaCard}>
            <div className={styles.ctaBadge}>
              <Shield size={16} aria-hidden="true" /> Dedicated Clinic Workspace
            </div>
            <h2 className={styles.ctaTitle}>
              Ready to see SORA for your IVF clinic?
            </h2>
            <p className={styles.ctaDesc}>
              Schedule a walkthrough of the clinic dashboard, embeddable assessment widget, and lead management workflow, or sign in to an existing clinic account.
            </p>
            <div className={styles.ctaActions}>
              <button
                type="button"
                onClick={() => setIsDemoModalOpen(true)}
                className={styles.btnPrimaryLight}
              >
                Book a Demo
              </button>
              <Link href="/clinic/login" className={styles.btnOutlineLight}>
                Clinic Login
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className={styles.clinicFooter}>
        <div className={styles.clinicFooterInner}>
          <div>
            <strong>SORA for IVF Clinics</strong> — Separate B2B clinic platform.
          </div>
          <div className={styles.clinicFooterLinks}>
            <Link href="/clinic/login">Clinic Login</Link>
            <Link href="/clinic/register">Register Clinic</Link>
            <Link href="/contact">Contact</Link>
            <Link href="/privacy-policy">Privacy Policy</Link>
            <Link href="/">Consumer Site</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
