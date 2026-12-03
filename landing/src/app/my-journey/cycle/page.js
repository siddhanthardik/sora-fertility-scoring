"use client";

import { useCallback, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import styles from "../journey.module.css";

function getMonthDays(year, month) {
  const count = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: count }, (_, idx) => {
    const day = idx + 1;
    const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return { day, iso };
  });
}

export default function CycleRecordsPage() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [periodStart, setPeriodStart] = useState("");
  const [periodEnd, setPeriodEnd] = useState("");
  const [flowIntensity, setFlowIntensity] = useState("");
  const [notes, setNotes] = useState("");

  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());

  const loadRecords = useCallback(async () => {
    try {
      const res = await fetch("/api/my-journey/cycle");
      const data = await res.json();
      if (res.ok && data.success) setRecords(data.records || []);
    } catch {
      setError("Unable to load cycle records.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/my-journey/cycle")
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (active && ok && data.success) setRecords(data.records || []);
      })
      .catch(() => {
        if (active) setError("Unable to load cycle records.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (saving) return;
    setError("");
    setSaving(true);
    try {
      const res = await fetch("/api/my-journey/cycle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          period_start: periodStart,
          period_end: periodEnd || null,
          flow_intensity: flowIntensity || null,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Failed to save.");
      setPeriodStart("");
      setPeriodEnd("");
      setFlowIntensity("");
      setNotes("");
      await loadRecords();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    await fetch(`/api/my-journey/cycle?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadRecords();
  };

  const days = getMonthDays(calYear, calMonth);
  const isPeriodDay = (iso) =>
    records.some((r) => {
      const end = r.period_end || r.period_start;
      return iso >= r.period_start && iso <= end;
    });

  return (
    <div>
      <header className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Cycle Records</h1>
        <p className={styles.pageSubtitle}>
          Record your period start and end dates, flow observations, and personal cycle notes.
        </p>
      </header>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Log a Cycle</h2>
        {error && <div className={styles.errorBanner} role="alert">{error}</div>}
        <form onSubmit={handleCreate}>
          <div className={styles.formRow}>
            <div>
              <label htmlFor="periodStart" className={styles.label}>Period Start Date *</label>
              <input id="periodStart" type="date" required value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} className={styles.input} />
            </div>
            <div>
              <label htmlFor="periodEnd" className={styles.label}>Period End Date</label>
              <input id="periodEnd" type="date" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} className={styles.input} />
            </div>
          </div>

          <div className={styles.formRow}>
            <div>
              <label htmlFor="flowIntensity" className={styles.label}>Flow Intensity</label>
              <select id="flowIntensity" value={flowIntensity} onChange={(e) => setFlowIntensity(e.target.value)} className={styles.select}>
                <option value="">Select (optional)</option>
                <option value="spotting">Spotting</option>
                <option value="light">Light</option>
                <option value="moderate">Moderate</option>
                <option value="heavy">Heavy</option>
              </select>
            </div>
            <div>
              <label htmlFor="cycleNotes" className={styles.label}>Notes</label>
              <input id="cycleNotes" type="text" value={notes} onChange={(e) => setNotes(e.target.value)} className={styles.input} placeholder="Optional cycle notes" />
            </div>
          </div>

          <button type="submit" disabled={saving} className={styles.btnPrimary}>
            {saving ? "Saving..." : "Save Cycle Record"}
          </button>
        </form>
      </section>

      <section className={styles.card}>
        <div className={styles.cardTitle}>
          <span>
            Calendar View — {new Date(calYear, calMonth, 1).toLocaleString("en-US", { month: "long", year: "numeric" })}
          </span>
          <div style={{ display: "flex", gap: "8px" }}>
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={() => {
                if (calMonth === 0) { setCalMonth(11); setCalYear((y) => y - 1); }
                else setCalMonth((m) => m - 1);
              }}
            >
              Prev
            </button>
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={() => {
                if (calMonth === 11) { setCalMonth(0); setCalYear((y) => y + 1); }
                else setCalMonth((m) => m + 1);
              }}
            >
              Next
            </button>
          </div>
        </div>
        <div className={styles.calendarGrid}>
          {days.map((d) => (
            <div
              key={d.iso}
              className={`${styles.calendarCell} ${isPeriodDay(d.iso) ? styles.calendarCellPeriod : ""}`}
            >
              {d.day}
            </div>
          ))}
        </div>
      </section>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Cycle History</h2>
        {loading ? (
          <p className={styles.emptyText}>Loading cycle records...</p>
        ) : records.length === 0 ? (
          <p className={styles.emptyText}>No cycle records saved yet.</p>
        ) : (
          records.map((r) => (
            <div key={r.id} className={styles.listItem}>
              <div>
                <strong>{r.period_start}{r.period_end ? ` → ${r.period_end}` : ""}</strong>
                <div style={{ fontSize: "0.84rem", color: "#5c5658" }}>
                  {[r.flow_intensity ? `Flow: ${r.flow_intensity}` : null, r.notes].filter(Boolean).join(" • ") || "No notes"}
                </div>
              </div>
              <button type="button" onClick={() => handleDelete(r.id)} className={styles.btnDanger} aria-label="Delete cycle record">
                <Trash2 size={14} aria-hidden="true" /> Delete
              </button>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
