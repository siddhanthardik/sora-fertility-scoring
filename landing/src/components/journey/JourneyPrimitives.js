"use client";

import Link from "next/link";
import { AlertCircle, CheckCircle2, ChevronRight, Inbox, X } from "lucide-react";

export function JourneyPageHeader({
  title,
  subtitle = "",
  breadcrumbs = [],
  actions = null,
}) {
  return (
    <header
      style={{
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "space-between",
        alignItems: "flex-end",
        gap: "16px",
        marginBottom: "24px",
        paddingBottom: "18px",
        borderBottom: "1px solid #E9E2D9",
      }}
    >
      <div>
        {breadcrumbs.length > 0 && (
          <nav
            aria-label="Breadcrumb"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              fontSize: "0.78rem",
              color: "#7C6D73",
              marginBottom: "6px",
            }}
          >
            {breadcrumbs.map((crumb, idx) => (
              <span
                key={`${crumb.label}-${idx}`}
                style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
              >
                {idx > 0 && <ChevronRight size={13} aria-hidden="true" />}
                {crumb.href && idx < breadcrumbs.length - 1 ? (
                  <Link
                    href={crumb.href}
                    style={{ color: "#B85D6F", textDecoration: "none", fontWeight: 600 }}
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span style={{ color: "#5C5658", fontWeight: 600 }}>{crumb.label}</span>
                )}
              </span>
            ))}
          </nav>
        )}
        <h1
          style={{
            margin: 0,
            fontFamily: "var(--font-sans)",
            fontSize: "var(--text-page-title, clamp(1.75rem, 2.6vw, 2.125rem))",
            fontWeight: 700,
            letterSpacing: "-0.02em",
            color: "#3C1628",
            lineHeight: 1.2,
          }}
        >
          {title}
        </h1>
        {subtitle && (
          <p style={{ margin: "6px 0 0", fontSize: "0.94rem", color: "#5C5658", lineHeight: 1.5 }}>
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>{actions}</div>}
    </header>
  );
}

export function JourneyStatCard({ label, value, hint = "", tone = "default", href = null }) {
  const accent = tone === "rose" ? "#B85D6F" : tone === "sage" ? "#5E7C6B" : "#3C1628";
  const content = (
    <div
      style={{
        background: "#FFFFFF",
        border: "1px solid #E9E2D9",
        borderRadius: "12px",
        padding: "16px 18px",
        height: "100%",
        boxSizing: "border-box",
      }}
    >
      <div style={{ fontSize: "0.78rem", fontWeight: 600, color: "#5C5658", marginBottom: "6px" }}>
        {label}
      </div>
      <div
        style={{
          fontFamily: "var(--font-sans)",
          fontVariantNumeric: "tabular-nums",
          fontSize: "clamp(1.4rem, 2vw, 1.75rem)",
          fontWeight: 700,
          letterSpacing: "-0.015em",
          color: accent,
          lineHeight: 1.2,
        }}
      >
        {value}
      </div>
      {hint && <div style={{ fontSize: "0.77rem", color: "#7C6D73", marginTop: "5px" }}>{hint}</div>}
    </div>
  );

  if (href) {
    return (
      <Link href={href} style={{ textDecoration: "none", display: "block" }}>
        {content}
      </Link>
    );
  }
  return content;
}

