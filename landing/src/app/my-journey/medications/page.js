"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Bell, Edit3, Plus, Search, Trash2 } from "lucide-react";
import {
  AlertBanner,
  ConfirmDialog,
  EmptyState,
  JourneyPageHeader,
  JourneyStatCard,
  LoadingSkeleton,
  ModalDialog,
} from "@/components/journey/JourneyPrimitives";
import styles from "../journey.module.css";

export default function MedicationsPage() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [tab, setTab] = useState("active");
  const [searchQuery, setSearchQuery] = useState("");

  const [medicationName, setMedicationName] = useState("");
  const [dosageText, setDosageText] = useState("");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState("");
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderTime, setReminderTime] = useState("");
  const [notes, setNotes] = useState("");

  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadRecords = useCallback(async () => {
    try {
      const res = await fetch("/api/my-journey/medications");
      const data = await res.json();
      if (res.ok && data.success) setRecords(data.records || []);
      else setError(data.message || "Unable to load medication records.");
    } catch {
      setError("Unable to load medication records.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) loadRecords();
    });
    return () => {
      active = false;
    };
  }, [loadRecords]);

  const activeCount = records.filter((r) => r.status === "active").length;
  const historyCount = records.filter((r) => r.status !== "active").length;

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (tab === "active" && r.status !== "active") return false;
      if (tab === "history" && r.status === "active") return false;
      if (!q) return true;
      return `${r.medication_name} ${r.dosage_text || ""} ${r.notes || ""}`.toLowerCase().includes(q);
    });
  }, [records, tab, searchQuery]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (saving) return;
    setError("");
    setNotice("");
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
      setNotice("Medication record added.");
      await loadRecords();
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
      const res = await fetch("/api/my-journey/medications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editing.id,
          medication_name: editing.medication_name,
          dosage_text: editing.dosage_text,
          start_date: editing.start_date,
          end_date: editing.end_date || null,
          reminder_enabled: Boolean(editing.reminder_enabled),
          reminder_time: editing.reminder_time || null,
          notes: editing.notes || "",
          status: editing.status,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Failed to update.");
      setEditing(null);
      setNotice("Medication record updated.");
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
    setNotice(`Moved "${rec.medication_name}" to ${nextStatus === "active" ? "Active" : "History"}.`);
    await loadRecords();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await fetch(`/api/my-journey/medications?id=${encodeURIComponent(deleteTarget.id)}`, {
      method: "DELETE",
    });
    setDeleteTarget(null);
    setNotice("Medication record deleted.");
    await loadRecords();
  };

  return (
    <div style={{ display: "grid", gap: "20px" }}>
      <JourneyPageHeader
        title="Medications & Supplements"
        subtitle="Keep an organised personal log of prescriptions, supplements, dosage schedules, and history."
        breadcrumbs={[
          { label: "Overview", href: "/my-journey" },
          { label: "Medications" },
        ]}
      />

      <AlertBanner type="error" message={error} />
      <AlertBanner type="success" message={notice} />

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: "12px",
        }}
      >
        <JourneyStatCard label="Active Medications" value={String(activeCount)} tone="sage" />
        <JourneyStatCard label="Completed / Archived" value={String(historyCount)} />
      </div>

      <section className={styles.card} style={{ marginBottom: 0 }}>
        <h2 className={styles.cardTitle}>Add Medication or Supplement</h2>
        <form onSubmit={handleCreate}>
          <div className={styles.formGrid}>
            <div className={styles.formGroup}>
              <label htmlFor="med-name" className={styles.label}>
                Medication / Supplement Name *
              </label>
              <input
                id="med-name"
                type="text"
                required
                value={medicationName}
                onChange={(e) => setMedicationName(e.target.value)}
                placeholder="e.g. Folic Acid 5mg"
                className={styles.input}
              />
            </div>
            <div className={styles.formGroup}>
              <label htmlFor="med-dosage" className={styles.label}>
                Dosage &amp; Schedule
              </label>
              <input
                id="med-dosage"
                type="text"
                value={dosageText}
                onChange={(e) => setDosageText(e.target.value)}
                placeholder="e.g. Once daily after breakfast"
                className={styles.input}
              />
            </div>
            <div className={styles.formGroup}>
              <label htmlFor="med-start" className={styles.label}>
                Start Date *
              </label>
              <input
                id="med-start"
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className={styles.input}
              />
            </div>
            <div className={styles.formGroup}>
              <label htmlFor="med-end" className={styles.label}>
                End Date (optional)
              </label>
              <input
                id="med-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className={styles.input}
              />
            </div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "16px", alignItems: "center", marginTop: "12px" }}>
            <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "0.88rem", fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={reminderEnabled}
                onChange={(e) => setReminderEnabled(e.target.checked)}
              />
              Enable Reminder Time
            </label>
            {reminderEnabled && (
              <input
                type="time"
                aria-label="Reminder time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className={styles.input}
                style={{ width: "auto" }}
              />
            )}
          </div>

          <div className={styles.formGroup} style={{ marginTop: "12px" }}>
            <label htmlFor="med-notes" className={styles.label}>
              Notes
            </label>
            <textarea
              id="med-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Prescribing clinician or personal notes..."
              className={styles.textarea}
            />
          </div>

          <button type="submit" disabled={saving} className={styles.btnPrimary} style={{ marginTop: "12px" }}>
            <Plus size={15} aria-hidden="true" /> {saving ? "Saving..." : "Save Medication"}
          </button>
        </form>
      </section>

      <section className={styles.card} style={{ marginBottom: 0 }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px", marginBottom: "16px" }}>
          <div style={{ display: "flex", gap: "8px" }}>
            {[
              { id: "active", label: `Active (${activeCount})` },
              { id: "history", label: `History (${historyCount})` },
              { id: "all", label: `All (${records.length})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                style={{
                  padding: "7px 14px",
                  borderRadius: "8px",
                  border: `1px solid ${tab === t.id ? "#B85D6F" : "#D6CCC0"}`,
                  background: tab === t.id ? "#B85D6F" : "#FFFFFF",
                  color: tab === t.id ? "#FFFFFF" : "#3C1628",
                  fontSize: "0.84rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div style={{ position: "relative" }}>
            <Search size={14} style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)", color: "#7C6D73" }} />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search medications..."
              aria-label="Search medications"
              className={styles.input}
              style={{ paddingLeft: "30px", width: "220px" }}
            />
          </div>
        </div>

        {loading ? (
          <LoadingSkeleton rows={3} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No medications in this view"
            description="Add a medication or supplement above, or switch tabs to inspect your history."
          />
        ) : (
          <ul className={styles.list}>
            {filtered.map((rec) => (
              <li key={rec.id} className={styles.listItem}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", flexWrap: "wrap" }}>
                  <div>
                    <div className={styles.listTitle}>
                      {rec.medication_name}{" "}
                      <span
                        style={{
                          marginLeft: "6px",
                          padding: "2px 8px",
                          borderRadius: "999px",
                          fontSize: "0.72rem",
                          background: rec.status === "active" ? "#EDF2EE" : "#F4EFE8",
                          color: rec.status === "active" ? "#395745" : "#5C5658",
                        }}
                      >
                        {rec.status}
                      </span>
                    </div>
                    <div className={styles.listMeta}>
                      {rec.dosage_text || "No dosage specified"} • Started {rec.start_date}
                      {rec.end_date ? ` → ${rec.end_date}` : ""}
                      {rec.reminder_enabled && (
                        <span style={{ marginLeft: "8px", display: "inline-flex", alignItems: "center", gap: "3px", color: "#B85D6F" }}>
                          <Bell size={12} /> {rec.reminder_time || "Reminder on"}
                        </span>
                      )}
                    </div>
                    {rec.notes && (
                      <p style={{ margin: "6px 0 0", fontSize: "0.86rem", color: "#5C5658" }}>{rec.notes}</p>
                    )}
                  </div>
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <button type="button" onClick={() => setEditing({ ...rec })} className={styles.btnSecondary}>
                      <Edit3 size={14} /> Edit
                    </button>
                    <button type="button" onClick={() => toggleStatus(rec)} className={styles.btnSecondary}>
                      {rec.status === "active" ? "Archive" : "Reactivate"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(rec)}
                      className={styles.btnDanger}
                      aria-label={`Delete ${rec.medication_name}`}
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

      <ModalDialog open={Boolean(editing)} title="Edit Medication" onClose={() => setEditing(null)}>
        {editing && (
          <form onSubmit={handleUpdate} style={{ display: "grid", gap: "12px" }}>
            <div className={styles.formGroup}>
              <label className={styles.label}>Medication Name *</label>
              <input
                required
                className={styles.input}
                value={editing.medication_name || ""}
                onChange={(e) => setEditing({ ...editing, medication_name: e.target.value })}
              />
            </div>
            <div className={styles.formGroup}>
              <label className={styles.label}>Dosage &amp; Schedule</label>
              <input
                className={styles.input}
                value={editing.dosage_text || ""}
                onChange={(e) => setEditing({ ...editing, dosage_text: e.target.value })}
              />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <div className={styles.formGroup}>
                <label className={styles.label}>Start Date</label>
                <input
                  type="date"
                  className={styles.input}
                  value={editing.start_date || ""}
                  onChange={(e) => setEditing({ ...editing, start_date: e.target.value })}
                />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.label}>End Date</label>
                <input
                  type="date"
                  className={styles.input}
                  value={editing.end_date || ""}
                  onChange={(e) => setEditing({ ...editing, end_date: e.target.value })}
                />
              </div>
            </div>
            <div className={styles.formGroup}>
              <label className={styles.label}>Notes</label>
              <textarea
                rows={2}
                className={styles.textarea}
                value={editing.notes || ""}
                onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
              />
            </div>
            <button type="submit" disabled={saving} className={styles.btnPrimary}>
              {saving ? "Saving..." : "Update Medication"}
            </button>
          </form>
        )}
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Medication"
        message={`Permanently delete "${deleteTarget?.medication_name || ""}" from your log?`}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
