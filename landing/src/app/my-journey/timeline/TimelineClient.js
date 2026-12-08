"use client";

import { useMemo, useState } from "react";
import {
  CalendarDays,
  FolderLock,
  NotebookPen,
  Pill,
  Search,
  Stethoscope,
} from "lucide-react";
import { EmptyState } from "@/components/journey/JourneyPrimitives";
import styles from "../journey.module.css";

const FILTERS = [
  { id: "all", label: "All Activity" },
  { id: "cycle", label: "Cycles" },
  { id: "journal", label: "Journal" },
  { id: "medication", label: "Medications" },
  { id: "document", label: "Documents" },
  { id: "appointment", label: "Appointments" },
];

const TYPE_ICONS = {
  cycle: CalendarDays,
  journal: NotebookPen,
  medication: Pill,
  document: FolderLock,
  appointment: Stethoscope,
};

export default function TimelineClient({ timeline = [] }) {
  const [filter, setFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return timeline.filter((item) => {
      if (filter !== "all" && String(item.type || "").toLowerCase() !== filter) return false;
      if (!q) return true;
      return `${item.title || ""} ${item.detail || ""} ${item.date || ""}`.toLowerCase().includes(q);
    });
  }, [timeline, filter, searchQuery]);

  return (
    <div style={{ display: "grid", gap: "18px" }}>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
        }}
      >
        <div role="tablist" aria-label="Filter timeline activity" style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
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
                  borderRadius: "999px",
                  border: `1px solid ${active ? "#B85D6F" : "#E6DDD3"}`,
                  background: active ? "#B85D6F" : "#FFFFFF",
                  color: active ? "#FFFFFF" : "#3C1628",
                  fontSize: "0.84rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        <div style={{ position: "relative" }}>
          <Search size={14} style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)", color: "#7C6D73" }} />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search timeline..."
            aria-label="Search timeline events"
            className={styles.input}
            style={{ paddingLeft: "30px", width: "220px" }}
          />
        </div>
      </div>

      <section className={styles.card} style={{ marginBottom: 0 }}>
        {filtered.length === 0 ? (
          <EmptyState
            title={timeline.length === 0 ? "Your timeline is empty" : "No matching activity"}
            description={
              timeline.length === 0
                ? "Add a cycle record, daily check-in, medication, document, or appointment to populate your chronological timeline."
                : "Try selecting All Activity or clearing your search filter."
            }
          />
        ) : (
          <div style={{ display: "flex", flexDirection: "column" }}>
            {filtered.map((item, idx) => {
              const typeKey = String(item.type || "").toLowerCase();
              const Icon = TYPE_ICONS[typeKey] || CalendarDays;
              const isCycle = typeKey === "cycle";
              return (
                <div
                  key={item.id}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "92px 30px 1fr",
                    gap: "12px",
                    alignItems: "start",
                    paddingBottom: idx === filtered.length - 1 ? 0 : "20px",
                  }}
                >
                  <div style={{ fontSize: "0.78rem", fontWeight: 600, color: "#5C5658", paddingTop: "6px" }}>
                    {item.date}
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", height: "100%" }}>
                    <span
                      style={{
                        width: "26px",
                        height: "26px",
                        borderRadius: "50%",
                        background: isCycle ? "#F8ECEE" : "#EDF2EE",
                        color: isCycle ? "#B85D6F" : "#5E7C6B",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      <Icon size={13} aria-hidden="true" />
                    </span>
                    {idx < filtered.length - 1 && (
                      <span
                        style={{
                          width: "1px",
                          flex: 1,
                          minHeight: "22px",
                          background: "#E6DDD3",
                          marginTop: "6px",
                        }}
                      />
                    )}
                  </div>
                  <div style={{ paddingTop: "2px" }}>
                    <div style={{ fontSize: "0.95rem", fontWeight: 700, color: "#3C1628" }}>{item.title}</div>
                    {item.detail && (
                      <div style={{ fontSize: "0.86rem", color: "#5C5658", marginTop: "3px" }}>
                        {item.detail}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
