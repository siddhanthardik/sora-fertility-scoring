"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Menu, X } from "lucide-react";
import { buildSuperadminBreadcrumbs } from "@/lib/superadmin-nav";

export function Breadcrumbs({ title }) {
  const pathname = usePathname();
  const crumbs = buildSuperadminBreadcrumbs(pathname, title);

  if (crumbs.length <= 1) return null;

  return (
    <nav aria-label="Breadcrumb" style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap", marginBottom: "4px", fontSize: "0.78rem", color: "#7C6D73" }}>
      {crumbs.map((crumb, idx) => (
        <span key={`${crumb.label}-${idx}`} style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
          {idx > 0 && <ChevronRight size={13} aria-hidden="true" />}
          {crumb.href && idx < crumbs.length - 1 ? (
            <Link href={crumb.href} style={{ color: "#B85D6F", textDecoration: "none", fontWeight: 600 }}>
              {crumb.label}
            </Link>
          ) : (
            <span style={{ color: "#5C5658", fontWeight: 600 }}>{crumb.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

export function PageHeader({ title, subtitle = "", actions = null }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "14px", flex: 1 }}>
      <div>
        <Breadcrumbs title={title} />
        <h1 style={{ margin: 0, fontSize: "1.35rem", fontWeight: 700, color: "#3C1628" }}>
          {title}
        </h1>
        {subtitle && (
          <p style={{ margin: "3px 0 0", fontSize: "0.88rem", color: "#5C5658" }}>{subtitle}</p>
        )}
      </div>
      {actions && (
        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          {actions}
        </div>
      )}
    </div>
  );
}

export default function SuperadminHeader({
  title,
  subtitle = "",
  actions = null,
  mobileOpen = false,
  onToggleMobile,
}) {
  return (
    <header
      style={{
        background: "#FFFFFF",
        borderBottom: "1px solid #E9E2D9",
        padding: "16px 28px",
        display: "flex",
        alignItems: "center",
        gap: "12px",
      }}
    >
      <button
        type="button"
        onClick={onToggleMobile}
        aria-label="Toggle navigation"
        aria-expanded={mobileOpen}
        className="superadmin-mobile-toggle"
        style={{
          display: "none",
          background: "#FAF7F2",
          border: "1px solid #D6CCC0",
          borderRadius: "8px",
          padding: "7px",
          cursor: "pointer",
          color: "#3C1628",
        }}
      >
        {mobileOpen ? <X size={18} /> : <Menu size={18} />}
      </button>
      <PageHeader title={title} subtitle={subtitle} actions={actions} />
    </header>
  );
}
