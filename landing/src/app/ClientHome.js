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
  ShieldCheck,
  Snowflake,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import styles from "./page.module.css";

const OFFERINGS = [
  {
    title: "Fertility Journey",
    description:
      "Trying-to-conceive guidance, structured fertility risk awareness, and upcoming personal cycle tracking.",
    href: "/fertility-assessment",
    cta: "Start Fertility Assessment",
    image: "/hero-fertility.jpg",
    imageAlt: "Woman reflecting calmly during her fertility journey",
    tag: "Assess & Prepare",
  },
  {
    title: "PCOS & Hormonal Health",
    description:
      "PCOS symptom awareness assessment, cycle pattern education, and resources to help you prepare for clinical conversations.",
    href: "/pcos-assessment",
    cta: "Explore PCOS Assessment",
    image: "/hero-pcos.png",
    imageAlt: "Calm lifestyle portrait representing PCOS and hormonal health",
    tag: "Hormonal Clarity",
  },
  {
    title: "Fertility Planning",
    description:
      "Free calculators for period dates, ovulation windows, pregnancy due dates, BMI context, and egg-freezing planning.",
    href: "/tools",
    cta: "Open Planning Tools",
    image: "/hero_mother_baby.png",
    imageAlt: "Warm family planning portrait",
    tag: "Calculators & Planners",
  },
  {
    title: "Learning & Membership",
    description:
      "Evidence-aligned reproductive-health articles today, with structured digital guides and member programmes on the way.",
    href: "/blog",
    cta: "Visit Learning Hub",
    image: "/doctors.jpg",
    imageAlt: "Reproductive health specialists collaborating",
    tag: "Education",
  },
];

const FREE_TOOLS = [
  {
    title: "Fertility Assessment",
    description:
      "Structured awareness check covering cycle history, medical background, and lifestyle factors.",
    href: "/fertility-assessment",
    icon: HeartPulse,
    badge: "Free • No Signup",
  },
  {
    title: "PCOS Assessment",
    description:
      "Review menstrual, hormonal, and metabolic patterns to support informed doctor visits.",
    href: "/pcos-assessment",
    icon: Activity,
    badge: "Free • No Signup",
  },
  {
    title: "Period Calculator",
    description:
      "Estimate upcoming cycle start dates and view projected cycle windows.",
    href: "/tools/period-calculator",
    icon: CalendarDays,
    badge: "Free Calculator",
  },
  {
    title: "Ovulation Calculator",
    description:
      "Estimate your fertile window and likely ovulation days based on cycle length.",
    href: "/tools/ovulation-calculator",
    icon: CalendarHeart,
    badge: "Free Calculator",
  },
  {
    title: "Due Date Calculator",
    description:
      "Estimate pregnancy milestones for natural conception, IUI, or IVF transfer dates.",
    href: "/tools/due-date-calculator",
    icon: Baby,
    badge: "Natural, IUI & IVF",
  },
  {
    title: "Egg Freezing Planner",
    description:
      "Explore age-related fertility preservation considerations with an optional PDF summary.",
    href: "/tools/egg-freezing-planner",
    icon: Snowflake,
    badge: "Free • PDF Option",
  },
  {
    title: "BMI Calculator",
    description:
      "Calculate Body Mass Index with balanced context on its role and limitations in fertility.",
    href: "/tools/bmi-calculator",
    icon: Scale,
    badge: "Free Calculator",
  },
];

