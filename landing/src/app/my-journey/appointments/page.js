"use client";

import { useCallback, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import styles from "../journey.module.css";

export default function AppointmentsPage() {
  const [appointments, setAppointments] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [appointmentAt, setAppointmentAt] = useState("");
  const [doctorOrClinic, setDoctorOrClinic] = useState("");
  const [locationOrLink, setLocationOrLink] = useState("");
  const [notes, setNotes] = useState("");

  const loadAppointments = useCallback(async () => {
    try {
      const res = await fetch("/api/my-journey/appointments");
      const data = await res.json();
      if (res.ok && data.success) setAppointments(data.appointments || []);
    } catch {
      setError("Unable to load appointments.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/my-journey/appointments")
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (active && ok && data.success) setAppointments(data.appointments || []);
      })
      .catch(() => {
        if (active) setError("Unable to load appointments.");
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
    await loadAppointments();
  };

  const handleDelete = async (id) => {
    await fetch(`/api/my-journey/appointments?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadAppointments();
  };

  const filteredAppointments = appointments.filter((a) =>
    filter === "all" ? true : a.status === filter
  );

  return (
    <div>
      <header className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Appointments</h1>
        <p className={styles.pageSubtitle}>
          Organise upcoming clinic visits, tele-consults, and preparation questions in one place.
        </p>
      </header>

      <div className={styles.twoColSplit}>
        <section className={styles.card}>
          <div className={styles.cardTitle} style={{ flexWrap: "wrap" }}>
            <span>Upcoming &amp; Past Appointments</span>
            <div style={{ display: "inline-flex", background: "#faf7f2", border: "1px solid #e6ddd3", borderRadius: "8px", padding: "3px", gap: "2px" }}>
              {["all", "upcoming", "completed"].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  style={{
                    border: "none",
                    borderRadius: "6px",
                    padding: "5px 10px",
                    fontSize: "0.78rem",
                    fontWeight: filter === tab ? 600 : 500,
                    background: filter === tab ? "#ffffff" : "transparent",
                    color: filter === tab ? "#242124" : "#5c5658",
                    cursor: "pointer",
                    textTransform: "capitalize",
                  }}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>
          {loading ? (
            <p className={styles.emptyText}>Loading appointments...</p>
          ) : filteredAppointments.length === 0 ? (
            <p className={styles.emptyText}>No appointments recorded yet.</p>
          ) : (
            filteredAppointments.map((a) => (
              <div key={a.id} className={styles.listItem}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <strong>{a.doctor_or_clinic}</strong>
                    <span style={{ fontSize: "0.74rem", fontWeight: 600, padding: "2px 8px", borderRadius: "9999px", background: a.status === "upcoming" ? "#f8ecee" : "#edf2ee", color: a.status === "upcoming" ? "#b85d6f" : "#395745", textTransform: "capitalize" }}>
                      {a.status}
                    </span>
                  </div>
                  <div style={{ fontSize: "0.84rem", color: "#5c5658", marginTop: "4px" }}>
                    {new Date(a.appointment_at).toLocaleString()}
                    {a.location_or_link ? ` • ${a.location_or_link}` : ""}
                  </div>
                  {a.notes && <div style={{ fontSize: "0.86rem", marginTop: "4px" }}>{a.notes}</div>}
                </div>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  {a.status === "upcoming" && (
                    <button type="button" onClick={() => updateStatus(a.id, "completed")} className={styles.btnSecondary}>
                      Mark Completed
                    </button>
                  )}
                  <button type="button" onClick={() => handleDelete(a.id)} className={styles.btnDanger} aria-label="Delete appointment">
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))
          )}
        </section>

        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Add Appointment</h2>
          {error && <div className={styles.errorBanner} role="alert">{error}</div>}
          <form onSubmit={handleCreate}>
            <div style={{ marginBottom: "14px" }}>
              <label htmlFor="apptAt" className={styles.label}>Date &amp; Time *</label>
              <input id="apptAt" type="datetime-local" required value={appointmentAt} onChange={(e) => setAppointmentAt(e.target.value)} className={styles.input} />
            </div>
            <div style={{ marginBottom: "14px" }}>
              <label htmlFor="doctorClinic" className={styles.label}>Clinician or Clinic *</label>
              <input id="doctorClinic" type="text" required value={doctorOrClinic} onChange={(e) => setDoctorOrClinic(e.target.value)} className={styles.input} placeholder="e.g., Dr. Elena Vance · Follow-up" />
            </div>
            <div style={{ marginBottom: "14px" }}>
              <label htmlFor="locationLink" className={styles.label}>Location or Video Link</label>
              <input id="locationLink" type="text" value={locationOrLink} onChange={(e) => setLocationOrLink(e.target.value)} className={styles.input} placeholder="e.g., Video Consult or Clinic Suite 400" />
            </div>
            <div style={{ marginBottom: "16px" }}>
              <label htmlFor="apptNotes" className={styles.label}>Questions &amp; Notes</label>
              <textarea id="apptNotes" value={notes} onChange={(e) => setNotes(e.target.value)} className={styles.textarea} style={{ minHeight: "84px" }} placeholder="Preparation questions, lab results to review..." />
            </div>

            <button type="submit" disabled={saving} className={styles.btnPrimary} style={{ width: "100%", justifyContent: "center" }}>
              {saving ? "Saving..." : "Save Appointment"}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
