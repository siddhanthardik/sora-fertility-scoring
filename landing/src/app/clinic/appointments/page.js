"use client";

import { useState, useEffect, useCallback } from "react";
import { CalendarCheck, Video, MapPin, Eye, XCircle, X, AlertCircle } from "lucide-react";
import styles from "../clinic.module.css";

function formatDateTime(iso, tz = "Asia/Kolkata") {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: tz,
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(d);
  } catch {
    return d.toLocaleString();
  }
}

function formatMoney(paise, currency = "INR") {
  if (!Number.isFinite(paise)) return "—";
  const amount = (paise / 100).toLocaleString("en-IN", {
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return currency === "INR" ? `₹${amount}` : `${currency} ${amount}`;
}

function getStatusPillStyle(key) {
  switch (key) {
    case "confirmed":
      return { background: "#eef5f1", color: "#3f5b4c" };
    case "completed":
      return { background: "#eff6ff", color: "#1d4ed8" };
    case "awaiting_payment":
      return { background: "#fffbeb", color: "#b45309" };
    case "payment_failed":
    case "cancelled":
      return { background: "#fef2f2", color: "#b91c1c" };
    default:
      return { background: "#f3f4f6", color: "#4b5563" };
  }
}

function formatPaymentStatus(status) {
  switch (status) {
    case "paid":
      return "Paid";
    case "not_required":
      return "SORA+ Credit";
    case "pending":
      return "Pending";
    case "failed":
      return "Failed";
    case "refunded":
      return "Refunded";
    case "partially_refunded":
      return "Partially Refunded";
    default:
      return status || "—";
  }
}

export default function ClinicAppointmentsPage() {
  const [filter, setFilter] = useState("upcoming");
  const [bookings, setBookings] = useState([]);
  const [counts, setCounts] = useState({ upcoming: 0, pending: 0, completed: 0, cancelled: 0 });
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [careNotLinked, setCareNotLinked] = useState(false);
  const [error, setError] = useState("");
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);

  const loadAppointments = useCallback(async (activeFilter) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/clinic/appointments?filter=${encodeURIComponent(activeFilter)}`);
      const data = await res.json().catch(() => ({}));
      if (res.status === 503 || data.unavailable) {
        setUnavailable(true);
        setBookings([]);
        return;
      }
      if (!res.ok) {
        setError(data.message || "Unable to load clinic appointments.");
        setBookings([]);
        return;
      }
      setUnavailable(false);
      setCareNotLinked(Boolean(data.careNotLinked));
      setBookings(data.bookings || []);
      setCounts(data.counts || { upcoming: 0, pending: 0, completed: 0, cancelled: 0 });
    } catch (err) {
      console.error(err);
      setError("Unable to load clinic appointments.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = queueMicrotask(() => {
      loadAppointments(filter);
    });
    return () => id;
  }, [filter, loadAppointments]);

  const handleCancelConfirm = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    setError("");
    try {
      const res = await fetch(`/api/clinic/appointments/${cancelTarget.id}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reason: cancelReason.trim() || "Cancelled by clinic",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Unable to cancel appointment.");
      } else {
        setCancelTarget(null);
        setCancelReason("");
        if (selectedBooking?.id === cancelTarget.id) {
          setSelectedBooking(null);
        }
        await loadAppointments(filter);
      }
    } catch (err) {
      console.error(err);
      setError("Unable to cancel appointment.");
    } finally {
      setCancelling(false);
    }
  };

  const filters = [
    { id: "upcoming", label: `Upcoming (${counts.upcoming})` },
    { id: "completed", label: `Completed (${counts.completed})` },
    { id: "cancelled", label: `Cancelled (${counts.cancelled})` },
  ];

  return (
    <div className={styles.dashboardContainer}>
      <div className={styles.header}>
        <h1>Appointments</h1>
        <p>Manage patient consultation bookings scheduled with your clinic.</p>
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

      {/* Three Simple Filters */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginBottom: "1.5rem" }}>
        {filters.map((item) => {
          const active = filter === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              style={{
                padding: "0.55rem 1.1rem",
                borderRadius: "999px",
                border: active ? "1px solid #b85d6f" : "1px solid #e6ddd3",
                background: active ? "#f8ecee" : "#ffffff",
                color: active ? "#b85d6f" : "#5c5658",
                fontWeight: 600,
                fontSize: "0.875rem",
                cursor: "pointer",
              }}
            >
              {item.label}
            </button>
          );
        })}
      </div>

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
          <CalendarCheck size={36} style={{ color: "#b85d6f", marginBottom: "0.75rem" }} />
          <h2 style={{ margin: "0 0 0.5rem 0", fontSize: "1.15rem", color: "#242124" }}>
            Care Booking Service Unavailable
          </h2>
          <p style={{ margin: 0, color: "#5c5658", fontSize: "0.92rem" }}>
            Consultation bookings will appear here once the Phase 10 Care Booking database migration is applied.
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
          <CalendarCheck size={36} style={{ color: "#b85d6f", marginBottom: "0.75rem" }} />
          <h2 style={{ margin: "0 0 0.5rem 0", fontSize: "1.15rem", color: "#242124" }}>
            Clinic Not Yet Linked to Care Network
          </h2>
          <p style={{ margin: 0, color: "#5c5658", fontSize: "0.92rem" }}>
            Your clinic account has not been linked to a published Care Booking clinic profile yet.
          </p>
        </div>
      ) : (
        <div className={styles.tableContainer}>
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Patient &amp; Reference</th>
                  <th>Clinician &amp; Service</th>
                  <th>Date &amp; Time</th>
                  <th>Mode</th>
                  <th>Payment</th>
                  <th>Booking Status</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="7" className={styles.emptyState}>
                      Loading appointments...
                    </td>
                  </tr>
                ) : bookings.length === 0 ? (
                  <tr>
                    <td colSpan="7" className={styles.emptyState}>
                      No {filter} appointments found for your clinic.
                    </td>
                  </tr>
                ) : (
                  bookings.map((booking) => (
                    <tr key={booking.id}>
                      <td>
                        <div className={styles.patientName}>{booking.patientName}</div>
                        <div className={styles.patientContact}>{booking.bookingRef}</div>
                      </td>
                      <td>
                        <div className={styles.patientName}>
                          {booking.clinician?.displayName || "Assigned Clinician"}
                        </div>
                        <div className={styles.patientContact}>
                          {booking.service?.name || "Consultation"}
                        </div>
                      </td>
                      <td>
                        <div>{formatDateTime(booking.slotStartAt, booking.clinicianTimezone)}</div>
                        <div className={styles.patientContact}>{booking.clinicianTimezone}</div>
                      </td>
                      <td>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", fontSize: "0.85rem" }}>
                          {booking.consultationMode === "in_person" ? (
                            <>
                              <MapPin size={14} style={{ color: "#b85d6f" }} /> In-Person
                            </>
                          ) : (
                            <>
                              <Video size={14} style={{ color: "#5e7c6b" }} /> Online
                            </>
                          )}
                        </span>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, fontSize: "0.85rem" }}>
                          {formatPaymentStatus(booking.paymentStatus)}
                        </div>
                        <div className={styles.patientContact}>
                          {booking.creditApplied ? "Complimentary Credit" : formatMoney(booking.payablePaise, booking.currency)}
                        </div>
                      </td>
                      <td>
                        <span className={styles.badge} style={getStatusPillStyle(booking.displayStatus?.key)}>
                          {booking.displayStatus?.label || booking.status}
                        </span>
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <div style={{ display: "inline-flex", gap: "0.5rem" }}>
                          <button
                            type="button"
                            onClick={() => setSelectedBooking(booking)}
                            className={styles.actionBtn}
                          >
                            <Eye size={15} /> Details
                          </button>
                          {booking.canCancel && (
                            <button
                              type="button"
                              onClick={() => {
                                setCancelTarget(booking);
                                setCancelReason("");
                              }}
                              className={styles.actionBtn}
                              style={{ color: "#991b1b", borderColor: "#fecaca", background: "#fef2f2" }}
                            >
                              <XCircle size={15} /> Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Booking Details Modal (never exposes clinical notes) */}
      {selectedBooking && (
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
              maxWidth: "560px",
              border: "1px solid #e6ddd3",
              overflow: "hidden",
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
                <h2 style={{ margin: 0, fontSize: "1.15rem", color: "#242124" }}>Appointment Details</h2>
                <p style={{ margin: "0.2rem 0 0 0", fontSize: "0.82rem", color: "#5c5658" }}>
                  Ref: {selectedBooking.bookingRef}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                aria-label="Close modal"
                style={{ background: "transparent", border: "none", cursor: "pointer", color: "#5c5658" }}
              >
                <X size={22} />
              </button>
            </div>

            <div style={{ padding: "1.5rem", display: "grid", gap: "0.85rem", fontSize: "0.9rem" }}>
              <div>
                <strong>Patient:</strong> {selectedBooking.patientName}
              </div>
              <div>
                <strong>Clinician:</strong> {selectedBooking.clinician?.displayName || "Assigned Clinician"}
                {selectedBooking.clinician?.specialization ? ` (${selectedBooking.clinician.specialization})` : ""}
              </div>
              <div>
                <strong>Service:</strong> {selectedBooking.service?.name || "Consultation"}
                {selectedBooking.service?.durationMinutes ? ` • ${selectedBooking.service.durationMinutes} mins` : ""}
              </div>
              <div>
                <strong>Date &amp; Time:</strong>{" "}
                {formatDateTime(selectedBooking.slotStartAt, selectedBooking.clinicianTimezone)} (
                {selectedBooking.clinicianTimezone})
              </div>
              <div>
                <strong>Mode:</strong>{" "}
                {selectedBooking.consultationMode === "in_person" ? "In-Person" : "Online"}
                {selectedBooking.clinic?.name ? ` — ${selectedBooking.clinic.name}` : ""}
              </div>
              <div>
                <strong>Booking Status:</strong> {selectedBooking.displayStatus?.label || selectedBooking.status}
              </div>
              <div>
                <strong>Payment Status:</strong> {formatPaymentStatus(selectedBooking.paymentStatus)} (
                {selectedBooking.creditApplied
                  ? "Complimentary SORA+ Credit"
                  : formatMoney(selectedBooking.payablePaise, selectedBooking.currency)}
                )
              </div>
              {selectedBooking.cancellationReason && (
                <div>
                  <strong>Cancellation Reason:</strong> {selectedBooking.cancellationReason}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Cancel Confirmation Modal */}
      {cancelTarget && (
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
              maxWidth: "460px",
              border: "1px solid #e6ddd3",
              padding: "1.5rem",
            }}
          >
            <h2 style={{ margin: "0 0 0.5rem 0", fontSize: "1.1rem", color: "#242124" }}>
              Cancel Appointment?
            </h2>
            <p style={{ margin: "0 0 1rem 0", fontSize: "0.88rem", color: "#5c5658", lineHeight: 1.5 }}>
              Cancel <strong>{cancelTarget.bookingRef}</strong> for {cancelTarget.patientName} with{" "}
              {cancelTarget.clinician?.displayName || "the clinician"}? Any eligible SORA+ credit will be
              restored automatically.
            </p>
            <label
              htmlFor="clinic-cancel-reason"
              style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, marginBottom: "0.35rem" }}
            >
              Reason (optional)
            </label>
            <input
              id="clinic-cancel-reason"
              type="text"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="e.g., Clinician schedule change"
              style={{
                width: "100%",
                padding: "0.6rem 0.75rem",
                borderRadius: "8px",
                border: "1px solid #cfc3b6",
                marginBottom: "1.25rem",
                boxSizing: "border-box",
              }}
            />
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.75rem" }}>
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                disabled={cancelling}
                className={styles.actionBtn}
              >
                Keep Appointment
              </button>
              <button
                type="button"
                onClick={handleCancelConfirm}
                disabled={cancelling}
                className={styles.actionBtn}
                style={{ background: "#991b1b", color: "#ffffff", borderColor: "#991b1b" }}
              >
                {cancelling ? "Cancelling..." : "Confirm Cancel"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
