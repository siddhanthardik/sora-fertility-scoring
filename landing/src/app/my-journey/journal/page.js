"use client";

import { useCallback, useEffect, useState } from "react";
import { Lock, Trash2 } from "lucide-react";
import styles from "../journey.module.css";

const SYMPTOM_OPTIONS = [
  "Cramps",
  "Fatigue",
  "Bloating",
  "Headache",
  "Mood changes",
  "Breast tenderness",
  "Spotting",
  "Sleep disruption",
];

export default function DailyJournalPage() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [entryDate, setEntryDate] = useState(new Date().toISOString().slice(0, 10));
  const [symptoms, setSymptoms] = useState([]);
  const [mood, setMood] = useState("");
  const [energyLevel, setEnergyLevel] = useState("3");
  const [notes, setNotes] = useState("");

  const loadEntries = useCallback(async () => {
    try {
      const res = await fetch("/api/my-journey/journal");
      const data = await res.json();
      if (res.ok && data.success) setEntries(data.entries || []);
    } catch {
      setError("Unable to load journal entries.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/my-journey/journal")
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (active && ok && data.success) setEntries(data.entries || []);
      })
      .catch(() => {
        if (active) setError("Unable to load journal entries.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const toggleSymptom = (sym) => {
    setSymptoms((prev) =>
      prev.includes(sym) ? prev.filter((s) => s !== sym) : [...prev, sym]
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;
    setError("");
    setSaving(true);
    try {
      const res = await fetch("/api/my-journey/journal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entry_date: entryDate,
          symptoms,
          mood,
          energy_level: Number(energyLevel),
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Failed to save entry.");
      setNotes("");
      await loadEntries();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    await fetch(`/api/my-journey/journal?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadEntries();
  };

  return (
    <div>
      <header className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Daily Journal</h1>
        <p className={styles.pageSubtitle}>
          Record daily physical signals, mood, energy, and personal reflections in a calm private log.
        </p>
      </header>

      <div className={styles.twoColSplit}>
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Daily Check-In</h2>
          {error && <div className={styles.errorBanner} role="alert">{error}</div>}
          <form onSubmit={handleSave}>
            <div style={{ marginBottom: "16px" }}>
              <label htmlFor="entryDate" className={styles.label}>Entry Date *</label>
              <input id="entryDate" type="date" required value={entryDate} onChange={(e) => setEntryDate(e.target.value)} className={styles.input} />
            </div>

            <div style={{ marginBottom: "16px" }}>
              <span className={styles.label}>Physical Signals &amp; Symptoms</span>
              <div className={styles.chipGroup}>
                {SYMPTOM_OPTIONS.map((sym) => (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => toggleSymptom(sym)}
                    className={`${styles.chip} ${symptoms.includes(sym) ? styles.chipActive : ""}`}
                  >
                    {sym}
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.formRow}>
              <div>
                <label htmlFor="mood" className={styles.label}>Mood</label>
                <select id="mood" value={mood} onChange={(e) => setMood(e.target.value)} className={styles.select}>
                  <option value="">Select mood (optional)</option>
                  <option value="Calm">Calm</option>
                  <option value="Hopeful">Hopeful</option>
                  <option value="Neutral">Neutral</option>
                  <option value="Tired">Tired</option>
                  <option value="Anxious">Anxious</option>
                  <option value="Overwhelmed">Overwhelmed</option>
                </select>
              </div>
              <div>
                <span className={styles.label}>Energy Level (1–5)</span>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "6px" }}>
                  {["1", "2", "3", "4", "5"].map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setEnergyLevel(lvl)}
                      style={{
                        padding: "9px 0",
                        borderRadius: "8px",
                        border: energyLevel === lvl ? "1px solid #b85d6f" : "1px solid #e6ddd3",
                        background: energyLevel === lvl ? "#f8ecee" : "#ffffff",
                        color: energyLevel === lvl ? "#b85d6f" : "#242124",
                        fontWeight: energyLevel === lvl ? 700 : 500,
                        cursor: "pointer",
                        fontSize: "0.88rem",
                      }}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div style={{ marginBottom: "18px" }}>
              <label htmlFor="journalNotes" className={styles.label}>Personal Notes</label>
              <textarea id="journalNotes" value={notes} onChange={(e) => setNotes(e.target.value)} className={styles.textarea} placeholder="How did your body feel today? Note any subtle shifts, rest, or reflections..." />
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button type="submit" disabled={saving} className={styles.btnPrimary}>
                {saving ? "Saving..." : "Save Entry"}
              </button>
            </div>
          </form>
        </section>

        <section className={styles.card}>
          <div className={styles.cardTitle}>
            <span>Recent Entries</span>
            <span style={{ fontSize: "0.75rem", fontWeight: 600, padding: "3px 9px", borderRadius: "999px", background: "#faf7f2", border: "1px solid #e6ddd3", color: "#5c5658" }}>
              {entries.length} {entries.length === 1 ? "entry" : "entries"}
            </span>
          </div>
          {loading ? (
            <p className={styles.emptyText}>Loading entries...</p>
          ) : entries.length === 0 ? (
            <p className={styles.emptyText}>No journal entries recorded yet.</p>
          ) : (
            entries.map((entry) => (
              <div key={entry.id} className={styles.listItem}>
                <div>
                  <strong>{entry.entry_date}</strong>
                  <div style={{ fontSize: "0.82rem", color: "#5c5658", marginTop: "2px" }}>
                    {[
                      entry.mood ? entry.mood : null,
                      entry.energy_level ? `Energy ${entry.energy_level}/5` : null,
                    ]
                      .filter(Boolean)
                      .join(" • ")}
                  </div>
                  {Array.isArray(entry.symptoms) && entry.symptoms.length > 0 && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "5px", marginTop: "6px" }}>
                      {entry.symptoms.map((sym) => (
                        <span key={sym} style={{ fontSize: "0.72rem", padding: "2px 8px", borderRadius: "999px", background: "#faf7f2", border: "1px solid #e6ddd3", color: "#5c5658" }}>
                          {sym}
                        </span>
                      ))}
                    </div>
                  )}
                  {entry.notes && <div style={{ fontSize: "0.86rem", marginTop: "6px", color: "#242124" }}>{entry.notes}</div>}
                </div>
                <button type="button" onClick={() => handleDelete(entry.id)} className={styles.btnDanger} aria-label="Delete journal entry">
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              </div>
            ))
          )}
          <div style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "16px", paddingTop: "12px", borderTop: "1px solid #f4efe8", fontSize: "0.78rem", color: "#7d7678" }}>
            <Lock size={13} aria-hidden="true" />
            <span>Your journal entries are private and encrypted.</span>
          </div>
        </section>
      </div>
    </div>
  );
}
