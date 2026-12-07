import Link from "next/link";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { BookOpen, Lock, Sprout } from "lucide-react";
import styles from "./page.module.css";

export const metadata = {
  title: "About SORA | Consumer Reproductive-Health Companion",
  description:
    "Learn about SORA Fertility's mission to provide clear, private reproductive-health education, fertility planning tools, and structured awareness assessments.",
  alternates: {
    canonical: "https://www.sorafertility.com/about",
  },
  robots: { index: true, follow: true },
  openGraph: {
    title: "About SORA | Consumer Reproductive-Health Companion",
    description:
      "Learn about SORA Fertility's mission to provide clear, private reproductive-health education, fertility planning tools, and structured awareness assessments.",
    url: "https://www.sorafertility.com/about",
    type: "website",
  },
};

const PRINCIPLES = [
  {
    icon: Sprout,
    title: "Empathy-First Clarity",
    description:
      "Reproductive health should never be obscured by dense medical jargon or alarmist language. We design every tool and guide to offer calm, plain-spoken clarity that respects your pace and emotional wellbeing.",
  },
  {
    icon: BookOpen,
    title: "Evidence-Aligned Context",
    description:
      "Our assessments, cycle calculators, and educational articles are grounded in established reproductive health frameworks, helping you interpret everyday patterns with reliable, structured context.",
  },
  {
    icon: Lock,
    title: "Privacy & Clear Boundaries",
    description:
      "Your personal health records belong solely to you. We keep your information private and maintain transparent, non-diagnostic boundaries so you always know where self-awareness ends and clinical care begins.",
  },
];

export default function AboutPage() {
  return (
    <div className={styles.container}>
      <Navbar />

      <main className={styles.main}>
        {/* EDITORIAL HERO */}
        <header className={styles.hero}>
          <span className={styles.eyebrowPill}>
            <span className={styles.eyebrowDot} aria-hidden="true" />
            About Our Companion
          </span>
          <h1 className={styles.heroTitle}>About SORA</h1>
          <p className={styles.heroDesc}>
            A calm, private reproductive-health companion built to bring more clarity to your fertility journey.
          </p>
        </header>

        {/* 01 / PURPOSE — OUR MISSION */}
        <section className={styles.missionSection}>
          <div className={styles.sectionGrid}>
            <div className={styles.sectionHeadingCol}>
              <span className={styles.sectionNumber}>01 / Purpose</span>
              <h2 className={styles.sectionTitle}>Our Mission</h2>
            </div>
            <div className={styles.missionBody}>
              <p>
                Navigating reproductive health can often feel overwhelming, fragmented, and clinical. SORA was created to offer a quieter, more thoughtful alternative—providing straightforward fertility planning tools, structured awareness assessments, and accessible educational resources in one private space.
              </p>
              <p>
                Our role is to help you organize your observations, understand your cycle patterns, and prepare for meaningful conversations with your care team. SORA does not diagnose medical conditions, prescribe treatments, or replace the guidance of qualified fertility specialists and healthcare providers.
              </p>
            </div>
          </div>
        </section>

        {/* 02 / FOUNDATION — CORE PRINCIPLES */}
        <section className={styles.principlesSection}>
          <div className={styles.principlesHeader}>
            <span className={styles.sectionNumber}>02 / Foundation</span>
            <h2 className={styles.sectionTitle}>Core Principles</h2>
          </div>

          <div className={styles.principlesList}>
            {PRINCIPLES.map((item) => {
              const Icon = item.icon;
              return (
                <article key={item.title} className={styles.principleRow}>
                  <div className={styles.principleLead}>
                    <span className={styles.principleIcon}>
                      <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <h3 className={styles.principleTitle}>{item.title}</h3>
                  </div>
                  <p className={styles.principleDesc}>{item.description}</p>
                </article>
              );
            })}
          </div>
        </section>

        {/* CTA CARD */}
        <section className={styles.ctaSection}>
          <div className={styles.ctaCard}>
            <h2 className={styles.ctaTitle}>Explore SORA&apos;s free tools</h2>
            <p className={styles.ctaDesc}>
              Start with a private fertility assessment, PCOS symptom check, or cycle planning calculator—no account required.
            </p>
            <div className={styles.ctaButtons}>
              <Link href="/tools" className={styles.primaryCta}>
                Explore Free Tools
              </Link>
              <Link href="/contact" className={styles.secondaryCta}>
                Contact Support
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
