"use client";

import { useCallback, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import styles from "../journey.module.css";

export default function MedicationsPage() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [medicationName, setMedicationName] = useState("");
  const [dosageText, setDosageText] = useState("");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState("");
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderTime, setReminderTime] = useState("");
  const [notes, setNotes] = useState("");

  const loadRecords = useCallback(async () => {
    try {
      const res = await fetch("/api/my-journey/medications");
      const data = await res.json();
      if (res.ok && data.success) setRecords(data.records || []);
    } catch {
      setError("Unable to load medication records.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/my-journey/medications")
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (active && ok && data.success) setRecords(data.records || []);
      })
      .catch(() => {
        if (active) setError("Unable to load medication records.");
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
      const res = await fetch("/api/my-journey/medications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          medication_name: medicationName,
          dosage_text: dosageText,
          start_date: startDate,
          end_date: endDate || null,
          reminder_enabled: reminderEnabled,
          reminder_time: reminderTime || null,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Failed to save.");
      setMedicationName("");
      setDosageText("");
      setEndDate("");
      setReminderEnabled(false);
      setReminderTime("");
      setNotes("");
      await loadRecords();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (rec) => {
    const nextStatus = rec.status === "active" ? "completed" : "active";
    await fetch("/api/my-journey/medications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: rec.id, status: nextStatus }),
    });
    await loadRecords();
  };

  const handleDelete = async (id) => {
    await fetch(`/api/my-journey/medications?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadRecords();
  };

  return (
    <div>
      <header className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Medication Records</h1>
        <p className={styles.pageSubtitle}>
          Keep a personal record of supplements or medications entered by you.
        </p>
      </header>

      <div className={styles.noticeBanner}>
        <strong>Important:</strong> This is a personal record only, not a prescription. SORA does not prescribe medicines, recommend dosages, or modify treatment plans—always follow your clinician&apos;s instructions.
      </div>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Add Medication Entry</h2>
        {error && <div className={styles.errorBanner} role="alert">{error}</div>}
        <form onSubmit={handleCreate}>
          <div className={styles.formRow}>
            <div>
              <label htmlFor="medName" className={styles.label}>Medication / Supplement Name *</label>
              <input id="medName" type="text" required value={medicationName} onChange={(e) => setMedicationName(e.target.value)} className={styles.input} placeholder="e.g. Folic Acid" />
            </div>
            <div>
              <label htmlFor="medDose" className={styles.label}>Dosage (as prescribed to you)</label>
              <input id="medDose" type="text" value={dosageText} onChange={(e) => setDosageText(e.target.value)} className={styles.input} placeholder="e.g. 400 mcg daily" />
            </div>
          </div>

          <div className={styles.formRow}>
            <div>
              <label htmlFor="medStart" className={styles.label}>Start Date *</label>
              <input id="medStart" type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} className={styles.input} />
            </div>
            <div>
              <label htmlFor="medEnd" className={styles.label}>End Date (optional)</label>
              <input id="medEnd" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className={styles.input} />
            </div>
          </div>

          <div className={styles.formRow}>
            <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "0.9rem" }}>
              <input type="checkbox" checked={reminderEnabled} onChange={(e) => setReminderEnabled(e.target.checked)} />
              Enable reminder preference
            </label>
            <div>
              <label htmlFor="remTime" className={styles.label}>Preferred Time</label>
              <input id="remTime" type="time" value={reminderTime} onChange={(e) => setReminderTime(e.target.value)} className={styles.input} />
            </div>
          </div>

          <div style={{ marginBottom: "16px" }}>
            <label htmlFor="medNotes" className={styles.label}>Notes</label>
            <input id="medNotes" type="text" value={notes} onChange={(e) => setNotes(e.target.value)} className={styles.input} placeholder="Optional personal notes" />
          </div>

          <button type="submit" disabled={saving} className={styles.btnPrimary}>
            {saving ? "Saving..." : "Add Medication"}
          </button>
        </form>
      </section>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Your Medications</h2>
        {loading ? (
          <p className={styles.emptyText}>Loading medication records...</p>
        ) : records.length === 0 ? (
          <p className={styles.emptyText}>No medications logged yet.</p>
        ) : (
          records.map((r) => (
            <div key={r.id} className={styles.listItem}>
              <div>
                <strong>{r.medication_name}</strong>{" "}
                <span style={{ fontSize: "0.78rem", padding: "2px 8px", borderRadius: "9999px", background: r.status === "active" ? "#edf2ee" : "#f4efe8" }}>
                  {r.status}
                </span>
                <div style={{ fontSize: "0.84rem", color: "#5c5658", marginTop: "4px" }}>
                  {[r.dosage_text, `From ${r.start_date}`, r.end_date ? `To ${r.end_date}` : null, r.reminder_enabled && r.reminder_time ? `Reminder: ${r.reminder_time}` : null]
                    .filter(Boolean)
                    .join(" • ")}
                </div>
              </div>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <button type="button" onClick={() => toggleStatus(r)} className={styles.btnSecondary}>
                  Mark {r.status === "active" ? "Completed" : "Active"}
                </button>
                <button type="button" onClick={() => handleDelete(r.id)} className={styles.btnDanger}>
                  <Trash2 size={14} aria-hidden="true" /> Delete
                </button>
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
