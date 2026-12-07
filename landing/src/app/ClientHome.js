"use client";

import Image from "next/image";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Baby,
  BookOpen,
  CalendarDays,
  CalendarHeart,
  FileText,
  FolderLock,
  HeartPulse,
  NotebookPen,
  Scale,
  Snowflake,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import styles from "./page.module.css";

const OFFERINGS = [
  {
    step: "01 · Fertility Journey & Assessment",
    title: "Map your reproductive timeline with clarity",
    description:
      "Our structured Fertility Assessment synthesizes your cycle history, age, and personal goals into a clear, readable overview—helping you prepare for conversations with your clinician.",
    href: "/fertility-assessment",
    cta: "Take the Fertility Assessment",
    image: "/hero-fertility.jpg",
    imageAlt: "Woman reflecting calmly during her fertility journey",
  },
  {
    step: "02 · PCOS & Hormonal Health",
    title: "Decode irregular cycles and hormonal patterns",
    description:
      "Polycystic Ovary Syndrome affects millions, yet often goes misunderstood. Explore symptom screening, insulin-sensitivity insights, and practical lifestyle frameworks tailored to hormonal balance.",
    href: "/pcos-assessment",
    cta: "Explore PCOS Assessment",
    image: "/hero-pcos.png",
    imageAlt: "Calm lifestyle portrait representing PCOS and hormonal health",
  },
  {
    step: "03 · Free Planning Calculators",
    title: "Immediate answers without sign-up walls",
    description:
      "From estimating your fertile window to planning egg freezing timelines, our seven clinical calculators give you instant, transparent results you can save or print anytime.",
    href: "/tools",
    cta: "Browse all 7 tools",
    image: "/hero_mother_baby.png",
    imageAlt: "Warm family planning portrait",
  },
  {
    step: "04 · Learning Hub",
    title: "Evidence-based reading, free of jargon",
    description:
      "Read clear guides on AMH levels, luteal phase health, and reproductive nutrition—written to inform rather than overwhelm.",
    href: "/blog",
    cta: "Visit the Learning Hub",
    image: "/doctors.jpg",
    imageAlt: "Reproductive health specialists collaborating",
  },
];

const FREE_TOOLS = [
  {
    title: "Fertility Assessment",
    description:
      "Structured awareness check covering cycle history, medical background, and lifestyle factors.",
    href: "/fertility-assessment",
    icon: HeartPulse,
    badge: "4 min",
  },
  {
    title: "PCOS Assessment",
    description:
      "Review menstrual, hormonal, and metabolic patterns to support informed doctor visits.",
    href: "/pcos-assessment",
    icon: Activity,
    badge: "Screening",
  },
  {
    title: "Period Calculator",
    description:
      "Estimate upcoming cycle start dates and view projected cycle windows.",
    href: "/tools/period-calculator",
    icon: CalendarDays,
    badge: "Instant",
  },
  {
    title: "Ovulation Calculator",
    description:
      "Estimate your fertile window and likely ovulation days based on cycle length.",
    href: "/tools/ovulation-calculator",
    icon: CalendarHeart,
    badge: "Fertile Window",
  },
  {
    title: "Due Date Calculator",
    description:
      "Estimate pregnancy milestones for natural conception, IUI, or IVF transfer dates.",
    href: "/tools/due-date-calculator",
    icon: Baby,
    badge: "Pregnancy",
  },
  {
    title: "Egg Freezing Planner",
    description:
      "Explore age-related fertility preservation considerations with an optional PDF summary.",
    href: "/tools/egg-freezing-planner",
    icon: Snowflake,
    badge: "Preservation",
  },
  {
    title: "BMI Calculator",
    description:
      "Calculate Body Mass Index with balanced context on its role and limitations in fertility.",
    href: "/tools/bmi-calculator",
    icon: Scale,
    badge: "Baseline",
  },
];

const WORKSPACE_MODULES = [
  { icon: CalendarDays, title: "Cycle Records", href: "/my-journey/cycle" },
  { icon: NotebookPen, title: "Daily Journal", href: "/my-journey/journal" },
  { icon: FileText, title: "Medications", href: "/my-journey/medications" },
  { icon: FolderLock, title: "Document Vault", href: "/my-journey/reports" },
];

