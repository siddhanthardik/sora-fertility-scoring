"use client";

import { useCallback, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import styles from "../journey.module.css";

export default function AppointmentsPage() {
  const [appointments, setAppointments] = useState([]);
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

  return (
    <div>
      <header className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Appointment Records</h1>
        <p className={styles.pageSubtitle}>
          Keep track of specialist consultations, locations or video links, and personal discussion notes.
        </p>
      </header>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Add Appointment</h2>
        {error && <div className={styles.errorBanner} role="alert">{error}</div>}
        <form onSubmit={handleCreate}>
          <div className={styles.formRow}>
            <div>
              <label htmlFor="apptAt" className={styles.label}>Date &amp; Time *</label>
              <input id="apptAt" type="datetime-local" required value={appointmentAt} onChange={(e) => setAppointmentAt(e.target.value)} className={styles.input} />
            </div>
            <div>
              <label htmlFor="doctorClinic" className={styles.label}>Doctor or Clinic Name *</label>
              <input id="doctorClinic" type="text" required value={doctorOrClinic} onChange={(e) => setDoctorOrClinic(e.target.value)} className={styles.input} placeholder="e.g. Dr. Mehta — Fertility Clinic" />
            </div>
          </div>

          <div className={styles.formRow}>
            <div>
              <label htmlFor="locationLink" className={styles.label}>Location or Video Link</label>
              <input id="locationLink" type="text" value={locationOrLink} onChange={(e) => setLocationOrLink(e.target.value)} className={styles.input} placeholder="Clinic address or meeting URL" />
            </div>
            <div>
              <label htmlFor="apptNotes" className={styles.label}>Discussion Notes</label>
              <input id="apptNotes" type="text" value={notes} onChange={(e) => setNotes(e.target.value)} className={styles.input} placeholder="Questions to ask" />
            </div>
          </div>

          <button type="submit" disabled={saving} className={styles.btnPrimary}>
            {saving ? "Saving..." : "Save Appointment"}
          </button>
        </form>
      </section>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Your Appointments</h2>
        {loading ? (
          <p className={styles.emptyText}>Loading appointments...</p>
        ) : appointments.length === 0 ? (
          <p className={styles.emptyText}>No appointments recorded yet.</p>
        ) : (
          appointments.map((a) => (
            <div key={a.id} className={styles.listItem}>
              <div>
                <strong>{a.doctor_or_clinic}</strong>{" "}
                <span style={{ fontSize: "0.78rem", padding: "2px 8px", borderRadius: "9999px", background: a.status === "upcoming" ? "#edf2ee" : "#f4efe8" }}>
                  {a.status}
                </span>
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
                <button type="button" onClick={() => handleDelete(a.id)} className={styles.btnDanger}>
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
