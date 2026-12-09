"use client";

import { useState, useEffect, useCallback } from "react";
import { Stethoscope, Clock, CheckCircle2, AlertCircle, X, Calendar } from "lucide-react";
import styles from "../clinic.module.css";

function getVerificationBadge(status) {
  switch (status) {
    case "verified":
      return { label: "Verified", background: "#eef5f1", color: "#3f5b4c" };
    case "pending_verification":
      return { label: "Pending Verification", background: "#fffbeb", color: "#b45309" };
    case "suspended":
      return { label: "Suspended", background: "#fef2f2", color: "#b91c1c" };
    default:
      return { label: status || "Draft", background: "#f3f4f6", color: "#4b5563" };
  }
}

export default function ClinicCliniciansPage() {
  const [clinicians, setClinicians] = useState([]);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [careNotLinked, setCareNotLinked] = useState(false);
  const [error, setError] = useState("");
  const [selectedClinician, setSelectedClinician] = useState(null);
  const [togglingId, setTogglingId] = useState(null);
  const [previewDate, setPreviewDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [previewSlots, setPreviewSlots] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);

  const loadClinicians = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/clinic/clinicians");
      const data = await res.json().catch(() => ({}));
      if (res.status === 503 || data.unavailable) {
        setUnavailable(true);
        setClinicians([]);
        return;
      }
      if (!res.ok) {
        setError(data.message || "Unable to load clinic clinicians.");
        setClinicians([]);
        return;
      }
      setUnavailable(false);
      setCareNotLinked(Boolean(data.careNotLinked));
      setClinicians(data.clinicians || []);
    } catch (err) {
      console.error(err);
      setError("Unable to load clinic clinicians.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      loadClinicians();
    });
  }, [loadClinicians]);

  const handleToggleAssociation = async (clinician) => {
    setTogglingId(clinician.associationId);
    setError("");
    try {
      const res = await fetch("/api/clinic/clinicians", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          associationId: clinician.associationId,
          isActive: !clinician.associationActive,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Unable to update clinic association.");
      } else {
        await loadClinicians();
      }
    } catch (err) {
      console.error(err);
      setError("Unable to update clinic association.");
    } finally {
      setTogglingId(null);
    }
  };

  const loadAvailabilityPreview = async (clinician, date) => {
    const firstService = clinician?.services?.[0];
    if (!firstService || !date) {
      setPreviewSlots([]);
      return;
    }
    setLoadingSlots(true);
    try {
      const mode = firstService.supportsInPerson ? "in_person" : "online";
      const res = await fetch(
        `/api/clinic/clinicians?clinicianId=${encodeURIComponent(clinician.id)}&serviceId=${encodeURIComponent(
          firstService.serviceId
        )}&date=${encodeURIComponent(date)}&mode=${encodeURIComponent(mode)}`
      );
      const data = await res.json().catch(() => ({}));
      setPreviewSlots(data.slots || []);
    } catch {
      setPreviewSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  };

  const openClinicianModal = (clinician) => {
    setSelectedClinician(clinician);
    setPreviewSlots([]);
    loadAvailabilityPreview(clinician, previewDate);
  };

  return (
    <div className={styles.dashboardContainer}>
      <div className={styles.header}>
        <h1>Clinicians &amp; Availability</h1>
        <p>View clinicians associated with your clinic, their verification status, services, and schedules.</p>
      </div>

      {error && (
        <div
          style={{
            marginBottom: "1.25rem",
            padding: "0.9rem 1.15rem",
            borderRadius: "12px",
            background: "#fef2f2",
            border: "1px solid #fecaca",
            color: "#991b1b",
            fontSize: "0.9rem",
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
          }}
        >
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {unavailable ? (
        <div
          style={{
            background: "#ffffff",
            border: "1px solid #e6ddd3",
            borderRadius: "16px",
            padding: "2.5rem 1.5rem",
            textAlign: "center",
          }}
        >
          <Stethoscope size={36} style={{ color: "#b85d6f", marginBottom: "0.75rem" }} />
          <h2 style={{ margin: "0 0 0.5rem 0", fontSize: "1.15rem", color: "#242124" }}>
            Clinician Directory Unavailable
          </h2>
          <p style={{ margin: 0, color: "#5c5658", fontSize: "0.92rem" }}>
            Associated clinicians and availability rules will appear once the Phase 10 Care Booking migration is applied.
          </p>
        </div>
      ) : careNotLinked ? (
        <div
          style={{
            background: "#ffffff",
            border: "1px solid #e6ddd3",
            borderRadius: "16px",
            padding: "2.5rem 1.5rem",
            textAlign: "center",
          }}
        >
          <Stethoscope size={36} style={{ color: "#b85d6f", marginBottom: "0.75rem" }} />
          <h2 style={{ margin: "0 0 0.5rem 0", fontSize: "1.15rem", color: "#242124" }}>
            Clinic Not Yet Linked to Care Network
          </h2>
          <p style={{ margin: 0, color: "#5c5658", fontSize: "0.92rem" }}>
            Your clinic account does not have an active Care Booking clinic profile linked yet.
          </p>
        </div>
      ) : loading ? (
        <div className={styles.tableContainer}>
          <div className={styles.emptyState}>Loading clinic clinicians...</div>
        </div>
      ) : clinicians.length === 0 ? (
        <div
          style={{
            background: "#ffffff",
            border: "1px solid #e6ddd3",
            borderRadius: "16px",
            padding: "2.5rem 1.5rem",
            textAlign: "center",
          }}
        >
          <Stethoscope size={36} style={{ color: "#b85d6f", marginBottom: "0.75rem" }} />
          <h2 style={{ margin: "0 0 0.5rem 0", fontSize: "1.15rem", color: "#242124" }}>
            No Associated Clinicians Yet
          </h2>
          <p style={{ margin: 0, color: "#5c5658", fontSize: "0.92rem" }}>
            Verified clinicians assigned to your clinic by SORA will appear here.
          </p>
        </div>
      ) : (
        <div className={styles.tableContainer}>
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Clinician</th>
                  <th>Verification</th>
                  <th>Assigned Services</th>
                  <th>Modes</th>
                  <th>Availability</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {clinicians.map((clinician) => {
                  const vBadge = getVerificationBadge(clinician.verificationStatus);
                  return (
                    <tr key={clinician.id}>
                      <td>
                        <div className={styles.patientName}>{clinician.displayName}</div>
                        <div className={styles.patientContact}>
                          {clinician.specialization}
                          {clinician.qualifications ? ` • ${clinician.qualifications}` : ""}
                        </div>
                      </td>
                      <td>
                        <span
                          className={styles.badge}
                          style={{ background: vBadge.background, color: vBadge.color }}
                        >
                          {vBadge.label}
                        </span>
                      </td>
                      <td>
                        {clinician.services.length === 0 ? (
                          <span className={styles.patientContact}>No active services</span>
                        ) : (
                          <div style={{ fontSize: "0.85rem", color: "#242124" }}>
                            {clinician.services.map((s) => s.name).join(", ")}
                          </div>
                        )}
                      </td>
                      <td style={{ fontSize: "0.85rem" }}>
                        {clinician.consultationModes.length === 0
                          ? "—"
                          : clinician.consultationModes
                              .map((m) => (m === "in_person" ? "In-Person" : "Online"))
                              .join(", ")}
                      </td>
                      <td>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", fontSize: "0.85rem", fontWeight: 600 }}>
                          {clinician.availabilityStatus === "Schedule Active" ? (
                            <CheckCircle2 size={15} style={{ color: "#5e7c6b" }} />
                          ) : (
                            <Clock size={15} style={{ color: "#b45309" }} />
                          )}
                          {clinician.availabilityStatus}
                        </span>
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <div style={{ display: "inline-flex", gap: "0.5rem" }}>
                          <button
                            type="button"
                            onClick={() => openClinicianModal(clinician)}
                            className={styles.actionBtn}
                          >
                            Schedule &amp; Details
                          </button>
                          <button
                            type="button"
                            disabled={togglingId === clinician.associationId}
                            onClick={() => handleToggleAssociation(clinician)}
                            className={styles.actionBtn}
                          >
                            {togglingId === clinician.associationId
                              ? "Saving..."
                              : clinician.associationActive
                                ? "Pause at Clinic"
                                : "Activate at Clinic"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Clinician Schedule & Details Modal */}
      {selectedClinician && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0, 0, 0, 0.45)",
            zIndex: 1000,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1rem",
          }}
        >
          <div
            style={{
              background: "#ffffff",
              borderRadius: "16px",
              width: "100%",
              maxWidth: "620px",
              maxHeight: "90vh",
              overflowY: "auto",
              border: "1px solid #e6ddd3",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "1.25rem 1.5rem",
                borderBottom: "1px solid #e6ddd3",
                background: "#faf7f2",
              }}
            >
              <div>
                <h2 style={{ margin: 0, fontSize: "1.15rem", color: "#242124" }}>
                  {selectedClinician.displayName}
                </h2>
                <p style={{ margin: "0.2rem 0 0 0", fontSize: "0.84rem", color: "#5c5658" }}>
                  {selectedClinician.specialization} • Timezone: {selectedClinician.schedulingTimezone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedClinician(null)}
                aria-label="Close modal"
                style={{ background: "transparent", border: "none", cursor: "pointer", color: "#5c5658" }}
              >
                <X size={22} />
              </button>
            </div>

            <div style={{ padding: "1.5rem", display: "grid", gap: "1.25rem" }}>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.6rem", flexWrap: "wrap", gap: "0.5rem" }}>
                  <h3 style={{ margin: 0, fontSize: "0.95rem", color: "#242124" }}>
                    Weekly Availability Rules (Read-Only)
                  </h3>
                  <a
                    href="/clinician/availability"
                    style={{ fontSize: "0.82rem", fontWeight: 600, color: "#b85d6f", textDecoration: "underline" }}
                  >
                    Open Clinician Availability Portal
                  </a>
                </div>
                {selectedClinician.weeklySchedule.length === 0 ? (
                  <p style={{ margin: 0, fontSize: "0.88rem", color: "#5c5658" }}>
                    No active weekly availability rules configured.
                  </p>
                ) : (
                  <div style={{ display: "grid", gap: "0.5rem" }}>
                    {selectedClinician.weeklySchedule.map((rule) => (
                      <div
                        key={rule.id}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          padding: "0.65rem 0.85rem",
                          borderRadius: "10px",
                          background: "#faf7f2",
                          border: "1px solid #e6ddd3",
                          fontSize: "0.86rem",
                        }}
                      >
                        <strong>{rule.dayName}</strong>
                        <span>
                          {rule.startTime} – {rule.endTime} ({rule.consultationMode === "in_person" ? "In-Person" : rule.consultationMode === "both" ? "Online & In-Person" : "Online"})
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {selectedClinician.services.length > 0 && (
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.6rem" }}>
                    <h3 style={{ margin: 0, fontSize: "0.95rem", color: "#242124", display: "flex", alignItems: "center", gap: "0.4rem" }}>
                      <Calendar size={16} /> Available Slots Preview
                    </h3>
                    <input
                      type="date"
                      value={previewDate}
                      onChange={(e) => {
                        setPreviewDate(e.target.value);
                        loadAvailabilityPreview(selectedClinician, e.target.value);
                      }}
                      style={{
                        padding: "0.35rem 0.6rem",
                        borderRadius: "8px",
                        border: "1px solid #cfc3b6",
                        fontSize: "0.85rem",
                      }}
                    />
                  </div>
                  {loadingSlots ? (
                    <p style={{ margin: 0, fontSize: "0.86rem", color: "#5c5658" }}>Checking slots...</p>
                  ) : previewSlots.length === 0 ? (
                    <p style={{ margin: 0, fontSize: "0.86rem", color: "#5c5658" }}>
                      No open slots available on {previewDate}.
                    </p>
                  ) : (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem" }}>
                      {previewSlots.map((slot) => (
                        <span
                          key={slot.slotStartAt}
                          style={{
                            padding: "0.35rem 0.7rem",
                            borderRadius: "8px",
                            background: "#f8ecee",
                            color: "#b85d6f",
                            fontSize: "0.82rem",
                            fontWeight: 600,
                          }}
                        >
                          {slot.label}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
