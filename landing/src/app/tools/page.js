"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Activity,
  Baby,
  CalendarDays,
  CalendarHeart,
  CheckCircle2,
  ChevronRight,
  Clock,
  HeartPulse,
  Scale,
  Search,
  Snowflake,
} from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import AdsterraAd from "../components/AdsterraAd";

const TOOL_CATEGORIES = [
  "Fertility Assessment",
  "PCOS & Hormonal Health",
  "Cycle & Ovulation",
  "Fertility Planning",
  "Pregnancy Planning",
];

const ALL_TOOLS = [
  {
    id: "fertility-assessment",
    title: "Fertility Assessment",
    description:
      "Understand your reproductive health through a structured risk-awareness check covering cycle history, medical background, and lifestyle factors.",
    category: "Fertility Assessment",
    href: "/fertility-assessment",
    icon: HeartPulse,
    time: "Approx. 5 min",
    features: ["Free", "No Login Required", "Instant Summary"],
  },
  {
    id: "pcos-assessment",
    title: "PCOS Risk Assessment",
    description:
      "Evaluate menstrual, hormonal, and metabolic symptom patterns to support informed conversations with a healthcare provider.",
    category: "PCOS & Hormonal Health",
    href: "/pcos-assessment",
    icon: Activity,
    time: "Approx. 3 min",
    features: ["Free", "No Login Required", "Symptom Breakdown"],
  },
  {
    id: "bmi-calculator",
    title: "BMI Fertility Calculator",
    description:
      "Calculate your Body Mass Index and review balanced context on how weight metrics relate to hormonal health and their limitations.",
    category: "PCOS & Hormonal Health",
    href: "/tools/bmi-calculator",
    icon: Scale,
    time: "Approx. 1 min",
    features: ["Free", "No Login Required", "Educational Context"],
  },
  {
    id: "period-calculator",
    title: "Period Calculator",
    description:
      "Estimate your upcoming period dates and projected cycle windows based on your typical cycle length.",
    category: "Cycle & Ovulation",
    href: "/tools/period-calculator",
    icon: CalendarDays,
    time: "Approx. 1 min",
    features: ["Free", "No Login Required", "Cycle Estimates"],
  },
  {
    id: "ovulation-calculator",
    title: "Ovulation Calculator",
    description:
      "Estimate your fertile window and likely ovulation days to help plan around your cycle.",
    category: "Cycle & Ovulation",
    href: "/tools/ovulation-calculator",
    icon: CalendarHeart,
    time: "Approx. 2 min",
    features: ["Free", "No Login Required", "Visual Calendar"],
  },
  {
    id: "egg-freezing-planner",
    title: "Egg Freezing Planner",
    description:
      "Explore how age and timeline considerations relate to fertility preservation, with an optional downloadable PDF summary.",
    category: "Fertility Planning",
    href: "/tools/egg-freezing-planner",
    icon: Snowflake,
    time: "Approx. 4 min",
    features: ["Free", "No Login Required", "Optional PDF"],
  },
  {
    id: "due-date-calculator",
    title: "Due Date Calculator",
    description:
      "Estimate pregnancy due dates and weekly milestones for natural conception, IUI, or IVF transfer dates.",
    category: "Pregnancy Planning",
    href: "/tools/due-date-calculator",
    icon: Baby,
    time: "Approx. 1 min",
    features: ["Free", "No Login Required", "Natural, IUI & IVF"],
  },
];

