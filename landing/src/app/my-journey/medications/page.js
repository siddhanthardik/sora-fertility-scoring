"use client";

import { useCallback, useEffect, useState } from "react";
import { Lock, Trash2 } from "lucide-react";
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
        <h1 className={styles.pageTitle}>Medications &amp; Supplements</h1>
        <p className={styles.pageSubtitle}>
          Keep an organised record of prescriptions, fertility supplements, dosages, and daily reminders.
        </p>
      </header>

      <div className={styles.twoColSplit}>
        <section className={styles.card}>
          <div className={styles.cardTitle}>
            <span>Active &amp; Past Schedule</span>
            <span style={{ fontSize: "0.75rem", fontWeight: 600, padding: "3px 9px", borderRadius: "999px", background: "#faf7f2", border: "1px solid #e6ddd3", color: "#5c5658" }}>
              {records.length} logged
            </span>
          </div>
          {loading ? (
            <p className={styles.emptyText}>Loading medication records...</p>
          ) : records.length === 0 ? (
            <p className={styles.emptyText}>No medications logged yet.</p>
          ) : (
            records.map((r) => (
              <div key={r.id} className={styles.listItem}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <strong>{r.medication_name}</strong>
                    <span style={{ fontSize: "0.74rem", fontWeight: 600, padding: "2px 8px", borderRadius: "9999px", background: r.status === "active" ? "#edf2ee" : "#f4efe8", color: r.status === "active" ? "#395745" : "#5c5658" }}>
                      {r.status}
                    </span>
                  </div>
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
                  <button type="button" onClick={() => handleDelete(r.id)} className={styles.btnDanger} aria-label="Delete medication">
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))
          )}
          <div style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "16px", paddingTop: "12px", borderTop: "1px solid #f4efe8", fontSize: "0.78rem", color: "#7d7678" }}>
            <Lock size={13} aria-hidden="true" />
            <span>Personal record only — always confirm dosage changes with your clinician.</span>
          </div>
        </section>

        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Add Medication</h2>
          {error && <div className={styles.errorBanner} role="alert">{error}</div>}
          <form onSubmit={handleCreate}>
            <div style={{ marginBottom: "14px" }}>
              <label htmlFor="medName" className={styles.label}>Medication Name *</label>
              <input id="medName" type="text" required value={medicationName} onChange={(e) => setMedicationName(e.target.value)} className={styles.input} placeholder="e.g., Myo-Inositol 2000mg" />
            </div>
            <div style={{ marginBottom: "14px" }}>
              <label htmlFor="medDose" className={styles.label}>Dosage &amp; Frequency</label>
              <input id="medDose" type="text" value={dosageText} onChange={(e) => setDosageText(e.target.value)} className={styles.input} placeholder="e.g., Twice daily with meals" />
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

            <div style={{ background: "#faf7f2", border: "1px solid #e6ddd3", borderRadius: "10px", padding: "12px", marginBottom: "14px" }}>
              <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "0.86rem", fontWeight: 600, marginBottom: reminderEnabled ? "10px" : 0 }}>
                <input type="checkbox" checked={reminderEnabled} onChange={(e) => setReminderEnabled(e.target.checked)} />
                Enable Daily Reminder
              </label>
              {reminderEnabled && (
                <div>
                  <label htmlFor="remTime" className={styles.label}>Reminder Time</label>
                  <input id="remTime" type="time" value={reminderTime} onChange={(e) => setReminderTime(e.target.value)} className={styles.input} />
                </div>
              )}
            </div>

            <div style={{ marginBottom: "16px" }}>
              <label htmlFor="medNotes" className={styles.label}>Notes</label>
              <textarea id="medNotes" value={notes} onChange={(e) => setNotes(e.target.value)} className={styles.textarea} style={{ minHeight: "80px" }} placeholder="Optional instructions, cycle day notes, or side effects..." />
            </div>

            <button type="submit" disabled={saving} className={styles.btnPrimary} style={{ width: "100%", justifyContent: "center" }}>
              {saving ? "Saving..." : "Add Medication"}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
