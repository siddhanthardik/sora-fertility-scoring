"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Edit3, Plus, Search, Trash2 } from "lucide-react";
import { formatDisplayDate } from "@/lib/journey/analytics";
import {
  AlertBanner,
  ConfirmDialog,
  EmptyState,
  JourneyPageHeader,
  LoadingSkeleton,
  ModalDialog,
} from "@/components/journey/JourneyPrimitives";
import DailyInsightsCharts from "@/components/journey/DailyInsightsCharts";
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

const MOOD_OPTIONS = ["Calm", "Balanced", "Energised", "Low", "Anxious", "Irritable"];

export default function DailyJournalPage() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [entryDate, setEntryDate] = useState(new Date().toISOString().slice(0, 10));
  const [symptoms, setSymptoms] = useState([]);
  const [mood, setMood] = useState("");
  const [energyLevel, setEnergyLevel] = useState("3");
  const [ovulationTest, setOvulationTest] = useState("");
  const [notes, setNotes] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [moodFilter, setMoodFilter] = useState("all");
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadEntries = useCallback(async () => {
    try {
      const res = await fetch("/api/my-journey/journal");
      const data = await res.json();
      if (res.ok && data.success) setEntries(data.entries || []);
      else setError(data.message || "Unable to load journal entries.");
    } catch {
      setError("Unable to load journal entries.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) loadEntries();
    });
    return () => {
      active = false;
    };
  }, [loadEntries]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((entry) => {
      if (moodFilter !== "all" && String(entry.mood || "").toLowerCase() !== moodFilter.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      const hay = `${entry.entry_date} ${entry.mood || ""} ${(entry.symptoms || []).join(" ")} ${entry.notes || ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [entries, searchQuery, moodFilter]);

  const toggleSymptom = (sym) => {
    setSymptoms((prev) =>
      prev.includes(sym) ? prev.filter((s) => s !== sym) : [...prev, sym]
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;
    setError("");
    setNotice("");
    setSaving(true);
    try {
      const cleanSymptoms = symptoms.filter(
        (s) => !String(s).toLowerCase().startsWith("ovulation test:")
      );
      const nextSymptoms = ovulationTest
        ? [...cleanSymptoms, `Ovulation Test: ${ovulationTest}`]
        : cleanSymptoms;
      const res = await fetch("/api/my-journey/journal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entry_date: entryDate,
          symptoms: nextSymptoms,
          mood,
          energy_level: Number(energyLevel),
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Failed to save entry.");
      setNotes("");
      setSymptoms([]);
      setOvulationTest("");
      setNotice("Journal entry saved.");
      await loadEntries();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!editing || saving) return;
    setError("");
    setNotice("");
    setSaving(true);
    try {
      const res = await fetch("/api/my-journey/journal", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editing.id,
          entry_date: editing.entry_date,
          symptoms: editing.symptoms || [],
          mood: editing.mood || "",
          energy_level: Number(editing.energy_level || 3),
          notes: editing.notes || "",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Failed to update entry.");
      setEditing(null);
      setNotice("Journal entry updated.");
      await loadEntries();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await fetch(`/api/my-journey/journal?id=${encodeURIComponent(deleteTarget.id)}`, {
      method: "DELETE",
    });
    setDeleteTarget(null);
    setNotice("Journal entry deleted.");
    await loadEntries();
  };

  return (
    <div style={{ display: "grid", gap: "20px" }}>
      <JourneyPageHeader
        title="Daily Journal"
        subtitle="Track daily mood, energy levels, symptoms, and personal notes in your private record."
        breadcrumbs={[
          { label: "Overview", href: "/my-journey" },
          { label: "Daily Journal" },
        ]}
      />

      <AlertBanner type="error" message={error} />
      <AlertBanner type="success" message={notice} />

      <section className={styles.card} style={{ marginBottom: 0 }}>
        <h2 className={styles.cardTitle}>New Daily Check-In</h2>
        <form onSubmit={handleSave}>
          <div className={styles.formGrid}>
            <div className={styles.formGroup}>
              <label htmlFor="journal-date" className={styles.label}>
                Entry Date *
              </label>
              <input
                id="journal-date"
                type="date"
                required
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className={styles.input}
              />
            </div>
            <div className={styles.formGroup}>
              <label htmlFor="journal-mood" className={styles.label}>
                Mood
              </label>
              <select
                id="journal-mood"
                value={mood}
                onChange={(e) => setMood(e.target.value)}
                className={styles.select}
              >
                <option value="">Select mood</option>
                {MOOD_OPTIONS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div className={styles.formGroup}>
              <label htmlFor="journal-energy" className={styles.label}>
                Energy Level ({energyLevel}/5)
              </label>
              <input
                id="journal-energy"
                type="range"
                min="1"
                max="5"
                value={energyLevel}
                onChange={(e) => setEnergyLevel(e.target.value)}
                style={{ accentColor: "#B85D6F", width: "100%" }}
              />
            </div>
            <div className={styles.formGroup}>
              <label htmlFor="journal-ovulation" className={styles.label}>
                Ovulation Test (Optional)
              </label>
              <select
                id="journal-ovulation"
                value={ovulationTest}
                onChange={(e) => setOvulationTest(e.target.value)}
                className={styles.select}
              >
                <option value="">Not tested</option>
                <option value="Negative">Negative (Low LH)</option>
                <option value="High">High (Rising LH)</option>
                <option value="Positive">Positive (LH Surge)</option>
                <option value="Peak">Peak</option>
              </select>
            </div>
          </div>

          <div className={styles.formGroup} style={{ marginTop: "12px" }}>
            <span className={styles.label}>Symptoms</span>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
              {SYMPTOM_OPTIONS.map((sym) => {
                const active = symptoms.includes(sym);
                return (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => toggleSymptom(sym)}
                    style={{
                      padding: "6px 12px",
                      borderRadius: "999px",
                      border: `1px solid ${active ? "#B85D6F" : "#D6CCC0"}`,
                      background: active ? "#F8ECEE" : "#FFFFFF",
                      color: active ? "#3C1628" : "#5C5658",
                      fontSize: "0.82rem",
                      fontWeight: active ? 600 : 500,
                      cursor: "pointer",
                    }}
                  >
                    {sym}
                  </button>
                );
              })}
            </div>
          </div>

          <div className={styles.formGroup} style={{ marginTop: "12px" }}>
            <label htmlFor="journal-notes" className={styles.label}>
              Notes
            </label>
            <textarea
              id="journal-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Write down how you are feeling or questions for your next clinic visit..."
              className={styles.textarea}
            />
          </div>

          <button type="submit" disabled={saving} className={styles.btnPrimary} style={{ marginTop: "12px" }}>
            <Plus size={15} aria-hidden="true" /> {saving ? "Saving..." : "Save Journal Entry"}
          </button>
        </form>
      </section>

      {!loading && entries.length > 0 && (
        <DailyInsightsCharts
          journal={entries}
          onSelectEntry={(entry) => setEditing({ ...entry })}
        />
      )}

      <section className={styles.card} style={{ marginBottom: 0 }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            marginBottom: "16px",
          }}
        >
          <h2 className={styles.cardTitle} style={{ margin: 0 }}>
            Journal History ({filteredEntries.length})
          </h2>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <div style={{ position: "relative" }}>
              <Search size={14} style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)", color: "#7C6D73" }} />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search notes or symptoms..."
                aria-label="Search journal entries"
                className={styles.input}
                style={{ paddingLeft: "30px", width: "220px" }}
              />
            </div>
            <select
              value={moodFilter}
              onChange={(e) => setMoodFilter(e.target.value)}
              aria-label="Filter by mood"
              className={styles.select}
              style={{ width: "auto" }}
            >
              <option value="all">All Moods</option>
              {MOOD_OPTIONS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <LoadingSkeleton rows={3} />
        ) : filteredEntries.length === 0 ? (
          <EmptyState
            title="No matching journal entries"
            description="Write a daily check-in above or adjust your search filter."
          />
        ) : (
          <ul className={styles.list}>
            {filteredEntries.map((entry) => (
              <li key={entry.id} className={styles.listItem}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", flexWrap: "wrap" }}>
                  <div style={{ flex: 1 }}>
                    <div className={styles.listTitle}>
                      {formatDisplayDate(entry.entry_date)} {entry.mood ? `• ${entry.mood}` : ""} • Energy {entry.energy_level || "—"}/5
                    </div>
                    {Array.isArray(entry.symptoms) && entry.symptoms.length > 0 && (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "5px", margin: "6px 0" }}>
                        {entry.symptoms.map((sym) => (
                          <span
                            key={sym}
                            style={{
                              padding: "2px 8px",
                              borderRadius: "999px",
                              background: "#F8ECEE",
                              color: "#3C1628",
                              fontSize: "0.75rem",
                              fontWeight: 600,
                            }}
                          >
                            {sym}
                          </span>
                        ))}
                      </div>
                    )}
                    {entry.notes && (
                      <p style={{ margin: "6px 0 0", fontSize: "0.88rem", color: "#5C5658", lineHeight: 1.5 }}>
                        {entry.notes}
                      </p>
                    )}
                  </div>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <button
                      type="button"
                      onClick={() => setEditing({ ...entry })}
                      className={styles.btnSecondary}
                    >
                      <Edit3 size={14} /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(entry)}
                      className={styles.btnDanger}
                      aria-label={`Delete entry ${entry.entry_date}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ModalDialog open={Boolean(editing)} title="Edit Journal Entry" onClose={() => setEditing(null)}>
        {editing && (
          <form onSubmit={handleUpdate} style={{ display: "grid", gap: "12px" }}>
            <div className={styles.formGroup}>
              <label className={styles.label}>Mood</label>
              <select
                className={styles.select}
                value={editing.mood || ""}
                onChange={(e) => setEditing({ ...editing, mood: e.target.value })}
              >
                <option value="">Select mood</option>
                {MOOD_OPTIONS.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
            <div className={styles.formGroup}>
              <label className={styles.label}>Energy Level ({editing.energy_level || 3}/5)</label>
              <input
                type="range"
                min="1"
                max="5"
                value={editing.energy_level || 3}
                onChange={(e) => setEditing({ ...editing, energy_level: Number(e.target.value) })}
                style={{ accentColor: "#B85D6F" }}
              />
            </div>
            <div className={styles.formGroup}>
              <label className={styles.label}>Notes</label>
              <textarea
                rows={3}
                className={styles.textarea}
                value={editing.notes || ""}
                onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
              />
            </div>
            <button type="submit" disabled={saving} className={styles.btnPrimary}>
              {saving ? "Saving..." : "Update Entry"}
            </button>
          </form>
        )}
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Journal Entry"
        message={`Permanently delete your journal entry for ${deleteTarget?.entry_date || ""}?`}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
