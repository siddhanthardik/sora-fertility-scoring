"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BarChart3,
  Building2,
  Crown,
  FileText,
  LayoutDashboard,
  LogOut,
  Mail,
  Package,
  PackageOpen,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Stethoscope,
  Truck,
  UserCheck,
  Users,
} from "lucide-react";
import {
  SUPERADMIN_NAV_GROUPS,
  isSuperadminNavActive,
} from "@/lib/superadmin-nav";

const ICONS = {
  Activity,
  BarChart3,
  Building2,
  Crown,
  FileText,
  LayoutDashboard,
  Mail,
  Package,
  PackageOpen,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Stethoscope,
  Truck,
  UserCheck,
  Users,
};

export default function SuperadminSidebar({ mobileOpen = false, onNavigate = null }) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleSignOut() {
    await fetch("/api/superadmin/session", { method: "DELETE" }).catch(() => {});
    router.replace("/superadmin/login");
    router.refresh();
  }

  return (
    <>
      {mobileOpen && (
        <div
          onClick={() => onNavigate?.()}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(36, 33, 36, 0.45)",
            zIndex: 60,
          }}
          className="superadmin-mobile-overlay"
        />
      )}
      <aside
        aria-label="Superadmin Navigation"
        className={`superadmin-sidebar ${mobileOpen ? "superadmin-sidebar-open" : ""}`}
        style={{
          width: "264px",
          background: "#3C1628",
          color: "#FAF7F2",
          padding: "20px 14px",
          display: "flex",
          flexDirection: "column",
          gap: "16px",
          flexShrink: 0,
          minHeight: "100vh",
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "4px 8px 12px",
            borderBottom: "1px solid rgba(255,255,255,0.12)",
          }}
        >
          <Link
            href="/superadmin"
            onClick={() => onNavigate?.()}
            style={{ display: "flex", alignItems: "center", gap: "10px", textDecoration: "none" }}
          >
            <Image
              src="/sora-logo.png"
              alt="SORA"
              width={96}
              height={28}
              style={{ filter: "brightness(0) invert(1)", height: "auto" }}
            />
          </Link>
          <span
            style={{
              fontSize: "0.68rem",
              textTransform: "uppercase",
              letterSpacing: "0.08em",
              background: "rgba(184, 93, 111, 0.35)",
              border: "1px solid rgba(255,255,255,0.18)",
              color: "#FAF7F2",
              padding: "3px 8px",
              borderRadius: "999px",
              fontWeight: 600,
            }}
          >
            Admin
          </span>
        </div>

        <nav style={{ display: "flex", flexDirection: "column", gap: "16px", flex: 1, overflowY: "auto" }}>
          {SUPERADMIN_NAV_GROUPS.map((group) => (
            <div key={group.id}>
              <div
                style={{
                  fontSize: "0.68rem",
                  fontWeight: 700,
                  letterSpacing: "0.09em",
                  color: "#C9AEB8",
                  padding: "0 10px 6px",
                }}
              >
                {group.label}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                {group.items.map((item) => {
                  const Icon = ICONS[item.icon] || LayoutDashboard;
                  const active = isSuperadminNavActive(item.href, pathname);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => onNavigate?.()}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                        padding: "9px 11px",
                        borderRadius: "9px",
                        textDecoration: "none",
                        fontSize: "0.87rem",
                        fontWeight: active ? 600 : 500,
                        color: active ? "#3C1628" : "#F3E8E2",
                        background: active ? "#F8ECEE" : "transparent",
                        transition: "background-color 0.15s ease",
                      }}
                    >
                      <Icon size={16} aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div
          style={{
            borderTop: "1px solid rgba(255,255,255,0.12)",
            paddingTop: "12px",
          }}
        >
          <button
            type="button"
            onClick={handleSignOut}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              width: "100%",
              padding: "9px 11px",
              borderRadius: "9px",
              border: "none",
              background: "rgba(255,255,255,0.06)",
              color: "#F8D7DA",
              fontSize: "0.86rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <LogOut size={16} aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
}
