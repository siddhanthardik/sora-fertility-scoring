"use client";

import Link from "next/link";
import {
  Activity,
  CalendarDays,
  CalendarRange,
  FlaskConical,
  FolderLock,
  NotebookPen,
  Pill,
  Stethoscope,
} from "lucide-react";

export default function QuickActionPanel({
  onOpenOvulationModal,
  onOpenPlanner,
}) {
  const linkActions = [
    { label: "Log Period", href: "/my-journey/cycle", icon: CalendarDays, accent: "#B85D6F", tint: "#F8ECEE" },
    {
      label: "Record Ovulation Test",
      onClick: onOpenOvulationModal,
      icon: FlaskConical,
      accent: "#8B5FA8",
      tint: "#F4EEF8",
    },
    { label: "Write Journal", href: "/my-journey/journal", icon: NotebookPen, accent: "#B85D6F", tint: "#FAF7F2" },
    { label: "Log Symptoms", href: "/my-journey/journal", icon: Activity, accent: "#5E7C6B", tint: "#EDF2EE" },
    { label: "Add Medication", href: "/my-journey/medications", icon: Pill, accent: "#7D4B5E", tint: "#FAF7F2" },
    { label: "Upload Document", href: "/my-journey/reports", icon: FolderLock, accent: "#3C1628", tint: "#FAF7F2" },
    { label: "Add Appointment", href: "/my-journey/appointments", icon: Stethoscope, accent: "#B85D6F", tint: "#FAF7F2" },
    {
      label: "Fertility Planner",
      onClick: onOpenPlanner,
      icon: CalendarRange,
      accent: "#5E7C6B",
      tint: "#EDF2EE",
    },
  ];

  return (
    <section
      aria-label="Quick actions"
      style={{
        background: "#FFFFFF",
        border: "1px solid #E9E2D9",
        borderRadius: "16px",
        padding: "20px",
        display: "flex",
        flexDirection: "column",
        gap: "12px",
      }}
    >
      <h2
        style={{
          margin: 0,
          fontFamily: "var(--font-display, Georgia, serif)",
          fontSize: "1.12rem",
          color: "#3C1628",
        }}
      >
        Quick Actions
      </h2>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
          gap: "8px",
        }}
      >
        {linkActions.map((act) => {
          const Icon = act.icon;
          const cardStyle = {
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "6px",
            padding: "12px 8px",
            borderRadius: "12px",
            border: "1px solid #EFE7DE",
            background: act.tint,
            color: "#3C1628",
            textDecoration: "none",
            fontSize: "0.78rem",
            fontWeight: 600,
            textAlign: "center",
            cursor: "pointer",
            lineHeight: 1.25,
          };

          if (act.onClick) {
            return (
              <button key={act.label} type="button" onClick={act.onClick} style={cardStyle}>
                <Icon size={18} color={act.accent} aria-hidden="true" />
                <span>{act.label}</span>
              </button>
            );
          }

          return (
            <Link key={act.label} href={act.href} style={cardStyle}>
              <Icon size={18} color={act.accent} aria-hidden="true" />
              <span>{act.label}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
