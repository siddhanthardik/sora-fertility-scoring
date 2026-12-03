"use client";

import { useCallback, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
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
        <h1 className={styles.pageTitle}>Daily Health Journal</h1>
        <p className={styles.pageSubtitle}>
          Log daily symptoms, mood, energy levels, and personal reflections privately.
        </p>
      </header>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Daily Check-In</h2>
        {error && <div className={styles.errorBanner} role="alert">{error}</div>}
        <form onSubmit={handleSave}>
          <div className={styles.formRow}>
            <div>
              <label htmlFor="entryDate" className={styles.label}>Date *</label>
              <input id="entryDate" type="date" required value={entryDate} onChange={(e) => setEntryDate(e.target.value)} className={styles.input} />
            </div>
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
          </div>

          <div style={{ marginBottom: "14px" }}>
            <label htmlFor="energy" className={styles.label}>Energy Level (1–5): {energyLevel}</label>
            <input id="energy" type="range" min="1" max="5" value={energyLevel} onChange={(e) => setEnergyLevel(e.target.value)} style={{ width: "100%" }} />
          </div>

          <div style={{ marginBottom: "14px" }}>
            <span className={styles.label}>Symptoms</span>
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

          <div style={{ marginBottom: "16px" }}>
            <label htmlFor="journalNotes" className={styles.label}>Personal Notes</label>
            <textarea id="journalNotes" value={notes} onChange={(e) => setNotes(e.target.value)} className={styles.textarea} placeholder="Write any observations or questions for your next appointment..." />
          </div>

          <button type="submit" disabled={saving} className={styles.btnPrimary}>
            {saving ? "Saving..." : "Save Journal Entry"}
          </button>
        </form>
      </section>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Previous Entries</h2>
        {loading ? (
          <p className={styles.emptyText}>Loading entries...</p>
        ) : entries.length === 0 ? (
          <p className={styles.emptyText}>No journal entries recorded yet.</p>
        ) : (
          entries.map((entry) => (
            <div key={entry.id} className={styles.listItem}>
              <div>
                <strong>{entry.entry_date}</strong>
                <div style={{ fontSize: "0.84rem", color: "#5c5658" }}>
                  {[
                    entry.mood ? `Mood: ${entry.mood}` : null,
                    entry.energy_level ? `Energy: ${entry.energy_level}/5` : null,
                    Array.isArray(entry.symptoms) && entry.symptoms.length > 0
                      ? `Symptoms: ${entry.symptoms.join(", ")}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" • ")}
                </div>
                {entry.notes && <div style={{ fontSize: "0.88rem", marginTop: "4px" }}>{entry.notes}</div>}
              </div>
              <button type="button" onClick={() => handleDelete(entry.id)} className={styles.btnDanger}>
                <Trash2 size={14} aria-hidden="true" /> Delete
              </button>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
