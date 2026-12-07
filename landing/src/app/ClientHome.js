"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Clock,
  FileCheck2,
  Leaf,
  Lock,
  ShieldCheck,
} from "lucide-react";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import HeroCarousel from "./components/HeroCarousel";
import styles from "./page.module.css";

const TOOL_CARDS = [
  {
    title: "Fertility Assessment",
    href: "/fertility-assessment",
    image: "/bmi-hero.jpg",
    imageAlt: "Warm morning planning moment for your fertility assessment",
  },
  {
    title: "PCOS Assessment",
    href: "/pcos-assessment",
    image: "/hero-pcos.png",
    imageAlt: "Hormonal health and nutrition lifestyle scene for PCOS awareness",
  },
  {
    title: "Egg Freezing Planner",
    href: "/tools/egg-freezing-planner",
    image: "/egg-freezing-hero.jpg",
    imageAlt: "Calm lifestyle portrait representing egg freezing planning",
  },
  {
    title: "Cycle & Ovulation Tools",
    href: "/tools",
    image: "/ovulation-hero.jpg",
    imageAlt: "Morning reflection while tracking menstrual cycles and ovulation",
  },
];

const WHY_SORA_ITEMS = [
  {
    icon: ShieldCheck,
    label: "Evidence-based tools",
  },
  {
    icon: Lock,
    label: "Private & confidential",
  },
  {
    icon: Leaf,
    label: "Designed for your real journey",
  },
];