export default function ClientHome({ featuredPosts = [] }) {
  return (
    <div className={styles.container}>
      <Navbar />

      <main>
        {/* SECTION 1: HERO */}
        <section className={styles.heroSection}>
          <div className={styles.heroInner}>
            <div className={styles.heroContent}>
              <span className={styles.pillBadge}>Reproductive Health Companion</span>
              <h1 className={styles.heroTitle}>
                Understand your fertility with calm, clinical clarity
              </h1>
              <p className={styles.heroDesc}>
                Navigate cycle tracking, hormonal health, and family planning with evidence-based calculators and a private, judgment-free workspace designed for your pace.
              </p>
              <div className={styles.heroActions}>
                <Link href="/fertility-assessment" className={styles.btnPrimary}>
                  Start Fertility Assessment
                </Link>
                <Link href="/tools" className={styles.heroTextLink}>
                  Explore Free Tools <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className={styles.heroVisual}>
              <div className={styles.heroImageCard}>
                <Image
                  src="/hero-fertility.jpg"
                  alt="Calm, supportive reproductive-health guidance with SORA"
                  width={560}
                  height={440}
                  className={styles.heroImage}
                  priority
                />
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: FOUR OFFERINGS (ALTERNATING EDITORIAL ROWS) */}
        <section id="offerings" className={styles.offeringsSection}>
          <div className={styles.sectionInner}>
            <div className={styles.sectionHeader}>
              <span className={styles.sectionEyebrow}>What SORA Offers</span>
              <h2 className={styles.sectionTitle}>Thoughtful guidance across every stage of reproductive care</h2>
            </div>

            <div className={styles.offeringsRows}>
              {OFFERINGS.map((item, idx) => (
                <div
                  key={item.title}
                  className={`${styles.offeringRow} ${idx % 2 === 1 ? styles.offeringRowReverse : ""}`}
                >
                  <div className={styles.offeringMedia}>
                    <Image
                      src={item.image}
                      alt={item.imageAlt}
                      width={560}
                      height={360}
                      className={styles.offeringRowImage}
                    />
                  </div>
                  <div className={styles.offeringRowBody}>
                    <span className={styles.offeringMobileNum}>0{idx + 1}</span>
                    <span className={styles.offeringStepPill}>{item.step}</span>
                    <h3 className={styles.offeringRowTitle}>{item.title}</h3>
                    <p className={styles.offeringRowDesc}>{item.description}</p>
                    <Link href={item.href} className={styles.offeringLink}>
                      {item.cta} <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 3: FREE TOOLS DIRECTORY (2-COLUMN EDITORIAL LIST) */}
        <section className={styles.toolsSection}>
          <div className={styles.sectionInner}>
            <div className={styles.toolsHeaderRow}>
              <div>
                <span className={styles.sectionEyebrow}>Free Tools Directory</span>
                <h2 className={styles.sectionTitle}>Seven clinical calculators &amp; assessments</h2>
              </div>
              <p className={styles.toolsHeaderNote}>
                No account required. Every tool runs privately in your browser with clear clinical context.
              </p>
            </div>

            <div className={styles.toolsDirectoryList}>
              {FREE_TOOLS.map((tool) => (
                <Link key={tool.title} href={tool.href} className={styles.toolDirectoryRow}>
                  <div className={styles.toolDirectoryText}>
                    <div className={styles.toolDirectoryTitleRow}>
                      <h3 className={styles.toolTitle}>{tool.title}</h3>
                      <span className={styles.toolTagInline}>{tool.badge}</span>
                    </div>
                    <p className={styles.toolDirectoryDesc}>{tool.description}</p>
                  </div>
                  <ArrowRight size={18} className={styles.toolDirectoryArrow} aria-hidden="true" />
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 4: PRIVATE WORKSPACE */}
        <section id="personal-journey" className={styles.journalSection}>
          <div className={styles.journalInner}>
            <div className={styles.journalContent}>
              <span className={styles.sectionEyebrow}>Private Workspace</span>
              <h2 className={styles.sectionTitle}>Your private fertility record, kept quietly in one place</h2>
              <p className={styles.journalLead}>
                Create a free, private account to organize your cycle history, daily reflections, medications, and lab documents—ready whenever you need to share with a specialist.
              </p>

              <div className={styles.workspaceModuleGrid}>
                {WORKSPACE_MODULES.map((mod, idx) => {
                  const Icon = mod.icon;
                  return (
                    <Link
                      key={mod.title}
                      href={mod.href}
                      className={`${styles.workspaceModuleTile} ${idx === 0 ? styles.workspaceModuleTileActive : ""}`}
                    >
                      <Icon size={17} aria-hidden="true" className={styles.workspaceModuleIcon} />
                      <span>{mod.title}</span>
                    </Link>
                  );
                })}
              </div>

              <Link href="/my-account/register" className={styles.btnPrimary}>
                Create Free Account
              </Link>
            </div>

            <div className={styles.journalVisual}>
              <div className={styles.workspacePreviewCard}>
                <div className={styles.workspacePreviewTop}>
                  <div>
                    <span className={styles.workspacePreviewEyebrow}>My Journey · Illustrative Preview</span>
                    <h3 className={styles.workspacePreviewTitle}>Cycle Records</h3>
                  </div>
                  <span className={styles.workspacePreviewBadge}>Private · Encrypted</span>
                </div>

                <div className={styles.workspaceCycleBanner}>
                  <div>
                    <div className={styles.workspaceCycleDay}>Current Cycle · Day 14</div>
                    <div className={styles.workspaceCycleSub}>Estimated fertile window · 29-day average</div>
                  </div>
                  <span className={styles.workspacePhaseTag}>Ovulation</span>
                </div>

                <div className={styles.workspaceStatsGrid}>
                  <div className={styles.workspaceStatBox}>
                    <span className={styles.workspaceStatLabel}>Cycle Length</span>
                    <strong className={styles.workspaceStatVal}>29 days</strong>
                  </div>
                  <div className={styles.workspaceStatBox}>
                    <span className={styles.workspaceStatLabel}>Luteal Phase</span>
                    <strong className={styles.workspaceStatVal}>14 days</strong>
                  </div>
                  <div className={styles.workspaceStatBox}>
                    <span className={styles.workspaceStatLabel}>Logged Cycles</span>
                    <strong className={styles.workspaceStatVal}>6 months</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 5: LEARN AND EXPLORE */}
        <section className={styles.learnSection}>
          <div className={styles.sectionInner}>
            <div className={styles.learnHeader}>
              <div>
                <span className={styles.sectionEyebrow}>Featured Articles</span>
                <h2 className={styles.sectionTitle}>From the Learning Hub</h2>
              </div>
              <Link href="/blog" className={styles.heroTextLink}>
                View all articles <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>

            {featuredPosts.length > 0 ? (
              <div className={styles.blogGrid}>
                {featuredPosts.map((post) => (
                  <Link key={post.id} href={`/blog/${post.slug}`} className={styles.blogCard}>
                    <div className={styles.blogImageWrap}>
                      {post.cover_image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={post.cover_image}
                          alt={post.title}
                          className={styles.blogImage}
                        />
                      ) : (
                        <div className={styles.blogPlaceholder}>
                          <BookOpen size={32} aria-hidden="true" />
                        </div>
                      )}
                    </div>
                    <div className={styles.blogBody}>
                      <span className={styles.blogCategory}>{post.category || "Fertility"}</span>
                      <h3 className={styles.blogTitle}>{post.title}</h3>
                      {post.excerpt && <p className={styles.blogExcerpt}>{post.excerpt}</p>}
                      <span className={styles.offeringLink}>
                        Read article <ArrowRight size={15} aria-hidden="true" />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className={styles.blogEmptyCard}>
                <BookOpen size={28} color="#b85d6f" aria-hidden="true" />
                <div>
                  <h3 className={styles.blogEmptyTitle}>Explore the SORA Learning Hub</h3>
                  <p className={styles.blogEmptyDesc}>
                    Browse guides on fertility awareness, PCOS, ovulation, and preparing for specialist consultations.
                  </p>
                </div>
                <Link href="/blog" className={styles.btnPrimary}>
                  Open Learning Hub
                </Link>
              </div>
            )}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
