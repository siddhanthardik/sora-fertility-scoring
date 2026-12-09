"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, Edit3, List, Plus, Trash2 } from "lucide-react";
import { computeCycleAnalytics, formatDisplayDate } from "@/lib/journey/analytics";
import {
  AlertBanner,
  ChartContainer,
  ConfirmDialog,
  EmptyState,
  JourneyPageHeader,
  JourneyStatCard,
  LoadingSkeleton,
  ModalDialog,
} from "@/components/journey/JourneyPrimitives";
import FertilityCalendar from "@/components/journey/FertilityCalendar";
import CycleLengthChart from "@/components/journey/CycleLengthChart";
import styles from "../journey.module.css";

export default function CycleRecordsPage() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [viewMode, setViewMode] = useState("both");

  const [periodStart, setPeriodStart] = useState("");
  const [periodEnd, setPeriodEnd] = useState("");
  const [flowIntensity, setFlowIntensity] = useState("");
  const [notes, setNotes] = useState("");

  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [expandedId, setExpandedId] = useState(null);

  const loadRecords = useCallback(async () => {
    try {
      const res = await fetch("/api/my-journey/cycle");
      const data = await res.json();
      if (res.ok && data.success) setRecords(data.records || []);
      else setError(data.message || "Unable to load cycle records.");
    } catch {
      setError("Unable to load cycle records.");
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

  const analytics = useMemo(() => computeCycleAnalytics(records), [records]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (saving) return;
    setError("");
    setNotice("");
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
      setNotice("Cycle record saved.");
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
      const res = await fetch("/api/my-journey/cycle", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editing.id,
          period_start: editing.period_start,
          period_end: editing.period_end || null,
          flow_intensity: editing.flow_intensity || null,
          notes: editing.notes || "",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Failed to update.");
      setEditing(null);
      setNotice("Cycle record updated.");
      await loadRecords();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await fetch(`/api/my-journey/cycle?id=${encodeURIComponent(deleteTarget.id)}`, {
      method: "DELETE",
    });
    setDeleteTarget(null);
    setNotice("Cycle record deleted.");
    await loadRecords();
  };

  return (
    <div style={{ display: "grid", gap: "20px" }}>
      <JourneyPageHeader
        title="Cycle Records"
        subtitle="Record period start/end dates, flow intensity, and track your cycle length history."
        breadcrumbs={[
          { label: "Overview", href: "/my-journey" },
          { label: "Cycle Records" },
        ]}
        actions={
          <div style={{ display: "flex", gap: "6px" }}>
            {[
              { id: "both", label: "Split View", icon: CalendarDays },
              { id: "list", label: "List", icon: List },
            ].map((v) => {
              const Icon = v.icon;
              const active = viewMode === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setViewMode(v.id)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "8px 12px",
                    borderRadius: "8px",
                    border: `1px solid ${active ? "#B85D6F" : "#D6CCC0"}`,
                    background: active ? "#B85D6F" : "#FFFFFF",
                    color: active ? "#FFFFFF" : "#3C1628",
                    fontSize: "0.82rem",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <Icon size={14} aria-hidden="true" />
                  {v.label}
                </button>
              );
            })}
          </div>
        }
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
        <JourneyStatCard
          label="Current Cycle Day"
          value={analytics.currentCycleDay ? `Day ${analytics.currentCycleDay}` : "—"}
          tone="rose"
        />
        <JourneyStatCard
          label="Recorded Avg. Length"
          value={analytics.averageCycleLength ? `${analytics.averageCycleLength} days` : "Needs 2+"}
        />
        <JourneyStatCard
          label="Estimated Next Period"
          value={
            analytics.estimatedNextPeriodStart
              ? formatDisplayDate(analytics.estimatedNextPeriodStart)
              : "Needs 2+"
          }
          hint="Based on recorded average"
          tone="sage"
        />
      </div>

      {/* Add Period Form */}
      <section className={styles.card} style={{ marginBottom: 0 }}>
        <h2 className={styles.cardTitle}>
          <span>Log Period Start / End</span>
        </h2>
        <form onSubmit={handleCreate}>
          <div className={styles.formGrid}>
            <div className={styles.formGroup}>
              <label htmlFor="cycle-start" className={styles.label}>
                Period Start Date *
              </label>
              <input
                id="cycle-start"
                type="date"
                required
                value={periodStart}
                onChange={(e) => setPeriodStart(e.target.value)}
                className={styles.input}
              />
            </div>
            <div className={styles.formGroup}>
              <label htmlFor="cycle-end" className={styles.label}>
                Period End Date
              </label>
              <input
                id="cycle-end"
                type="date"
                value={periodEnd}
                onChange={(e) => setPeriodEnd(e.target.value)}
                className={styles.input}
              />
            </div>
            <div className={styles.formGroup}>
              <label htmlFor="cycle-flow" className={styles.label}>
                Flow Intensity
              </label>
              <select
                id="cycle-flow"
                value={flowIntensity}
                onChange={(e) => setFlowIntensity(e.target.value)}
                className={styles.select}
              >
                <option value="">Select flow</option>
                <option value="spotting">Spotting</option>
                <option value="light">Light</option>
                <option value="moderate">Moderate</option>
                <option value="heavy">Heavy</option>
              </select>
            </div>
          </div>
          <div className={styles.formGroup} style={{ marginTop: "10px" }}>
            <label htmlFor="cycle-notes" className={styles.label}>
              Notes
            </label>
            <textarea
              id="cycle-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional cycle observations or symptoms..."
              className={styles.textarea}
            />
          </div>
          <button type="submit" disabled={saving} className={styles.btnPrimary} style={{ marginTop: "12px" }}>
            <Plus size={15} aria-hidden="true" /> {saving ? "Saving..." : "Save Cycle Record"}
          </button>
        </form>
      </section>

      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : (
        <>
          {viewMode === "both" && (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))",
                gap: "18px",
                alignItems: "start",
              }}
            >
              <ChartContainer title="Cycle Calendar">
                <FertilityCalendar
                  cycles={records}
                  estimatedNextPeriodStart={analytics.estimatedNextPeriodStart}
                  estimatedOvulationDate={analytics.estimatedOvulationDate}
                  fertileWindowStart={analytics.fertileWindowStart}
                  fertileWindowEnd={analytics.fertileWindowEnd}
                />
              </ChartContainer>

              <CycleLengthChart
                cycleAnalytics={analytics}
                loading={loading}
                onSelectCycle={(item) => {
                  if (item?.cycleId) setExpandedId(item.cycleId);
                }}
              />
            </div>
          )}

          <section className={styles.card} style={{ marginBottom: 0 }}>
            <h2 className={styles.cardTitle}>
              <span>Recorded Cycle History ({records.length})</span>
            </h2>
            {records.length === 0 ? (
              <EmptyState
                title="No cycles recorded yet"
                description="Use the form above to record your first period start date."
              />
            ) : (
              <ul className={styles.list}>
                {records.map((rec) => {
                  const isExpanded = expandedId === rec.id;
                  return (
                    <li key={rec.id} className={styles.listItem}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                        <div>
                          <div className={styles.listTitle}>
                            {formatDisplayDate(rec.period_start)}
                            {rec.period_end ? ` – ${formatDisplayDate(rec.period_end)}` : ""}
                          </div>
                          <div className={styles.listMeta}>
                            Flow: {rec.flow_intensity || "Not specified"}
                            {rec.cycle_length ? ` • Recorded length: ${rec.cycle_length} days` : ""}
                          </div>
                        </div>
                        <div style={{ display: "flex", gap: "8px" }}>
                          <button
                            type="button"
                            onClick={() => setExpandedId(isExpanded ? null : rec.id)}
                            className={styles.btnSecondary}
                          >
                            {isExpanded ? "Hide" : "Details"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditing({ ...rec })}
                            className={styles.btnSecondary}
                            aria-label={`Edit cycle ${rec.period_start}`}
                          >
                            <Edit3 size={14} /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(rec)}
                            className={styles.btnDanger}
                            aria-label={`Delete cycle ${rec.period_start}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                      {isExpanded && (
                        <div style={{ marginTop: "10px", padding: "10px 12px", background: "#FAF7F2", borderRadius: "8px", fontSize: "0.86rem", color: "#5C5658" }}>
                          <strong>Notes:</strong> {rec.notes || "No notes recorded for this cycle."}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}

      <ModalDialog open={Boolean(editing)} title="Edit Cycle Record" onClose={() => setEditing(null)}>
        {editing && (
          <form onSubmit={handleUpdate} style={{ display: "grid", gap: "12px" }}>
            <div className={styles.formGroup}>
              <label className={styles.label}>Period Start Date *</label>
              <input
                type="date"
                required
                className={styles.input}
                value={editing.period_start || ""}
                onChange={(e) => setEditing({ ...editing, period_start: e.target.value })}
              />
            </div>
            <div className={styles.formGroup}>
              <label className={styles.label}>Period End Date</label>
              <input
                type="date"
                className={styles.input}
                value={editing.period_end || ""}
                onChange={(e) => setEditing({ ...editing, period_end: e.target.value })}
              />
            </div>
            <div className={styles.formGroup}>
              <label className={styles.label}>Flow Intensity</label>
              <select
                className={styles.select}
                value={editing.flow_intensity || ""}
                onChange={(e) => setEditing({ ...editing, flow_intensity: e.target.value })}
              >
                <option value="">Select flow</option>
                <option value="spotting">Spotting</option>
                <option value="light">Light</option>
                <option value="moderate">Moderate</option>
                <option value="heavy">Heavy</option>
              </select>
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
              {saving ? "Saving..." : "Update Cycle Record"}
            </button>
          </form>
        )}
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Cycle Record"
        message={`Permanently delete the cycle starting ${
          deleteTarget?.period_start ? formatDisplayDate(deleteTarget.period_start) : ""
        }?`}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
