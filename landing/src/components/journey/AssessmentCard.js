"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";

export default function AssessmentCard({
  title,
  description,
  features = [],
  ctaLabel,
  ctaHref,
  onStart,
  badge,
  latestDate,
  accentColor = "#B85D6F",
  tintColor = "#F8ECEE",
}) {
  return (
    <article
      style={{
        background: "#FFFFFF",
        border: "1px solid #E9E2D9",
        borderRadius: "18px",
        padding: "24px",
        display: "flex",
        flexDirection: "column",
        gap: "14px",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
        <span
          style={{
            fontSize: "0.72rem",
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.05em",
            padding: "4px 10px",
            borderRadius: "999px",
            background: tintColor,
            color: accentColor,
          }}
        >
          {badge || "Guided Assessment"}
        </span>
        {latestDate && (
          <span style={{ fontSize: "0.76rem", color: "#5E7C6B", fontWeight: 600 }}>
            Last completed: {latestDate}
          </span>
        )}
      </div>

      <div>
        <h2
          style={{
            margin: "0 0 8px",
            fontFamily: "var(--font-display, Georgia, serif)",
            fontSize: "1.32rem",
            color: "#3C1628",
          }}
        >
          {title}
        </h2>
        <p style={{ margin: 0, fontSize: "0.9rem", color: "#5C5658", lineHeight: 1.55 }}>
          {description}
        </p>
      </div>

      <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: "8px" }}>
        {features.map((feat) => (
          <li
            key={feat}
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: "8px",
              fontSize: "0.84rem",
              color: "#3C1628",
            }}
          >
            <CheckCircle2 size={15} color="#5E7C6B" style={{ marginTop: "2px", flexShrink: 0 }} aria-hidden="true" />
            <span>{feat}</span>
          </li>
        ))}
      </ul>

      <div style={{ marginTop: "auto", paddingTop: "8px" }}>
        {onStart ? (
          <button
            type="button"
            onClick={onStart}
            style={{
              width: "100%",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "8px",
              padding: "11px 16px",
              borderRadius: "10px",
              border: "none",
              background: "#3C1628",
              color: "#FFFFFF",
              fontSize: "0.88rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <span>{ctaLabel}</span>
            <ArrowRight size={15} aria-hidden="true" />
          </button>
        ) : (
          <Link
            href={ctaHref}
            style={{
              width: "100%",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "8px",
              padding: "11px 16px",
              borderRadius: "10px",
              background: "#3C1628",
              color: "#FFFFFF",
              fontSize: "0.88rem",
              fontWeight: 600,
              textDecoration: "none",
              boxSizing: "border-box",
            }}
          >
            <span>{ctaLabel}</span>
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        )}
      </div>
    </article>
  );
}
