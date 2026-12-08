"use client";

import Link from "next/link";
import { AlertCircle, Inbox, Loader2, Lock, Search, X } from "lucide-react";

export function LoadingState({ message = "Loading..." }) {
  return (
    <div
      style={{
        background: "#FFFFFF",
        border: "1px solid #E9E2D9",
        borderRadius: "14px",
        padding: "44px 24px",
        textAlign: "center",
        color: "#5C5658",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "10px",
      }}
    >
      <Loader2 size={22} style={{ color: "#B85D6F" }} aria-hidden="true" />
      <span style={{ fontSize: "0.92rem", fontWeight: 500 }}>{message}</span>
    </div>
  );
}

export function EmptyState({ title = "No records found", description = "", action = null }) {
  return (
    <div
      style={{
        background: "#FFFFFF",
        border: "1px solid #E9E2D9",
        borderRadius: "14px",
        padding: "48px 24px",
        textAlign: "center",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "10px",
      }}
    >
      <div
        style={{
          width: "44px",
          height: "44px",
          borderRadius: "12px",
          background: "#F8ECEE",
          color: "#B85D6F",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Inbox size={20} aria-hidden="true" />
      </div>
      <h2 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700, color: "#3C1628" }}>{title}</h2>
      {description && (
        <p style={{ margin: 0, maxWidth: "460px", fontSize: "0.9rem", color: "#5C5658", lineHeight: 1.55 }}>
          {description}
        </p>
      )}
      {action && <div style={{ marginTop: "8px" }}>{action}</div>}
    </div>
  );
}

export function ErrorState({ message = "Something went wrong.", onRetry = null }) {
  return (
    <div
      role="alert"
      style={{
        background: "#FCE8E6",
        border: "1px solid #F2C7C4",
        color: "#9E2A2B",
        borderRadius: "12px",
        padding: "14px 16px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "12px",
        flexWrap: "wrap",
        marginBottom: "16px",
        fontSize: "0.9rem",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
        <AlertCircle size={17} aria-hidden="true" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          style={{
            padding: "6px 12px",
            borderRadius: "8px",
            border: "1px solid #D99B97",
            background: "#FFFFFF",
            color: "#9E2A2B",
            fontWeight: 600,
            fontSize: "0.82rem",
            cursor: "pointer",
          }}
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function UnauthorizedState({
  title = "Superadmin Session Required",
  description = "Your administrative session has expired or is not signed in. Please sign in to continue.",
  loginHref = "/superadmin/login",
}) {
  return (
    <div
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        background: "#FAF7F2",
        padding: "24px",
        fontFamily: "var(--font-sans), system-ui, sans-serif",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "420px",
          background: "#FFFFFF",
          border: "1px solid #E9E2D9",
          borderRadius: "16px",
          padding: "28px",
          textAlign: "center",
          boxShadow: "0 10px 28px rgba(60, 22, 40, 0.06)",
        }}
      >
        <div
          style={{
            width: "48px",
            height: "48px",
            borderRadius: "12px",
            background: "#F8ECEE",
            color: "#B85D6F",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: "14px",
          }}
        >
          <Lock size={22} aria-hidden="true" />
        </div>
        <h1 style={{ margin: "0 0 8px", fontSize: "1.3rem", color: "#3C1628" }}>{title}</h1>
        <p style={{ margin: "0 0 20px", fontSize: "0.9rem", color: "#5C5658", lineHeight: 1.55 }}>
          {description}
        </p>
        <Link
          href={loginHref}
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: "100%",
            padding: "11px 18px",
            borderRadius: "10px",
            background: "#B85D6F",
            color: "#FFFFFF",
            textDecoration: "none",
            fontWeight: 600,
            fontSize: "0.94rem",
            boxSizing: "border-box",
          }}
        >
          Sign In to Superadmin
        </Link>
      </div>
    </div>
  );
}