export default function ToolsHub() {
  const [searchTerm, setSearchTerm] = useState("");

  const filteredTools = ALL_TOOLS.filter(
    (tool) =>
      tool.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tool.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tool.category.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        background: "#faf7f2",
        color: "#242124",
      }}
    >
      <Navbar />

      <section
        style={{
          background: "#f4efe8",
          borderBottom: "1px solid #e9e2d9",
        }}
        className="tools-hub-hero"
      >
        <div style={{ maxWidth: "760px", margin: "0 auto", textAlign: "center" }}>
          <span
            style={{
              display: "inline-block",
              background: "#f8ecee",
              color: "#b85d6f",
              border: "1px solid #e8c9cf",
              fontSize: "12px",
              fontWeight: 600,
              padding: "6px 14px",
              borderRadius: "9999px",
              marginBottom: "16px",
            }}
          >
            Free Reproductive-Health Tools
          </span>
          <h1
            style={{
              fontFamily: "var(--font-display)",
              fontSize: "clamp(1.85rem, 4vw, 2.6rem)",
              color: "#242124",
              fontWeight: 700,
              margin: "0 0 14px 0",
              letterSpacing: "-0.02em",
            }}
          >
            SORA Fertility Tools Directory
          </h1>
          <p
            style={{
              fontSize: "1.05rem",
              color: "#5c5658",
              margin: "0 0 28px 0",
              lineHeight: 1.6,
            }}
          >
            Private, free assessments and calculators designed to help you explore your cycle, hormonal health, and fertility timeline.
          </p>

          <div style={{ position: "relative", maxWidth: "560px", margin: "0 auto" }}>
            <Search
              size={19}
              color="#7d7678"
              aria-hidden="true"
              style={{
                position: "absolute",
                left: "18px",
                top: "50%",
                transform: "translateY(-50%)",
              }}
            />
            <input
              type="text"
              aria-label="Search fertility tools"
              placeholder="Search tools by name or topic..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                width: "100%",
                padding: "16px 18px 16px 48px",
                borderRadius: "14px",
                border: "1px solid #d6ccc0",
                background: "#ffffff",
                color: "#242124",
                fontSize: "1rem",
                boxShadow: "0 4px 16px rgba(36, 33, 36, 0.04)",
                outline: "none",
                boxSizing: "border-box",
              }}
            />
          </div>
        </div>
      </section>

      <main className="toolsLayout tool-page-wrapper" style={{ flex: 1 }}>
        <div className="toolsContent">
          {TOOL_CATEGORIES.map((category, index) => {
            const categoryTools = filteredTools.filter(
              (t) => t.category === category
            );
            if (categoryTools.length === 0) return null;

            return (
              <section key={category} style={{ marginBottom: "52px" }}>
                <h2
                  style={{
                    fontFamily: "var(--font-display)",
                    fontSize: "1.45rem",
                    fontWeight: 700,
                    color: "#242124",
                    margin: "0 0 20px 0",
                    borderBottom: "1px solid #e9e2d9",
                    paddingBottom: "10px",
                  }}
                >
                  {category}
                </h2>
                <div className="tools-card-grid">
                  {categoryTools.map((tool) => (
                    <ToolCard key={tool.id} tool={tool} />
                  ))}
                </div>
                {index === 0 && (
                  <div style={{ marginTop: "40px" }}>
                    <AdsterraAd size="728x90" className="ad-desktop-only" />
                    <AdsterraAd size="300x250" className="ad-mobile-only" />
                  </div>
                )}
              </section>
            );
          })}

          {filteredTools.length === 0 && (
            <div
              style={{
                textAlign: "center",
                padding: "56px 24px",
                background: "#ffffff",
                borderRadius: "18px",
                border: "1px solid #e9e2d9",
                color: "#5c5658",
              }}
            >
              <Search
                size={40}
                color="#7d7678"
                aria-hidden="true"
                style={{ margin: "0 auto 14px" }}
              />
              <p style={{ fontSize: "1.05rem", margin: 0 }}>
                No tools found matching &quot;{searchTerm}&quot;
              </p>
            </div>
          )}

          <div
            style={{
              background: "#ffffff",
              border: "1px solid #e9e2d9",
              borderRadius: "16px",
              padding: "20px 24px",
              fontSize: "0.85rem",
              color: "#5c5658",
              lineHeight: 1.6,
            }}
          >
            <strong style={{ color: "#242124" }}>Informational Note:</strong>{" "}
            Estimates and awareness summaries generated by these tools are for educational planning only and are not a substitute for clinical diagnosis or medical advice.
          </div>
        </div>

        <aside>
          <AdsterraAd size="300x250" />
        </aside>
      </main>

      <Footer />
    </div>
  );
}

function ToolCard({ tool }) {
  const [isHovered, setIsHovered] = useState(false);
  const Icon = tool.icon;

  return (
    <Link
      href={tool.href}
      style={{ textDecoration: "none", display: "block", height: "100%" }}
    >
      <article
        style={{
          background: "#ffffff",
          borderRadius: "18px",
          padding: "26px",
          display: "flex",
          flexDirection: "column",
          boxShadow: isHovered
            ? "0 12px 28px rgba(36, 33, 36, 0.08)"
            : "0 4px 16px rgba(36, 33, 36, 0.04)",
          transform: isHovered ? "translateY(-3px)" : "none",
          transition: "all 0.25s ease",
          cursor: "pointer",
          border: "1px solid",
          borderColor: isHovered ? "#e8c9cf" : "#e9e2d9",
          height: "100%",
          boxSizing: "border-box",
        }}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "16px",
            marginBottom: "16px",
          }}
        >
          <div
            style={{
              width: "52px",
              height: "52px",
              background: "#f8ecee",
              color: "#b85d6f",
              borderRadius: "14px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <Icon size={26} aria-hidden="true" />
          </div>
          <div>
            <h3
              style={{
                fontFamily: "var(--font-display)",
                fontSize: "1.15rem",
                fontWeight: 700,
                color: "#242124",
                margin: "0 0 4px 0",
              }}
            >
              {tool.title}
            </h3>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                fontSize: "0.78rem",
                color: "#5e7c6b",
                fontWeight: 600,
              }}
            >
              <Clock size={13} aria-hidden="true" /> {tool.time}
            </span>
          </div>
        </div>

        <p
          style={{
            margin: "0 0 20px 0",
            color: "#5c5658",
            fontSize: "0.92rem",
            lineHeight: 1.6,
            flex: 1,
          }}
        >
          {tool.description}
        </p>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "8px",
            marginBottom: "22px",
          }}
        >
          {tool.features.map((feature) => (
            <span
              key={feature}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                fontSize: "0.78rem",
                color: "#395745",
                background: "#edf2ee",
                padding: "4px 10px",
                borderRadius: "9999px",
                fontWeight: 500,
              }}
            >
              <CheckCircle2 size={13} aria-hidden="true" /> {feature}
            </span>
          ))}
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid #f4efe8",
            paddingTop: "16px",
            marginTop: "auto",
          }}
        >
          <span
            style={{
              fontSize: "0.84rem",
              fontWeight: 600,
              color: "#7d7678",
            }}
          >
            {tool.category}
          </span>
          <span
            style={{
              color: isHovered ? "#ffffff" : "#b85d6f",
              background: isHovered ? "#b85d6f" : "#f8ecee",
              padding: "8px 16px",
              borderRadius: "10px",
              fontWeight: 600,
              fontSize: "0.86rem",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              transition: "all 0.2s ease",
            }}
          >
            Use Tool <ChevronRight size={15} aria-hidden="true" />
          </span>
        </div>
      </article>
    </Link>
  );
}
