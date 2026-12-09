import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, BookOpen, Calculator, ClipboardCheck } from "lucide-react";
import { getConsumerSession } from "@/lib/consumer-auth";
import { JourneyPageHeader } from "@/components/journey/JourneyPrimitives";
import styles from "../journey.module.css";

export const revalidate = 0;

const LEARNING_TOPICS = [
  {
    title: "Understanding Your Menstrual Cycle & Ovulation",
    desc: "Learn how menstrual, follicular, ovulation, and luteal phases work and why individual cycle lengths vary.",
    href: "/tools/ovulation-calculator",
    cta: "Ovulation Calculator",
  },
  {
    title: "PCOS Screening & Hormonal Health",
    desc: "Explore common PCOS symptom patterns, metabolic indicators, and questions to bring to a specialist.",
    href: "/my-journey/assessments?start=pcos",
    cta: "Open PCOS Assessment",
  },
  {
    title: "Fertility Planning & Egg Freezing",
    desc: "Review age-related ovarian reserve considerations, AMH context, and timeline planning tools.",
    href: "/tools/egg-freezing-planner",
    cta: "Egg Freezing Planner",
  },
  {
    title: "SORA Articles & Evidence-Aligned Guides",
    desc: "Read physician-reviewed articles on fertility, PCOS nutrition, and reproductive wellness.",
    href: "/blog",
    cta: "Read Articles",
  },
];

export default async function LearningHubPage() {
  const { user } = await getConsumerSession();
  if (!user) {
    redirect("/my-account/login?next=/my-journey/learning");
  }

  return (
    <div style={{ display: "grid", gap: "20px" }}>
      <JourneyPageHeader
        title="PCOS & Fertility Learning"
        subtitle="Evidence-aligned guides, tools, and educational resources curated for your reproductive health journey."
        breadcrumbs={[{ label: "Today", href: "/my-journey" }, { label: "PCOS & Fertility Learning" }]}
        actions={
          <Link href="/my-journey/membership" className={styles.btnSecondary}>
            SORA+ Member Guides <ArrowRight size={14} />
          </Link>
        }
      />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "16px" }}>
        {LEARNING_TOPICS.map((topic) => (
          <article key={topic.title} className={styles.card} style={{ marginBottom: 0, display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#B85D6F", fontWeight: 700, fontSize: "0.78rem", textTransform: "uppercase" }}>
              <BookOpen size={15} /> Educational Resource
            </div>
            <h2 style={{ margin: 0, fontFamily: "var(--font-display, Georgia, serif)", fontSize: "1.14rem", color: "#3C1628" }}>
              {topic.title}
            </h2>
            <p className={styles.muted} style={{ flex: 1 }}>{topic.desc}</p>
            <Link href={topic.href} style={{ display: "inline-flex", alignItems: "center", gap: "6px", color: "#3C1628", fontWeight: 600, fontSize: "0.84rem", textDecoration: "none", marginTop: "4px" }}>
              {topic.cta} <ArrowRight size={14} />
            </Link>
          </article>
        ))}
      </div>

      <section className={styles.card} style={{ marginBottom: 0, display: "flex", justifyContent: "space-between", alignItems: "center", gap: "14px", flexWrap: "wrap" }}>
        <div>
          <h2 className={styles.cardTitle} style={{ marginBottom: "4px", display: "flex", alignItems: "center", gap: "8px" }}>
            <Calculator size={17} color="#5E7C6B" /> Explore Free Fertility Tools &amp; Assessments
          </h2>
          <p className={styles.muted}>Access all SORA calculators or take a guided assessment saved directly to your account.</p>
        </div>
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <Link href="/tools" className={styles.btnSecondary}>All Free Tools</Link>
          <Link href="/my-journey/assessments" className={styles.btnPrimary}>
            <ClipboardCheck size={15} /> Assessments
          </Link>
        </div>
      </section>
    </div>
  );
}
