"use client";

import Image from "next/image";
import {
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Eye,
  Video,
  XCircle,
} from "lucide-react";

const STATUS_BADGE_STYLES = {
  sage: { bg: "#EDF2EE", color: "#436350", border: "#CFE0D5" },
  rose: { bg: "#F8ECEE", color: "#A24658", border: "#EBD0D6" },
  danger: { bg: "#FCE8E6", color: "#9E2A2B", border: "#F4C7C3" },
  neutral: { bg: "#F4EFE8", color: "#5C5658", border: "#E5DDD2" },
};

const PAYMENT_STATUS_LABELS = {
  not_required: "Included with SORA+",
  pending: "Payment Pending",
  paid: "Paid",
  failed: "Payment Failed",
  refunded: "Refunded",
  partially_refunded: "Partially Refunded",
};

function formatCareDateTime(isoString) {
  if (!isoString) return "—";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "—";
  const datePart = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
  const timePart = new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(d);
  return `${datePart}, ${timePart}`;
}

function formatInrPaise(paise, currency = "INR") {
  const amount = Number(paise || 0) / 100;
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || "INR",
      maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
    }).format(amount);
  } catch {
    return `₹${amount}`;
  }
}

function getInitials(name = "") {
  const parts = String(name || "")
    .replace(/^dr\.?\s+/i, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "S";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function CareBookingCard({
  booking,
  onContinuePayment,
  onViewDetails,
  onCancelBooking,
  busyBookingId = null,
}) {
  const statusInfo = booking.displayStatus || {
    key: booking.status,
    label: booking.status,
    tone: "neutral",
  };
  const badgeStyle = STATUS_BADGE_STYLES[statusInfo.tone] || STATUS_BADGE_STYLES.neutral;
  const clinicianName = booking.clinician?.displayName || "SORA Clinician";
  const specialization =
    booking.clinician?.specialization || booking.clinician?.designation || "Fertility Care";
  const canContinuePayment =
    statusInfo.key === "awaiting_payment" && booking.payablePaise > 0;
  const canCancel =
    ["confirmed", "pending_payment", "reserved"].includes(booking.status) &&
    !["expired", "payment_failed"].includes(statusInfo.key);
  const isBusy = busyBookingId === booking.id;

  return (
    <article
      style={{
        background: "#FFFFFF",
        border: "1px solid #E9E2D9",
        borderRadius: "14px",
        padding: "18px 20px",
        display: "grid",
        gap: "14px",
        boxShadow: "0 2px 10px rgba(60, 22, 40, 0.03)",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: "12px",
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }}>
          {booking.clinician?.photoUrl ? (
            <Image
              src={booking.clinician.photoUrl}
              alt={clinicianName}
              width={48}
              height={48}
              style={{
                width: "48px",
                height: "48px",
                borderRadius: "999px",
                objectFit: "cover",
                border: "1px solid #E9E2D9",
                flexShrink: 0,
              }}
            />
          ) : (
            <div
              aria-hidden="true"
              style={{
                width: "48px",
                height: "48px",
                borderRadius: "999px",
                background: "#F8ECEE",
                color: "#B85D6F",
                border: "1px solid #EBD0D6",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 700,
                fontSize: "0.95rem",
                flexShrink: 0,
              }}
            >
              {getInitials(clinicianName)}
            </div>
          )}

          <div style={{ minWidth: 0 }}>
            <h3
              style={{
                margin: 0,
                fontSize: "1.02rem",
                fontWeight: 600,
                color: "#3C1628",
                lineHeight: 1.3,
              }}
            >
              {clinicianName}
            </h3>
            <div style={{ fontSize: "0.84rem", color: "#5C5658", marginTop: "2px" }}>
              {specialization}
              {booking.clinician?.qualifications ? ` • ${booking.clinician.qualifications}` : ""}
            </div>
            {booking.service?.name && (
              <div style={{ fontSize: "0.82rem", color: "#7C6D73", marginTop: "2px" }}>
                {booking.service.name}
                {booking.service.durationMinutes ? ` (${booking.service.durationMinutes} min)` : ""}
              </div>
            )}
          </div>
        </div>

        <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              padding: "4px 10px",
              borderRadius: "999px",
              fontSize: "0.76rem",
              fontWeight: 600,
              background: badgeStyle.bg,
              color: badgeStyle.color,
              border: `1px solid ${badgeStyle.border}`,
            }}
          >
            {statusInfo.key === "confirmed" && <CheckCircle2 size={12} aria-hidden="true" />}
            {statusInfo.key === "awaiting_payment" && <Clock size={12} aria-hidden="true" />}
            {statusInfo.label}
          </span>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
          gap: "10px 16px",
          padding: "12px 14px",
          background: "#FAF7F2",
          borderRadius: "10px",
          border: "1px solid #EFE8DF",
          fontSize: "0.84rem",
          color: "#3C1628",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <Calendar size={15} style={{ color: "#B85D6F", flexShrink: 0 }} aria-hidden="true" />
          <div>
            <div style={{ fontSize: "0.72rem", color: "#7C6D73", fontWeight: 500 }}>Date &amp; Time</div>
            <div style={{ fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
              {formatCareDateTime(booking.slotStartAt)}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          {booking.consultationMode === "online" ? (
            <Video size={15} style={{ color: "#5E7C6B", flexShrink: 0 }} aria-hidden="true" />
          ) : (
            <Building2 size={15} style={{ color: "#5E7C6B", flexShrink: 0 }} aria-hidden="true" />
          )}
          <div>
            <div style={{ fontSize: "0.72rem", color: "#7C6D73", fontWeight: 500 }}>Mode / Location</div>
            <div style={{ fontWeight: 600 }}>
              {booking.consultationMode === "online"
                ? "Online Video Consultation"
                : booking.clinic?.name
                  ? `${booking.clinic.name}${booking.clinic.city ? `, ${booking.clinic.city}` : ""}`
                  : "In-Person Clinic Visit"}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <CreditCard size={15} style={{ color: "#7C6D73", flexShrink: 0 }} aria-hidden="true" />
          <div>
            <div style={{ fontSize: "0.72rem", color: "#7C6D73", fontWeight: 500 }}>
              Ref {booking.bookingRef}
            </div>
            <div style={{ fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
              {booking.creditApplied
                ? "SORA+ Credit"
                : formatInrPaise(booking.payablePaise, booking.currency)}{" "}
              <span style={{ fontWeight: 500, color: "#7C6D73" }}>
                • {PAYMENT_STATUS_LABELS[booking.paymentStatus] || booking.paymentStatus}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", justifyContent: "flex-end" }}>
        {canContinuePayment && onContinuePayment && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onContinuePayment(booking)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 14px",
              borderRadius: "8px",
              border: "none",
              background: "#B85D6F",
              color: "#FFFFFF",
              fontSize: "0.84rem",
              fontWeight: 600,
              cursor: isBusy ? "not-allowed" : "pointer",
              opacity: isBusy ? 0.65 : 1,
            }}
          >
            <CreditCard size={14} aria-hidden="true" />
            {isBusy ? "Opening Checkout..." : "Continue Payment"}
          </button>
        )}

        <button
          type="button"
          onClick={() => onViewDetails(booking)}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            padding: "8px 13px",
            borderRadius: "8px",
            border: "1px solid #D6CCC0",
            background: "#FFFFFF",
            color: "#3C1628",
            fontSize: "0.84rem",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          <Eye size={14} aria-hidden="true" />
          View Details
        </button>

        {canCancel && onCancelBooking && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onCancelBooking(booking)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 13px",
              borderRadius: "8px",
              border: "1px solid #E9D0D4",
              background: "#FFF9FA",
              color: "#9E2A2B",
              fontSize: "0.84rem",
              fontWeight: 600,
              cursor: isBusy ? "not-allowed" : "pointer",
            }}
          >
            <XCircle size={14} aria-hidden="true" />
            Cancel
          </button>
        )}
      </div>
    </article>
  );
}