function formatPublishDate(dateValue) {
  if (!dateValue) return "";
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function estimateReadMinutes(content) {
  if (!content || typeof content !== "string") return null;
  const plain = content.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const words = plain ? plain.split(" ").length : 0;
  if (!words) return null;
  return Math.max(1, Math.ceil(words / 200));
}

export default function ClientHome({ featuredPosts = [] }) {
  return (
    <div className={styles.container}>
      <Navbar />

      <main>
        {/* SECTION 1: FULL-WIDTH HERO IMAGE SLIDER */}
        <HeroCarousel />

        {/* SECTION 2: TOOLS FOR EVERY STAGE */}
        <section className={styles.toolsSection}>
          <div className={styles.sectionInner}>
            <div className={styles.sectionHeader}>
              <span className={styles.sectionEyebrow}>TOOLS FOR EVERY STAGE</span>
              <h2 className={styles.sectionTitle}>Small steps toward informed decisions.</h2>
            </div>

            <div className={styles.toolCardsGrid}>
              {TOOL_CARDS.map((card) => (
                <Link key={card.href} href={card.href} className={styles.toolCard}>
                  <div className={styles.toolCardMedia}>
                    <Image
                      src={card.image}
                      alt={card.imageAlt}
                      fill
                      sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 280px"
                      className={styles.toolCardImg}
                    />
                  </div>
                  <div className={styles.toolCardBar}>
                    <span className={styles.toolCardTitle}>{card.title}</span>
                    <ArrowRight size={17} className={styles.toolCardArrow} aria-hidden="true" />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 3: WHY CHOOSE SORA FERTILITY */}
        <section className={styles.whySection}>
          <div className={styles.sectionInner}>
            <div className={styles.whyCard}>
              <h2 className={styles.whyHeading}>Why Choose SORA Fertility?</h2>
              <div className={styles.whyDivider} aria-hidden="true" />
              <div className={styles.whyList}>
                {WHY_SORA_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.label} className={styles.whyItem}>
                      <span className={styles.whyIconBox}>
                        <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                      </span>
                      <span className={styles.whyLabel}>{item.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4: FEATURED ARTICLES & GUIDES */}
        <section className={styles.learnSection}>
          <div className={styles.sectionInner}>
            <div className={styles.learnHeader}>
              <div>
                <span className={styles.sectionEyebrow}>FROM THE LEARNING HUB</span>
                <h2 className={styles.sectionTitle}>Featured Articles &amp; Guides</h2>
              </div>
              <Link href="/blog" className={styles.viewAllLink}>
                <span>View all articles</span>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>

            {featuredPosts.length > 0 ? (
              <div className={styles.blogGrid}>
                {featuredPosts.map((post) => {
                  const pubDate = formatPublishDate(post.published_at || post.created_at);
                  const readMinutes = estimateReadMinutes(post.content);

                  return (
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
                            <BookOpen size={30} aria-hidden="true" />
                          </div>
                        )}
                      </div>
                      <div className={styles.blogBody}>
                        <span className={styles.blogCategory}>{post.category || "Fertility"}</span>
                        <h3 className={styles.blogTitle}>{post.title}</h3>
                        {(pubDate || readMinutes) && (
                          <div className={styles.blogMeta}>
                            {pubDate && (
                              <span className={styles.blogMetaItem}>
                                <CalendarDays size={13} aria-hidden="true" />
                                {pubDate}
                              </span>
                            )}
                            {pubDate && readMinutes && <span aria-hidden="true">&middot;</span>}
                            {readMinutes && <span>{readMinutes} min read</span>}
                          </div>
                        )}
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className={styles.blogEmptyCard}>
                <BookOpen size={28} color="#c65d75" aria-hidden="true" />
                <div>
                  <h3 className={styles.blogEmptyTitle}>Explore the SORA Learning Hub</h3>
                  <p className={styles.blogEmptyDesc}>
                    Browse evidence-based guides on fertility awareness, PCOS, ovulation, and preparing for specialist consultations.
                  </p>
                </div>
                <Link href="/blog" className={styles.btnPrimary}>
                  Open Learning Hub
                </Link>
              </div>
            )}
          </div>
        </section>

        {/* SECTION 5: MAIN CONVERSION CTA */}
        <section className={styles.ctaSection}>
          <div className={styles.sectionInner}>
            <div className={styles.ctaBanner}>
              <svg
                className={`${styles.ctaBotanical} ${styles.ctaBotanicalLeft}`}
                viewBox="0 0 180 180"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M25 160C45 110 72 78 122 46M62 112C50 85 55 56 76 38C88 64 82 94 62 112ZM92 84C112 68 142 68 158 84C134 102 108 100 92 84ZM76 128C96 116 124 120 140 138C114 150 90 144 76 128Z"
                  stroke="#783447"
                  strokeWidth="1.35"
                  strokeOpacity="0.22"
                />
              </svg>

              <div className={styles.ctaCenter}>
                <h2 className={styles.ctaHeadline}>Ready to understand your fertility?</h2>
                <Link href="/fertility-assessment" className={styles.ctaPrimaryBtn}>
                  <span>Start Your Fertility Assessment</span>
                  <ArrowRight size={17} aria-hidden="true" />
                </Link>
                <div className={styles.ctaTrustRow}>
                  <span className={styles.ctaTrustItem}>
                    <Clock size={14} aria-hidden="true" />
                    Takes 3 minutes
                  </span>
                  <span className={styles.ctaTrustSep} aria-hidden="true" />
                  <span className={styles.ctaTrustItem}>
                    <ShieldCheck size={14} aria-hidden="true" />
                    Private &amp; secure
                  </span>
                  <span className={styles.ctaTrustSep} aria-hidden="true" />
                  <span className={styles.ctaTrustItem}>
                    <FileCheck2 size={14} aria-hidden="true" />
                    Get personalised insights
                  </span>
                </div>
              </div>

              <svg
                className={`${styles.ctaBotanical} ${styles.ctaBotanicalRight}`}
                viewBox="0 0 180 180"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M155 160C135 110 108 78 58 46M118 112C130 85 125 56 104 38C92 64 98 94 118 112ZM88 84C68 68 38 68 22 84C46 102 72 100 88 84ZM104 128C84 116 56 120 40 138C66 150 90 144 104 128Z"
                  stroke="#783447"
                  strokeWidth="1.35"
                  strokeOpacity="0.22"
                />
              </svg>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
