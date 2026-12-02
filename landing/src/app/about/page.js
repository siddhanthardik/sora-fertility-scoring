import Link from "next/link";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { Heart, Activity, ShieldCheck } from "lucide-react";
import styles from "./page.module.css";

export const metadata = {
  title: "About SORA | Consumer Reproductive-Health Companion",
  description:
    "Learn about SORA Fertility's mission to provide clear, private reproductive-health education, fertility planning tools, and structured awareness assessments.",
};

export default function AboutPage() {
  const values = [
    {
      icon: <Heart size={32} />,
      title: "Empathy-First Clarity",
      description:
        "Navigating fertility, PCOS, or family planning can feel overwhelming. We design calm, jargon-free tools that help you understand your own health timeline without pressure.",
    },
    {
      icon: <Activity size={32} />,
      title: "Evidence-Aligned Context",
      description:
        "Our assessments and calculators are structured around established reproductive-health concepts to help you prepare thoughtful questions for a qualified clinician.",
    },
    {
      icon: <ShieldCheck size={32} />,
      title: "Privacy & Clear Boundaries",
      description:
        "Your reproductive-health questions are personal. SORA does not diagnose infertility, treat PCOS, or replace medical care—we help you stay organised and informed.",
    },
  ];

  return (
    <div className={styles.container}>
      <Navbar />

      <section className={styles.hero}>
        <h1 className={styles.heroTitle}>About SORA</h1>
        <p className={styles.heroDesc}>
          A calm, private reproductive-health companion built to bring more clarity to your fertility journey.
        </p>
      </section>

      <main className={styles.main}>
        <section className={styles.missionSection}>
          <h2>Our Mission</h2>
          <p>
            At SORA Fertility, we believe that understanding your reproductive health shouldn&apos;t require sifting through confusing jargon or fragmented spreadsheets. Our mission is to give individuals and couples straightforward fertility planning tools, structured awareness assessments, and educational resources in one warm, private space.
          </p>
          <p style={{ marginTop: "16px" }}>
            SORA is designed as an informational and personal organization companion. Our public tools and assessments do not diagnose medical conditions, prescribe treatments, or guarantee outcomes—they are built to support informed conversations with qualified fertility specialists.
          </p>
        </section>

        <section className={styles.valuesSection}>
          <h2>Core Principles</h2>
          <div className={styles.valuesGrid}>
            {values.map((value, idx) => (
              <div key={idx} className={styles.valueCard}>
                <div className={styles.iconWrapper}>{value.icon}</div>
                <h3>{value.title}</h3>
                <p>{value.description}</p>
              </div>
            ))}
          </div>
        </section>

        <section className={styles.ctaSection}>
          <h2>Explore SORA&apos;s free tools</h2>
          <p>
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
        </section>
      </main>

      <Footer />
    </div>
  );
}
