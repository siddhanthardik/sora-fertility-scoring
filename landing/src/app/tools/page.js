"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Baby,
  CalendarDays,
  CalendarHeart,
  FolderLock,
  HeartPulse,
  Scale,
  Search,
  Snowflake,
} from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import AdsterraAd from "../components/AdsterraAd";
import styles from "./toolsDirectory.module.css";

const TABS = [
  { id: "all", label: "All Tools" },
  { id: "cycle", label: "Cycle & Ovulation" },
  { id: "planning", label: "Pregnancy & Preservation" },
  { id: "assessments", label: "Assessments" },
];

const ALL_TOOLS = [
  {
    id: "period-calculator",
    title: "Period Calculator",
    description: "Predict upcoming menstrual cycles and luteal windows.",
    group: "cycle",
    href: "/tools/period-calculator",
    icon: CalendarDays,
    badge: "Free • No Signup",
  },
  {
    id: "ovulation-calculator",
    title: "Ovulation Calculator",
    description: "Estimate your fertile window based on cycle length and luteal phase.",
    group: "cycle",
    href: "/tools/ovulation-calculator",
    icon: CalendarHeart,
    badge: "Free • No Signup",
  },
  {
    id: "due-date-calculator",
    title: "Due Date Calculator (Natural, IUI & IVF)",
    description: "Calculate estimated delivery milestones from LMP, transfer, or conception.",
    group: "planning",
    href: "/tools/due-date-calculator",
    icon: Baby,
    badge: "Free • No Signup",
  },
  {
    id: "egg-freezing-planner",
    title: "Egg Freezing Planner (with PDF summary)",
    description: "Explore age-based preservation considerations and timeline milestones.",
    group: "planning",
    href: "/tools/egg-freezing-planner",
    icon: Snowflake,
    badge: "Free • PDF Summary",
  },
  {
    id: "bmi-calculator",
    title: "BMI Calculator",
    description: "Reference body mass index alongside reproductive health context.",
    group: "cycle",
    href: "/tools/bmi-calculator",
    icon: Scale,
    badge: "Free • No Signup",
  },
  {
    id: "fertility-assessment",
    title: "Fertility Assessment",
    description: "Structured overview of cycle regularity and reproductive markers.",
    group: "assessments",
    href: "/fertility-assessment",
    icon: HeartPulse,
    badge: "4 min • Private",
  },
  {
    id: "pcos-assessment",
    title: "PCOS Assessment",
    description: "Structured symptom check based on Rotterdam clinical criteria.",
    group: "assessments",
    href: "/pcos-assessment",
    icon: Activity,
    badge: "Screening • Private",
  },
];

export default function ToolsDirectoryPage() {
  const [activeTab, setActiveTab] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");

  const filteredTools = ALL_TOOLS.filter((tool) => {
    const matchesTab = activeTab === "all" || tool.group === activeTab;
    const q = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !q ||
      tool.title.toLowerCase().includes(q) ||
      tool.description.toLowerCase().includes(q);
    return matchesTab && matchesSearch;
  });

  return (
    <div className={styles.page}>
      <Navbar />

      <main className={styles.main}>
        <div className={styles.heroRow}>
          <div>
            <span className={styles.eyebrow}>Free Planning Tools</span>
            <h1 className={styles.title}>
              Clarity for every stage of your cycle and planning
            </h1>
          </div>
          <p className={styles.heroDesc}>
            Evidence-informed calculators and clinical screening guides. Every tool is free, private, and requires no account.
          </p>
        </div>

        <div className={styles.filterBar}>
          <div className={styles.tabs} role="tablist" aria-label="Filter tools by category">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`${styles.tab} ${activeTab === tab.id ? styles.tabActive : ""}`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className={styles.searchWrap}>
            <Search size={15} className={styles.searchIcon} aria-hidden="true" />
            <input
              type="text"
              aria-label="Search fertility tools"
              placeholder="Search tools..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={styles.searchInput}
            />
          </div>
        </div>

        <div className={styles.contentGrid}>
          <div>
            {filteredTools.length === 0 ? (
              <div
                style={{
                  textAlign: "center",
                  padding: "48px 24px",
                  background: "#ffffff",
                  border: "1px solid #e6ddd3",
                  borderRadius: "12px",
                  color: "#5c5658",
                }}
              >
                No tools match &ldquo;{searchTerm}&rdquo;. Try clearing the search or switching categories.
              </div>
            ) : (
              <div className={styles.toolsGrid}>
                {filteredTools.map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <Link key={tool.id} href={tool.href} className={styles.toolCard}>
                      <div className={styles.toolTop}>
                        <div className={styles.toolIcon}>
                          <Icon size={18} aria-hidden="true" />
                        </div>
                        <span className={styles.toolBadge}>{tool.badge}</span>
                      </div>
                      <h2 className={styles.toolTitle}>{tool.title}</h2>
                      <p className={styles.toolDesc}>{tool.description}</p>
                      <span className={styles.toolFooter}>
                        Open Tool <ArrowRight size={14} aria-hidden="true" />
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          <aside className={styles.sidebar}>
            <div className={styles.journeyCard}>
              <div className={styles.toolIcon}>
                <FolderLock size={18} aria-hidden="true" />
              </div>
              <h2 className={styles.journeyTitle}>My Journey</h2>
              <p className={styles.journeyDesc}>
                Keep your cycle records, lab notes, and questions in one encrypted space.
              </p>
              <Link href="/my-journey" className={styles.journeyBtn}>
                Open My Journey
              </Link>
            </div>

            <AdsterraAd size="300x250" className="ad-desktop-only" />
            <AdsterraAd size="300x250" className="ad-mobile-only" />
          </aside>
        </div>

        <section className={styles.faqSection}>
          <span className={styles.eyebrow}>How These Tools Help</span>
          <h2 className={styles.faqTitle}>
            Designed for clarity, privacy, and clinical conversations
          </h2>

          <div className={styles.faqGrid}>
            <div className={styles.faqItem}>
              <h3>Are my cycle dates and assessment answers stored?</h3>
              <p>
                No. All calculators and screening assessments run directly in your browser without requiring an account. If you choose to save results, you can export a summary or store them privately inside My Journey.
              </p>
            </div>
            <div className={styles.faqItem}>
              <h3>How accurate are the ovulation and due date estimates?</h3>
              <p>
                Our calculators use established clinical formulas—accounting for luteal phase variations, IUI timing, and IVF embryo transfer dates. Estimates are best used as a baseline alongside clinical guidance.
              </p>
            </div>
            <div className={styles.faqItem}>
              <h3>Can I share these summaries with my physician?</h3>
              <p>
                Yes. Tools like the Egg Freezing Planner and PCOS Assessment are structured around clinical criteria so you can bring organized notes and targeted questions to your OB/GYN or reproductive endocrinologist.
              </p>
            </div>
            <div className={styles.faqItem}>
              <h3>Do these tools replace a medical diagnosis?</h3>
              <p>
                No. SORA planning tools are educational resources meant to help you understand patterns and prepare for care. Always consult a qualified healthcare provider for diagnosis, lab interpretation, and treatment decisions.
              </p>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