const JOURNAL_FEATURES = [
  {
    icon: CalendarDays,
    title: "Cycle tracking",
    description: "Record period start and end dates alongside personal cycle notes.",
  },
  {
    icon: NotebookPen,
    title: "Daily health journal",
    description: "Log daily symptoms, mood, energy, and observations privately in-app.",
  },
  {
    icon: Sparkles,
    title: "Personal timeline",
    description: "See cycle records, milestones, and notes organised chronologically.",
  },
  {
    icon: FolderLock,
    title: "Medical report vault",
    description: "Keep lab reports and scan summaries stored securely in one private space.",
  },
  {
    icon: Stethoscope,
    title: "Appointment records",
    description: "Track consultation dates, provider details, and questions for your clinician.",
  },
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
              <span className={styles.pillBadge}>Reproductive-Health Companion</span>
              <h1 className={styles.heroTitle}>
                Your Fertility Journey, With More Clarity.
              </h1>
              <p className={styles.heroDesc}>
                Understand your reproductive health, explore fertility planning tools, and keep your personal journey organised in one place.
              </p>
              <div className={styles.heroActions}>
                <Link href="/tools" className={styles.btnPrimary}>
                  Explore Free Tools <ArrowRight size={18} aria-hidden="true" />
                </Link>
                <Link href="/fertility-assessment" className={styles.btnSecondary}>
                  Start Your Fertility Journey
                </Link>
              </div>
              <p className={styles.heroNote}>
                Free calculators and awareness assessments are available immediately—no account required.
              </p>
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

        {/* SECTION 2: FOUR OFFERINGS */}
        <section id="offerings" className={styles.offeringsSection}>
          <div className={styles.sectionInner}>
            <div className={styles.sectionHeader}>
              <span className={styles.sectionEyebrow}>What SORA Offers</span>
              <h2 className={styles.sectionTitle}>Support tailored to where you are</h2>
              <p className={styles.sectionSubtitle}>
                Whether you are trying to conceive, navigating PCOS, planning ahead, or learning more about your cycle.
              </p>
            </div>

            <div className={styles.offeringsGrid}>
              {OFFERINGS.map((item) => (
                <Link key={item.title} href={item.href} className={styles.offeringCard}>
                  <div className={styles.offeringImageWrap}>
                    <Image
                      src={item.image}
                      alt={item.imageAlt}
                      width={480}
                      height={300}
                      className={styles.offeringImage}
                    />
                  </div>
                  <div className={styles.offeringBody}>
                    <span className={styles.offeringTag}>{item.tag}</span>
                    <h3 className={styles.offeringTitle}>{item.title}</h3>
                    <p className={styles.offeringDesc}>{item.description}</p>
                    <span className={styles.offeringLink}>
                      {item.cta} <ArrowRight size={15} aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 3: FREE FERTILITY TOOLS */}
        <section className={styles.toolsSection}>
          <div className={styles.sectionInner}>
            <div className={styles.sectionHeader}>
              <span className={styles.sectionEyebrow}>Free Tools</span>
              <h2 className={styles.sectionTitle}>Evidence-aligned calculators &amp; assessments</h2>
              <p className={styles.sectionSubtitle}>
                Private, straightforward tools you can use right away to explore your cycle, timeline, and health context.
              </p>
            </div>

            <div className={styles.toolsGrid}>
              {FREE_TOOLS.map((tool) => {
                const Icon = tool.icon;
                return (
                  <Link key={tool.title} href={tool.href} className={styles.toolCard}>
                    <div className={styles.toolCardTop}>
                      <div className={styles.toolIcon}>
                        <Icon size={22} aria-hidden="true" />
                      </div>
                      <span className={styles.toolBadge}>{tool.badge}</span>
                    </div>
                    <h3 className={styles.toolTitle}>{tool.title}</h3>
                    <p className={styles.toolDesc}>{tool.description}</p>
                    <span className={styles.toolLink}>
                      Open tool <ArrowRight size={15} aria-hidden="true" />
                    </span>
                  </Link>
                );
              })}
            </div>

            <div className={styles.centerAction}>
              <Link href="/tools" className={styles.btnSecondary}>
                Browse Full Tools Directory
              </Link>
            </div>
          </div>
        </section>

        {/* SECTION 4: YOUR PERSONAL FERTILITY JOURNEY */}
        <section id="personal-journey" className={styles.journalSection}>
          <div className={styles.journalInner}>
            <div className={styles.journalContent}>
              <span className={styles.sageBadge}>In-App Experience — Coming Soon</span>
              <h2 className={styles.sectionTitle}>Your Personal Fertility Journey</h2>
              <p className={styles.journalLead}>
                We are building a private, in-app personal workspace so you can keep your reproductive-health records in one calm place—no paper logbooks required.
              </p>
              <p className={styles.journalNotice}>
                Note: The personal journal and account workspace below are forthcoming features currently in development and are not yet active.
              </p>

              <div className={styles.journalFeatureList}>
                {JOURNAL_FEATURES.map((feat) => {
                  const Icon = feat.icon;
                  return (
                    <div key={feat.title} className={styles.journalFeatureItem}>
                      <div className={styles.journalFeatureIcon}>
                        <Icon size={18} aria-hidden="true" />
                      </div>
                      <div>
                        <h3 className={styles.journalFeatureTitle}>{feat.title}</h3>
                        <p className={styles.journalFeatureDesc}>{feat.description}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className={styles.journalVisual}>
              <div className={styles.journalPreviewCard}>
                <Image
                  src="/patient-portal-mobile.png"
                  alt="Preview of the forthcoming SORA personal fertility journey interface"
                  width={460}
                  height={520}
                  className={styles.journalImage}
                />
                <div className={styles.journalCaption}>
                  Upcoming personal journey preview — private by design.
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
                <span className={styles.sectionEyebrow}>Learn &amp; Explore</span>
                <h2 className={styles.sectionTitle}>Clear reproductive-health reading</h2>
                <p className={styles.sectionSubtitle}>
                  Practical, jargon-free articles on trying to conceive, PCOS, and fertility planning.
                </p>
              </div>
              <Link href="/blog" className={styles.btnSecondary}>
                View All Articles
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

        {/* SECTION 6: MEMBERSHIP */}
        <section id="membership" className={styles.membershipSection}>
          <div className={styles.sectionInner}>
            <div className={styles.sectionHeader}>
              <span className={styles.sectionEyebrow}>Access &amp; Membership</span>
              <h2 className={styles.sectionTitle}>Free tools today, thoughtful membership ahead</h2>
              <p className={styles.sectionSubtitle}>
                Core calculators and educational resources remain freely accessible. Optional digital guides and expanded membership features are planned for a future release.
              </p>
            </div>

            <div className={styles.membershipGrid}>
              <div className={styles.membershipCard}>
                <span className={styles.membershipTier}>Available Now &amp; Core Free</span>
                <h3 className={styles.membershipTitle}>Free Public Access</h3>
                <p className={styles.membershipDesc}>
                  Explore our reproductive-health calculators, assessments, and articles without paying or creating an account.
                </p>
                <ul className={styles.membershipList}>
                  <li>Public fertility and PCOS risk awareness assessments</li>
                  <li>Period, ovulation, due-date, BMI, and egg-freezing tools</li>
                  <li>Educational articles in the SORA Learning Hub</li>
                  <li>Upcoming basic personal cycle and journal workspace</li>
                </ul>
                <Link href="/tools" className={styles.btnSecondary}>
                  Use Free Tools Now
                </Link>
              </div>

              <div className={`${styles.membershipCard} ${styles.membershipCardMuted}`}>
                <span className={styles.sageBadge}>Planned Future Offering</span>
                <h3 className={styles.membershipTitle}>Digital Guides &amp; Membership</h3>
                <p className={styles.membershipDesc}>
                  For those who want deeper structure, we are designing optional one-time digital guides and a recurring membership. Pricing and exact plan limits will be published when launched.
                </p>
                <ul className={styles.membershipList}>
                  <li>Structured educational programmes and digital guides</li>
                  <li>Expanded personal document and report organization</li>
                  <li>Configurable reminders for user-entered events</li>
                  <li>Member-only learning sessions and appointment prep summaries</li>
                </ul>
                <Link href="/contact" className={styles.btnSecondary}>
                  Ask a Question
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 7: TRUST AND MEDICAL DISCLAIMER */}
        <section className={styles.trustSection}>
          <div className={styles.trustInner}>
            <div className={styles.trustIcon}>
              <ShieldCheck size={28} aria-hidden="true" />
            </div>
            <div className={styles.trustContent}>
              <h2 className={styles.trustTitle}>Clear boundaries &amp; medical disclaimer</h2>
              <p className={styles.trustText}>
                SORA is an educational and personal organization companion. Our assessments and calculators provide informational context based on your inputs—they do not diagnose infertility, treat PCOS, guarantee conception, or replace care from a qualified reproductive-health clinician.
              </p>
              <div className={styles.trustLinks}>
                <Link href="/about" className={styles.trustLink}>
                  About SORA&apos;s Mission
                </Link>
                <Link href="/privacy-policy" className={styles.trustLink}>
                  Privacy Policy
                </Link>
                <Link href="/sample-report" className={styles.trustLink}>
                  View Illustrative Sample Report
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
