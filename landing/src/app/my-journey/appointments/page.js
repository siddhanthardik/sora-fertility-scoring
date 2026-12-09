"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Script from "next/script";
import {
  BellRing,
  CalendarCheck2,
  CalendarDays,
  Edit3,
  List,
  Plus,
  Search,
  Stethoscope,
  Trash2,
} from "lucide-react";
import CareBookingCard from "@/components/journey/CareBookingCard";
import CareBookingModal from "@/components/journey/CareBookingModal";
import FertilityCalendar from "@/components/journey/FertilityCalendar";
import {
  AlertBanner,
  ConfirmDialog,
  EmptyState,
  JourneyPageHeader,
  LoadingSkeleton,
  ModalDialog,
} from "@/components/journey/JourneyPrimitives";
import styles from "../journey.module.css";

function formatCareDateTime(isoString) {
  if (!isoString) return "—";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "—";
  return `${new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d)}, ${new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(d)}`;
}

export default function AppointmentsPage() {
  const [activeTab, setActiveTab] = useState("bookings");
  const [bookingModalOpen, setBookingModalOpen] = useState(false);

  // Care Bookings (Phase 10)
  const [bookings, setBookings] = useState([]);
  const [bookingsLoading, setBookingsLoading] = useState(true);
  const [bookingsUnavailable, setBookingsUnavailable] = useState(false);
  const [bookingsUnavailableMsg, setBookingsUnavailableMsg] = useState("");
  const [bookingFilter, setBookingFilter] = useState("all");
  const [bookingSearch, setBookingSearch] = useState("");
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [cancelBookingTarget, setCancelBookingTarget] = useState(null);
  const [busyBookingId, setBusyBookingId] = useState(null);

  // Manual Reminders (Preserved consumer_appointments)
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
  const reminderDateInputRef = useRef(null);

  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadBookings = useCallback(async () => {
    setBookingsLoading(true);
    try {
      const res = await fetch("/api/my-journey/care/bookings");
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setError("Your session has expired. Please sign in again.");
        return;
      }
      if (!res.ok || !data.success) {
        if (data.unavailable || res.status === 503) {
          setBookingsUnavailable(true);
          setBookingsUnavailableMsg(
            data.message ||
              "Care booking records are currently being prepared for your account."
          );
          setBookings([]);
          return;
        }
        setError(data.message || "Unable to load your consultation bookings.");
        return;
      }
      setBookingsUnavailable(false);
      setBookingsUnavailableMsg("");
      setBookings(data.bookings || []);
    } catch {
      setError("Network error while loading your consultation bookings.");
    } finally {
      setBookingsLoading(false);
    }
  }, []);

  const loadAppointments = useCallback(async () => {
    try {
      const res = await fetch("/api/my-journey/appointments");
      const data = await res.json();
      if (res.ok && data.success) setAppointments(data.appointments || []);
      else setError(data.message || "Unable to load appointment reminders.");
    } catch {
      setError("Unable to load appointment reminders.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      loadBookings();
      loadAppointments();
    });
    return () => {
      active = false;
    };
  }, [loadBookings, loadAppointments]);

  const filteredBookings = useMemo(() => {
    const q = bookingSearch.trim().toLowerCase();
    return bookings.filter((b) => {
      const key = b.displayStatus?.key || b.status;
      if (
        bookingFilter === "upcoming" &&
        !["confirmed", "awaiting_payment", "payment_failed"].includes(key)
      ) {
        return false;
      }
      if (bookingFilter === "completed" && key !== "completed") return false;
      if (bookingFilter === "cancelled" && !["cancelled", "expired"].includes(key)) {
        return false;
      }
      if (!q) return true;
      return `${b.clinician?.displayName || ""} ${b.clinician?.specialization || ""} ${
        b.service?.name || ""
      } ${b.clinic?.name || ""} ${b.bookingRef || ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [bookings, bookingFilter, bookingSearch]);

  const filteredReminders = useMemo(() => {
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

  const handleContinuePayment = async (booking) => {
    if (!booking?.id || busyBookingId) return;
    setError("");
    setNotice("");
    setBusyBookingId(booking.id);

    try {
      const res = await fetch("/api/my-journey/care/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: booking.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success || !data.checkout) {
        throw new Error(data.message || "Unable to resume payment for this booking.");
      }

      if (typeof window === "undefined" || typeof window.Razorpay !== "function") {
        throw new Error("Payment script is still loading. Please try again in a moment.");
      }

      const { razorpayOrderId, amountPaise, currency, publicKeyId, bookingRef } = data.checkout;
      const rzp = new window.Razorpay({
        key: publicKeyId,
        amount: amountPaise,
        currency,
        name: "SORA Fertility",
        description: `Consultation Payment (${bookingRef})`,
        order_id: razorpayOrderId,
        theme: { color: "#B85D6F" },
        modal: {
          ondismiss: () => setBusyBookingId(null),
        },
        handler: async (rzpResp) => {
          try {
            const verifyRes = await fetch("/api/my-journey/care/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                bookingId: booking.id,
                razorpay_order_id: rzpResp.razorpay_order_id,
                razorpay_payment_id: rzpResp.razorpay_payment_id,
                razorpay_signature: rzpResp.razorpay_signature,
              }),
            });
            const verifyData = await verifyRes.json().catch(() => ({}));
            if (!verifyRes.ok || !verifyData.success) {
              throw new Error(verifyData.message || "Unable to verify payment.");
            }
            setNotice(`Booking ${bookingRef} is now confirmed.`);
            await loadBookings();
          } catch (err) {
            setError(err.message);
          } finally {
            setBusyBookingId(null);
          }
        },
      });
      rzp.on("payment.failed", (resp) => {
        setBusyBookingId(null);
        setError(resp?.error?.description || "Payment did not complete.");
      });
      rzp.open();
    } catch (err) {
      setError(err.message || "Unable to resume payment.");
      setBusyBookingId(null);
    }
  };

  const confirmCancelCareBooking = async () => {
    if (!cancelBookingTarget || busyBookingId) return;
    setError("");
    setNotice("");
    setBusyBookingId(cancelBookingTarget.id);
    try {
      const res = await fetch(
        `/api/my-journey/care/bookings/${encodeURIComponent(cancelBookingTarget.id)}/cancel`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: "Cancelled by patient from My Bookings" }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Unable to cancel booking.");
      }
      setNotice(`Booking ${cancelBookingTarget.bookingRef} has been cancelled.`);
      setCancelBookingTarget(null);
      await loadBookings();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyBookingId(null);
    }
  };

  // Manual Reminder Handlers (100% preserved)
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
      setNotice("Reminder added to your record.");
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
      setNotice("Reminder updated.");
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
    setNotice(`Reminder marked as ${status}.`);
    await loadAppointments();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await fetch(`/api/my-journey/appointments?id=${encodeURIComponent(deleteTarget.id)}`, {
      method: "DELETE",
    });
    setDeleteTarget(null);
    setNotice("Reminder removed.");
    await loadAppointments();
  };

  const focusReminderForm = () => {
    setActiveTab("reminders");
    setTimeout(() => {
      reminderDateInputRef.current?.focus();
    }, 50);
  };

  return (
    <div style={{ display: "grid", gap: "20px" }}>
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />

      <JourneyPageHeader
        title="Appointments"
        subtitle="Your care journey, organized in one place."
        breadcrumbs={[
          { label: "Overview", href: "/my-journey" },
          { label: "Appointments" },
        ]}
        actions={
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "4px" }}>
            <button
              type="button"
              onClick={() => setBookingModalOpen(true)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                padding: "11px 20px",
                borderRadius: "10px",
                border: "none",
                background: "#B85D6F",
                color: "#FFFFFF",
                fontSize: "0.9rem",
                fontWeight: 600,
                cursor: "pointer",
                boxShadow: "0 4px 12px rgba(184, 93, 111, 0.22)",
              }}
            >
              <Stethoscope size={16} aria-hidden="true" />
              Book an Appointment
            </button>
            <span style={{ fontSize: "0.76rem", color: "#7C6D73" }}>
              Find the right specialist and schedule your consultation.
            </span>
          </div>
        }
      />

      <AlertBanner type="error" message={error} />
      <AlertBanner type="success" message={notice} />

      {/* Segmented Navigation: My Bookings vs My Reminders */}
      <div
        role="tablist"
        aria-label="Appointment sections"
        style={{
          display: "inline-flex",
          flexWrap: "wrap",
          gap: "8px",
          background: "#F4EFE8",
          padding: "5px",
          borderRadius: "12px",
          border: "1px solid #E5DDD2",
          width: "fit-content",
        }}
      >
        {[
          {
            id: "bookings",
            label: "My Bookings",
            count: bookings.length,
            icon: CalendarCheck2,
          },
          {
            id: "reminders",
            label: "My Reminders",
            count: appointments.length,
            icon: BellRing,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                padding: "9px 16px",
                borderRadius: "9px",
                border: active ? "1px solid #E5DDD2" : "1px solid transparent",
                background: active ? "#FFFFFF" : "transparent",
                color: active ? "#3C1628" : "#5C5658",
                fontSize: "0.88rem",
                fontWeight: 600,
                cursor: "pointer",
                boxShadow: active ? "0 1px 4px rgba(60, 22, 40, 0.06)" : "none",
              }}
            >
              <Icon size={15} style={{ color: active ? "#B85D6F" : "#7C6D73" }} aria-hidden="true" />
              <span>{tab.label}</span>
              <span
                style={{
                  padding: "1px 7px",
                  borderRadius: "999px",
                  fontSize: "0.74rem",
                  background: active ? "#F8ECEE" : "#E9E2D9",
                  color: active ? "#A24658" : "#5C5658",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: MY BOOKINGS (Phase 10 Care Booking Network) */}
      {activeTab === "bookings" && (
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
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              {[
                { id: "all", label: "All" },
                { id: "upcoming", label: "Upcoming & Pending" },
                { id: "completed", label: "Completed" },
                { id: "cancelled", label: "Cancelled" },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setBookingFilter(t.id)}
                  style={{
                    padding: "7px 14px",
                    borderRadius: "8px",
                    border: `1px solid ${bookingFilter === t.id ? "#B85D6F" : "#D6CCC0"}`,
                    background: bookingFilter === t.id ? "#B85D6F" : "#FFFFFF",
                    color: bookingFilter === t.id ? "#FFFFFF" : "#3C1628",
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
              <Search
                size={14}
                style={{
                  position: "absolute",
                  left: "10px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  color: "#7C6D73",
                }}
              />
              <input
                type="search"
                value={bookingSearch}
                onChange={(e) => setBookingSearch(e.target.value)}
                placeholder="Search clinician or ref..."
                aria-label="Search booked consultations"
                className={styles.input}
                style={{ paddingLeft: "30px", width: "220px" }}
              />
            </div>
          </div>

          {bookingsLoading ? (
            <LoadingSkeleton rows={3} />
          ) : bookingsUnavailable ? (
            <EmptyState
              icon={Stethoscope}
              title="Consultation Bookings Unavailable"
              description={bookingsUnavailableMsg}
              action={
                <button
                  type="button"
                  onClick={focusReminderForm}
                  className={styles.btnSecondary}
                >
                  Add a Personal Reminder Instead
                </button>
              }
            />
          ) : bookings.length === 0 ? (
            <EmptyState
              icon={Stethoscope}
              title="No appointments booked yet."
              description="Find a specialist and take the next step in your care journey."
              action={
                <button
                  type="button"
                  onClick={() => setBookingModalOpen(true)}
                  className={styles.btnPrimary}
                >
                  <Stethoscope size={15} aria-hidden="true" />
                  Find a Specialist
                </button>
              }
            />
          ) : filteredBookings.length === 0 ? (
            <EmptyState
              title="No bookings match this filter"
              description="Try switching status filters or clearing your search query."
            />
          ) : (
            <div style={{ display: "grid", gap: "12px" }}>
              {filteredBookings.map((booking) => (
                <CareBookingCard
                  key={booking.id}
                  booking={booking}
                  busyBookingId={busyBookingId}
                  onContinuePayment={handleContinuePayment}
                  onViewDetails={(b) => setSelectedBooking(b)}
                  onCancelBooking={(b) => setCancelBookingTarget(b)}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: MY REMINDERS (Preserved Manual Appointments CRUD & Calendar) */}
      {activeTab === "reminders" && (
        <div style={{ display: "grid", gap: "20px" }}>
          <section className={styles.card} style={{ marginBottom: 0 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
                flexWrap: "wrap",
                marginBottom: "14px",
              }}
            >
              <h2 className={styles.cardTitle} style={{ marginBottom: 0 }}>
                Add Appointment Reminder
              </h2>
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
                        padding: "7px 12px",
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
            </div>

            <form onSubmit={handleCreate}>
              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label htmlFor="appt-at" className={styles.label}>
                    Date &amp; Time *
                  </label>
                  <input
                    ref={reminderDateInputRef}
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
                <Plus size={15} aria-hidden="true" /> {saving ? "Saving..." : "Save Reminder"}
              </button>
            </form>
          </section>

          {viewMode === "calendar" && (
            <section className={styles.card} style={{ marginBottom: 0 }}>
              <h2 className={styles.cardTitle}>Reminder Calendar</h2>
              <FertilityCalendar appointments={appointments} />
            </section>
          )}

          <section className={styles.card} style={{ marginBottom: 0 }}>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
                marginBottom: "14px",
              }}
            >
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
                <Search
                  size={14}
                  style={{
                    position: "absolute",
                    left: "10px",
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: "#7C6D73",
                  }}
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search doctor or notes..."
                  aria-label="Search appointment reminders"
                  className={styles.input}
                  style={{ paddingLeft: "30px", width: "220px" }}
                />
              </div>
            </div>

            {loading ? (
              <LoadingSkeleton rows={3} />
            ) : filteredReminders.length === 0 ? (
              <EmptyState
                icon={BellRing}
                title="No appointment reminders yet"
                description="Keep track of external lab draws, scans, or clinic visits arranged outside SORA."
                action={
                  <button type="button" onClick={focusReminderForm} className={styles.btnSecondary}>
                    <Plus size={14} aria-hidden="true" /> Add Reminder
                  </button>
                }
              />
            ) : (
              <ul className={styles.list}>
                {filteredReminders.map((appt) => (
                  <li key={appt.id} className={styles.listItem}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                        gap: "12px",
                        flexWrap: "wrap",
                      }}
                    >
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
                          {formatCareDateTime(appt.appointment_at)}
                          {appt.location_or_link ? ` • ${appt.location_or_link}` : ""}
                        </div>
                        {appt.notes && (
                          <p style={{ margin: "6px 0 0", fontSize: "0.86rem", color: "#5C5658" }}>
                            {appt.notes}
                          </p>
                        )}
                      </div>
                      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                        <button
                          type="button"
                          onClick={() => setEditing({ ...appt })}
                          className={styles.btnSecondary}
                        >
                          <Edit3 size={14} /> Edit
                        </button>
                        {appt.status === "upcoming" && (
                          <>
                            <button
                              type="button"
                              onClick={() => updateStatus(appt.id, "completed")}
                              className={styles.btnSecondary}
                            >
                              Complete
                            </button>
                            <button
                              type="button"
                              onClick={() => updateStatus(appt.id, "cancelled")}
                              className={styles.btnSecondary}
                            >
                              Cancel
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(appt)}
                          className={styles.btnDanger}
                          aria-label={`Delete reminder with ${appt.doctor_or_clinic}`}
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
        </div>
      )}

      {/* Care Booking Wizard Modal */}
      <CareBookingModal
        open={bookingModalOpen}
        onClose={() => setBookingModalOpen(false)}
        onBookingConfirmed={() => {
          loadBookings();
        }}
      />

      {/* Booking Details Modal */}
      <ModalDialog
        open={Boolean(selectedBooking)}
        title="Consultation Details"
        onClose={() => setSelectedBooking(null)}
      >
        {selectedBooking && (
          <div style={{ display: "grid", gap: "10px", fontSize: "0.9rem", color: "#3C1628" }}>
            <div>
              <strong>Booking Reference:</strong> {selectedBooking.bookingRef}
            </div>
            <div>
              <strong>Status:</strong> {selectedBooking.displayStatus?.label || selectedBooking.status}
            </div>
            <div>
              <strong>Clinician:</strong> {selectedBooking.clinician?.displayName} (
              {selectedBooking.clinician?.specialization})
            </div>
            <div>
              <strong>Service:</strong> {selectedBooking.service?.name}
            </div>
            <div>
              <strong>Date &amp; Time:</strong> {formatCareDateTime(selectedBooking.slotStartAt)}
            </div>
            <div>
              <strong>Mode:</strong>{" "}
              {selectedBooking.consultationMode === "online" ? "Online Video" : "In-Person"}
            </div>
            {selectedBooking.clinic && (
              <div>
                <strong>Clinic:</strong> {selectedBooking.clinic.name} —{" "}
                {selectedBooking.clinic.addressLine}, {selectedBooking.clinic.city}
                {selectedBooking.clinic.checkinInstructions
                  ? ` (${selectedBooking.clinic.checkinInstructions})`
                  : ""}
              </div>
            )}
            {selectedBooking.patientReason && (
              <div>
                <strong>Reason:</strong> {selectedBooking.patientReason}
              </div>
            )}
            {selectedBooking.patientQuestions && (
              <div>
                <strong>Questions:</strong> {selectedBooking.patientQuestions}
              </div>
            )}
          </div>
        )}
      </ModalDialog>

      {/* Cancel Care Booking Confirmation */}
      <ConfirmDialog
        open={Boolean(cancelBookingTarget)}
        title="Cancel Consultation Booking"
        message={`Are you sure you want to cancel booking "${cancelBookingTarget?.bookingRef || ""}" with ${cancelBookingTarget?.clinician?.displayName || "this clinician"}?`}
        onConfirm={confirmCancelCareBooking}
        onCancel={() => setCancelBookingTarget(null)}
      />

      {/* Edit Manual Reminder Modal */}
      <ModalDialog
        open={Boolean(editing)}
        title="Edit Appointment Reminder"
        onClose={() => setEditing(null)}
      >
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
              {saving ? "Saving..." : "Update Reminder"}
            </button>
          </form>
        )}
      </ModalDialog>

      {/* Delete Manual Reminder Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Reminder"
        message={`Remove the appointment reminder with "${deleteTarget?.doctor_or_clinic || ""}"?`}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