export function ChartContainer({ title, subtitle = "", actions = null, children }) {
  return (
    <section
      style={{
        background: "#FFFFFF",
        border: "1px solid #E9E2D9",
        borderRadius: "14px",
        padding: "20px 22px",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: "12px",
          flexWrap: "wrap",
          marginBottom: "16px",
        }}
      >
        <div>
          <h2
            style={{
              margin: 0,
              fontFamily: "var(--font-display)",
              fontSize: "1.12rem",
              fontWeight: 700,
              color: "#3C1628",
            }}
          >
            {title}
          </h2>
          {subtitle && (
            <p style={{ margin: "3px 0 0", fontSize: "0.84rem", color: "#5C5658" }}>{subtitle}</p>
          )}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function EmptyState({ title = "Nothing logged yet", description = "", action = null }) {
  return (
    <div
      style={{
        background: "#FAF7F2",
        border: "1px dashed #D6CCC0",
        borderRadius: "12px",
        padding: "32px 20px",
        textAlign: "center",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "8px",
      }}
    >
      <div
        style={{
          width: "40px",
          height: "40px",
          borderRadius: "10px",
          background: "#F8ECEE",
          color: "#B85D6F",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Inbox size={19} aria-hidden="true" />
      </div>
      <div style={{ fontWeight: 700, color: "#3C1628", fontSize: "0.98rem" }}>{title}</div>
      {description && (
        <p style={{ margin: 0, maxWidth: "440px", fontSize: "0.86rem", color: "#5C5658", lineHeight: 1.55 }}>
          {description}
        </p>
      )}
      {action && <div style={{ marginTop: "6px" }}>{action}</div>}
    </div>
  );
}

export function LoadingSkeleton({ rows = 3 }) {
  return (
    <div style={{ display: "grid", gap: "12px" }} aria-busy="true" aria-label="Loading content">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          style={{
            height: i === 0 ? "96px" : "64px",
            borderRadius: "12px",
            background: "linear-gradient(90deg, #F4EFE8 25%, #FAF7F2 50%, #F4EFE8 75%)",
            border: "1px solid #E9E2D9",
          }}
        />
      ))}
    </div>
  );
}

export function AlertBanner({ type = "error", message }) {
  if (!message) return null;
  const isSuccess = type === "success";
  return (
    <div
      role={isSuccess ? "status" : "alert"}
      style={{
        display: "flex",
        alignItems: "center",
        gap: "8px",
        padding: "11px 14px",
        borderRadius: "10px",
        marginBottom: "16px",
        fontSize: "0.88rem",
        fontWeight: 500,
        background: isSuccess ? "#EDF2EE" : "#FCE8E6",
        border: `1px solid ${isSuccess ? "#C5D5CA" : "#F2C7C4"}`,
        color: isSuccess ? "#395745" : "#9E2A2B",
      }}
    >
      {isSuccess ? <CheckCircle2 size={16} aria-hidden="true" /> : <AlertCircle size={16} aria-hidden="true" />}
      <span>{message}</span>
    </div>
  );
}

export function ModalDialog({ open, title, onClose, children, maxWidth = "540px" }) {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 110,
        background: "rgba(36, 33, 36, 0.45)",
        display: "grid",
        placeItems: "center",
        padding: "16px",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth,
          maxHeight: "90vh",
          overflowY: "auto",
          background: "#FFFFFF",
          border: "1px solid #E9E2D9",
          borderRadius: "16px",
          padding: "24px",
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "16px",
          }}
        >
          <h2
            style={{
              margin: 0,
              fontFamily: "var(--font-display)",
              fontSize: "1.2rem",
              color: "#3C1628",
            }}
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            style={{
              width: "32px",
              height: "32px",
              borderRadius: "8px",
              border: "1px solid #E9E2D9",
              background: "#FAF7F2",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
          >
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title = "Confirm Deletion",
  message,
  confirmLabel = "Delete",
  onConfirm,
  onCancel,
}) {
  if (!open) return null;
  return (
    <ModalDialog open={open} title={title} onClose={onCancel} maxWidth="400px">
      <p style={{ margin: "0 0 18px", fontSize: "0.9rem", color: "#5C5658", lineHeight: 1.55 }}>
        {message}
      </p>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
        <button
          type="button"
          onClick={onCancel}
          style={{
            padding: "8px 14px",
            borderRadius: "8px",
            border: "1px solid #D6CCC0",
            background: "#FFFFFF",
            color: "#242124",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          style={{
            padding: "8px 16px",
            borderRadius: "8px",
            border: "none",
            background: "#9E2A2B",
            color: "#FFFFFF",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          {confirmLabel}
        </button>
      </div>
    </ModalDialog>
  );
}