export function StatCard({ label, value, hint = null, tone = "default" }) {
  const accentColor =
    tone === "rose" ? "#B85D6F" : tone === "sage" ? "#5E7C6B" : "#3C1628";
  return (
    <div
      style={{
        background: "#FFFFFF",
        border: "1px solid #E9E2D9",
        borderRadius: "12px",
        padding: "16px 18px",
      }}
    >
      <div style={{ fontSize: "0.78rem", color: "#5C5658", fontWeight: 600, marginBottom: "6px" }}>
        {label}
      </div>
      <div style={{ fontSize: "1.4rem", fontWeight: 700, color: accentColor }}>{value}</div>
      {hint && <div style={{ fontSize: "0.76rem", color: "#7C6D73", marginTop: "4px" }}>{hint}</div>}
    </div>
  );
}

export function DataTable({ columns = [], rows = [], getRowKey = (r, i) => r.id ?? i }) {
  return (
    <div
      style={{
        background: "#FFFFFF",
        border: "1px solid #E9E2D9",
        borderRadius: "14px",
        overflowX: "auto",
      }}
    >
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.87rem" }}>
        <thead>
          <tr
            style={{
              background: "#FAF7F2",
              borderBottom: "1px solid #E9E2D9",
              textAlign: "left",
              color: "#5C5658",
            }}
          >
            {columns.map((col) => (
              <th key={col.key} style={{ padding: "12px 14px", fontWeight: 600 }}>
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => (
            <tr key={getRowKey(row, idx)} style={{ borderBottom: "1px solid #F4EFE8" }}>
              {columns.map((col) => (
                <td key={col.key} style={{ padding: "12px 14px", color: "#242124" }}>
                  {col.render ? col.render(row) : row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SearchAndFilters({
  search = "",
  onSearchChange,
  searchPlaceholder = "Search...",
  onSubmit,
  children,
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit?.(e);
      }}
      style={{
        background: "#FFFFFF",
        border: "1px solid #E9E2D9",
        borderRadius: "14px",
        padding: "14px 16px",
        marginBottom: "18px",
        display: "flex",
        flexWrap: "wrap",
        gap: "10px",
        alignItems: "center",
      }}
    >
      {onSearchChange && (
        <div style={{ position: "relative", flex: "1 1 240px" }}>
          <Search
            size={15}
            style={{
              position: "absolute",
              left: "11px",
              top: "50%",
              transform: "translateY(-50%)",
              color: "#7C6D73",
            }}
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            style={{
              width: "100%",
              padding: "8px 12px 8px 34px",
              borderRadius: "8px",
              border: "1px solid #D6CCC0",
              boxSizing: "border-box",
              fontSize: "0.9rem",
            }}
          />
        </div>
      )}
      {children}
      {onSubmit && (
        <button
          type="submit"
          style={{
            padding: "8px 14px",
            borderRadius: "8px",
            border: "none",
            background: "#3C1628",
            color: "#FFFFFF",
            fontWeight: 600,
            fontSize: "0.86rem",
            cursor: "pointer",
          }}
        >
          Apply
        </button>
      )}
    </form>
  );
}

export function FormDialog({ open, title, onClose, children, maxWidth = "560px" }) {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 90,
        background: "rgba(36, 33, 36, 0.45)",
        display: "grid",
        placeItems: "center",
        padding: "20px",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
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
          <h2 style={{ margin: 0, fontSize: "1.15rem", color: "#3C1628" }}>{title}</h2>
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
            <X size={15} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title = "Confirm Action",
  message,
  confirmLabel = "Confirm",
  destructive = false,
  onConfirm,
  onCancel,
}) {
  if (!open) return null;
  return (
    <FormDialog open={open} title={title} onClose={onCancel} maxWidth="420px">
      <p style={{ margin: "0 0 18px", fontSize: "0.92rem", color: "#5C5658", lineHeight: 1.55 }}>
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
            background: destructive ? "#9E2A2B" : "#B85D6F",
            color: "#FFFFFF",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          {confirmLabel}
        </button>
      </div>
    </FormDialog>
  );
}
