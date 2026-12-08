"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, Edit3, List, Plus, Search, Trash2 } from "lucide-react";
import {
  AlertBanner,
  ConfirmDialog,
  EmptyState,
  JourneyPageHeader,
  LoadingSkeleton,
  ModalDialog,
} from "@/components/journey/JourneyPrimitives";
import FertilityCalendar from "@/components/journey/FertilityCalendar";
import styles from "../journey.module.css";

export default function AppointmentsPage() {
  const [appointments, setAppointments] = useState([]);
  const [filter, setFilter] = useState("upcoming");
  const [viewMode, setViewMode] = useState("list");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [appointmentAt, setAppointmentAt] = useState("");
  const [doctorOrClinic, setDoctorOrClinic] = useState("");
  const [locationOrLink, setLocationOrLink] = useState("");
  const [notes, setNotes] = useState("");

  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadAppointments = useCallback(async () => {
    try {
      const res = await fetch("/api/my-journey/appointments");
      const data = await res.json();
      if (res.ok && data.success) setAppointments(data.appointments || []);
      else setError(data.message || "Unable to load appointments.");
    } catch {
      setError("Unable to load appointments.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) loadAppointments();
    });
    return () => {
      active = false;
    };
  }, [loadAppointments]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return appointments.filter((a) => {
      if (filter === "upcoming" && a.status !== "upcoming") return false;
      if (filter === "past" && a.status === "upcoming") return false;
      if (!q) return true;
      return `${a.doctor_or_clinic} ${a.location_or_link || ""} ${a.notes || ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [appointments, filter, searchQuery]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (saving) return;
    setError("");
    setNotice("");
    setSaving(true);
    try {
      const res = await fetch("/api/my-journey/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          appointment_at: appointmentAt,
          doctor_or_clinic: doctorOrClinic,
          location_or_link: locationOrLink,
          notes,
          status: "upcoming",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Failed to save.");
      setAppointmentAt("");
      setDoctorOrClinic("");
      setLocationOrLink("");
      setNotes("");
      setNotice("Appointment added to your record.");
      await loadAppointments();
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
      const res = await fetch("/api/my-journey/appointments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editing.id,
          appointment_at: editing.appointment_at,
          doctor_or_clinic: editing.doctor_or_clinic,
          location_or_link: editing.location_or_link || "",
          notes: editing.notes || "",
          status: editing.status,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Failed to update.");
      setEditing(null);
      setNotice("Appointment updated.");
      await loadAppointments();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (id, status) => {
    await fetch("/api/my-journey/appointments", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    setNotice(`Appointment marked as ${status}.`);
    await loadAppointments();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await fetch(`/api/my-journey/appointments?id=${encodeURIComponent(deleteTarget.id)}`, {
      method: "DELETE",
    });
    setDeleteTarget(null);
    setNotice("Appointment removed.");
    await loadAppointments();
  };

  return (
    <div style={{ display: "grid", gap: "20px" }}>
      <JourneyPageHeader
        title="Appointments"
        subtitle="Track upcoming clinic visits, doctor names, teleconsultation links, and follow-up notes."
        breadcrumbs={[
          { label: "Overview", href: "/my-journey" },
          { label: "Appointments" },
        ]}
        actions={
          <div style={{ display: "flex", gap: "6px" }}>
            {[
              { id: "list", label: "List", icon: List },
              { id: "calendar", label: "Calendar", icon: CalendarDays },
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

      <section className={styles.card} style={{ marginBottom: 0 }}>
        <h2 className={styles.cardTitle}>Add Appointment Reminder</h2>
        <form onSubmit={handleCreate}>
          <div className={styles.formGrid}>
            <div className={styles.formGroup}>
              <label htmlFor="appt-at" className={styles.label}>
                Date &amp; Time *
              </label>
              <input
                id="appt-at"
                type="datetime-local"
                required
                value={appointmentAt}
                onChange={(e) => setAppointmentAt(e.target.value)}
                className={styles.input}
              />
            </div>
            <div className={styles.formGroup}>
              <label htmlFor="appt-doctor" className={styles.label}>
                Doctor or Clinic *
              </label>
              <input
                id="appt-doctor"
                type="text"
                required
                value={doctorOrClinic}
                onChange={(e) => setDoctorOrClinic(e.target.value)}
                placeholder="e.g. Dr. Mehta — Fertility Clinic"
                className={styles.input}
              />
            </div>
            <div className={styles.formGroup}>
              <label htmlFor="appt-location" className={styles.label}>
                Location or Telehealth Link
              </label>
              <input
                id="appt-location"
                type="text"
                value={locationOrLink}
                onChange={(e) => setLocationOrLink(e.target.value)}
                placeholder="Clinic address or video link"
                className={styles.input}
              />
            </div>
          </div>

          <div className={styles.formGroup} style={{ marginTop: "10px" }}>
            <label htmlFor="appt-notes" className={styles.label}>
              Questions &amp; Notes
            </label>
            <textarea
              id="appt-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Questions to ask or lab reports to bring..."
              className={styles.textarea}
            />
          </div>

          <button type="submit" disabled={saving} className={styles.btnPrimary} style={{ marginTop: "12px" }}>
            <Plus size={15} aria-hidden="true" /> {saving ? "Saving..." : "Save Appointment"}
          </button>
        </form>
      </section>

      {viewMode === "calendar" && (
        <section className={styles.card} style={{ marginBottom: 0 }}>
          <h2 className={styles.cardTitle}>Appointment Calendar</h2>
          <FertilityCalendar appointments={appointments} />
        </section>
      )}

      <section className={styles.card} style={{ marginBottom: 0 }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px", marginBottom: "14px" }}>
          <div style={{ display: "flex", gap: "8px" }}>
            {[
              { id: "upcoming", label: "Upcoming" },
              { id: "past", label: "Past & Cancelled" },
              { id: "all", label: "All" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilter(t.id)}
                style={{
                  padding: "7px 14px",
                  borderRadius: "8px",
                  border: `1px solid ${filter === t.id ? "#B85D6F" : "#D6CCC0"}`,
                  background: filter === t.id ? "#B85D6F" : "#FFFFFF",
                  color: filter === t.id ? "#FFFFFF" : "#3C1628",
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
              placeholder="Search doctor or notes..."
              aria-label="Search appointments"
              className={styles.input}
              style={{ paddingLeft: "30px", width: "220px" }}
            />
          </div>
        </div>

        {loading ? (
          <LoadingSkeleton rows={3} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No appointments in this view"
            description="Add an appointment reminder above or switch tabs to review past consultations."
          />
        ) : (
          <ul className={styles.list}>
            {filtered.map((appt) => (
              <li key={appt.id} className={styles.listItem}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", flexWrap: "wrap" }}>
                  <div>
                    <div className={styles.listTitle}>
                      {appt.doctor_or_clinic}{" "}
                      <span
                        style={{
                          marginLeft: "6px",
                          padding: "2px 8px",
                          borderRadius: "999px",
                          fontSize: "0.72rem",
                          background: appt.status === "upcoming" ? "#F8ECEE" : "#F4EFE8",
                          color: appt.status === "upcoming" ? "#B85D6F" : "#5C5658",
                        }}
                      >
                        {appt.status}
                      </span>
                    </div>
                    <div className={styles.listMeta}>
                      {new Date(appt.appointment_at).toLocaleString("en-IN")}
                      {appt.location_or_link ? ` • ${appt.location_or_link}` : ""}
                    </div>
                    {appt.notes && (
                      <p style={{ margin: "6px 0 0", fontSize: "0.86rem", color: "#5C5658" }}>{appt.notes}</p>
                    )}
                  </div>
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <button type="button" onClick={() => setEditing({ ...appt })} className={styles.btnSecondary}>
                      <Edit3 size={14} /> Edit
                    </button>
                    {appt.status === "upcoming" && (
                      <>
                        <button type="button" onClick={() => updateStatus(appt.id, "completed")} className={styles.btnSecondary}>
                          Complete
                        </button>
                        <button type="button" onClick={() => updateStatus(appt.id, "cancelled")} className={styles.btnSecondary}>
                          Cancel
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(appt)}
                      className={styles.btnDanger}
                      aria-label={`Delete appointment with ${appt.doctor_or_clinic}`}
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

      <ModalDialog open={Boolean(editing)} title="Edit Appointment" onClose={() => setEditing(null)}>
        {editing && (
          <form onSubmit={handleUpdate} style={{ display: "grid", gap: "12px" }}>
            <div className={styles.formGroup}>
              <label className={styles.label}>Doctor or Clinic *</label>
              <input
                required
                className={styles.input}
                value={editing.doctor_or_clinic || ""}
                onChange={(e) => setEditing({ ...editing, doctor_or_clinic: e.target.value })}
              />
            </div>
            <div className={styles.formGroup}>
              <label className={styles.label}>Location or Link</label>
              <input
                className={styles.input}
                value={editing.location_or_link || ""}
                onChange={(e) => setEditing({ ...editing, location_or_link: e.target.value })}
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
              {saving ? "Saving..." : "Update Appointment"}
            </button>
          </form>
        )}
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Appointment"
        message={`Remove the appointment with "${deleteTarget?.doctor_or_clinic || ""}"?`}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
