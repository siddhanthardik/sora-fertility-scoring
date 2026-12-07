"use client";

import { useMemo, useState } from "react";
import styles from "../journey.module.css";

const FILTERS = [
  { id: "all", label: "All Activity" },
  { id: "cycle", label: "Cycles" },
  { id: "journal", label: "Journal" },
  { id: "medication", label: "Medications" },
  { id: "document", label: "Documents" },
  { id: "appointment", label: "Appointments" },
];

export default function TimelineClient({ timeline = [] }) {
  const [filter, setFilter] = useState("all");

  const filtered = useMemo(() => {
    if (filter === "all") return timeline;
    return timeline.filter((item) => String(item.type || "").toLowerCase() === filter);
  }, [timeline, filter]);

  return (
    <div>
      <div
        role="tablist"
        aria-label="Filter timeline activity"
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "8px",
          marginBottom: "20px",
        }}
      >
        {FILTERS.map((f) => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(f.id)}
              style={{
                padding: "7px 14px",
                borderRadius: "8px",
                border: `1px solid ${active ? "#b85d6f" : "#e6ddd3"}`,
                background: active ? "#b85d6f" : "#ffffff",
                color: active ? "#ffffff" : "#242124",
                fontSize: "0.85rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      <section className={styles.card}>
        {filtered.length === 0 ? (
          <p className={styles.emptyText}>
            {timeline.length === 0
              ? "Your timeline is empty. Add your first cycle record, daily check-in, medication, document, or appointment to see it here."
              : "No entries match this category filter yet."}
          </p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column" }}>
            {filtered.map((item, idx) => (
              <div
                key={item.id}
                style={{
                  display: "grid",
                  gridTemplateColumns: "96px 20px 1fr",
                  gap: "12px",
                  alignItems: "start",
                  paddingBottom: idx === filtered.length - 1 ? 0 : "22px",
                }}
              >
                <div style={{ fontSize: "0.78rem", fontWeight: 600, color: "#5c5658", paddingTop: "3px" }}>
                  {item.date}
                </div>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", height: "100%" }}>
                  <span
                    style={{
                      width: "10px",
                      height: "10px",
                      borderRadius: "50%",
                      border: `2px solid ${item.type === "cycle" ? "#b85d6f" : "#5e7c6b"}`,
                      background: "#ffffff",
                      marginTop: "5px",
                      flexShrink: 0,
                    }}
                  />
                  {idx < filtered.length - 1 && (
                    <span style={{ width: "1px", flex: 1, minHeight: "32px", background: "#e6ddd3", marginTop: "6px" }} />
                  )}
                </div>
                <div style={{ paddingBottom: "8px", borderBottom: idx < filtered.length - 1 ? "1px solid #f4efe8" : "none" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "4px" }}>
                    <span
                      style={{
                        fontSize: "0.72rem",
                        fontWeight: 700,
                        textTransform: "uppercase",
                        letterSpacing: "0.04em",
                        color: item.type === "cycle" ? "#b85d6f" : "#5e7c6b",
                        background: item.type === "cycle" ? "#f8ecee" : "#edf2ee",
                        padding: "2px 8px",
                        borderRadius: "6px",
                      }}
                    >
                      {item.type}
                    </span>
                    {item.subtitle && (
                      <span style={{ fontSize: "0.8rem", color: "#5c5658" }}>{item.subtitle}</span>
                    )}
                  </div>
                  <strong style={{ display: "block", fontSize: "0.98rem", color: "#242124", marginBottom: "4px" }}>
                    {item.title}
                  </strong>
                  {item.detail && (
                    <p style={{ margin: 0, fontSize: "0.88rem", color: "#5c5658", lineHeight: 1.55 }}>
                      {item.detail}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
