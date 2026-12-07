"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Crown,
  LayoutDashboard,
  Mail,
  Menu,
  Package,
  ShieldCheck,
  ShoppingBag,
  Truck,
  UserCheck,
  Users,
  X,
} from "lucide-react";

const COMMERCE_NAV = [
  { href: "/superadmin", label: "Platform Overview", icon: LayoutDashboard },
  { href: "/superadmin/products", label: "Digital Products", icon: ShoppingBag },
  { href: "/superadmin/orders", label: "Orders & Sales", icon: Package },
  { href: "/superadmin/delivery", label: "Delivery & Downloads", icon: Truck },
  { href: "/superadmin/memberships", label: "Memberships", icon: Crown },
  { href: "/superadmin/customers", label: "Customers", icon: Users },
  { href: "/superadmin/assessment-analytics", label: "Assessment Analytics", icon: Activity },
  { href: "/superadmin/leads", label: "Clinic Leads", icon: UserCheck },
  { href: "/superadmin/subscribers", label: "Subscribers", icon: Mail },
  { href: "/superadmin/growth", label: "Growth Intelligence", icon: BarChart3 },
  { href: "/superadmin/audit", label: "Audit History", icon: ShieldCheck },
];

export default function SuperadminShell({ title, subtitle, actions = null, children }) {
  const pathname = usePathname();
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    let active = true;
    async function check() {
      const res = await fetch("/api/superadmin/session");
      if (!active) return;
      if (res.ok) setAuthenticated(true);
      setChecking(false);
    }
    check();
    return () => {
      active = false;
    };
  }, []);

  async function handleLogin(e) {
    e.preventDefault();
    setAuthError("");
    const res = await fetch("/api/superadmin/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      setAuthError(data.message || "Invalid superadmin credentials.");
      return;
    }
    setPassword("");
    setAuthenticated(true);
  }

  if (checking) {
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#FAF6F2", color: "#3C1628" }}>
        Checking Superadmin session...
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#FAF6F2", padding: "24px" }}>
        <form
          onSubmit={handleLogin}
          style={{
            width: "100%",
            maxWidth: "420px",
            background: "#fff",
            border: "1px solid #E5D7CE",
            borderRadius: "16px",
            padding: "28px",
            boxShadow: "0 12px 32px rgba(60,22,40,0.06)",
          }}
        >
          <h1 style={{ margin: "0 0 8px", color: "#3C1628", fontSize: "1.4rem" }}>
            SORA Superadmin
          </h1>
          <p style={{ margin: "0 0 20px", color: "#6A5C61", fontSize: "0.9rem" }}>
            Sign in to access Digital Commerce Administration.
          </p>
          {authError && (
            <div style={{ background: "#FCE8E6", color: "#9E2A2B", padding: "10px 12px", borderRadius: "8px", marginBottom: "14px", fontSize: "0.86rem" }}>
              {authError}
            </div>
          )}
          <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 600, color: "#3C1628", marginBottom: "6px" }}>
            Superadmin Email
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            style={{ width: "100%", padding: "10px 12px", borderRadius: "8px", border: "1px solid #D8C7BE", marginBottom: "14px", boxSizing: "border-box" }}
          />
          <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 600, color: "#3C1628", marginBottom: "6px" }}>
            Password
          </label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            style={{ width: "100%", padding: "10px 12px", borderRadius: "8px", border: "1px solid #D8C7BE", marginBottom: "18px", boxSizing: "border-box" }}
          />
          <button
            type="submit"
            style={{ width: "100%", padding: "11px 16px", borderRadius: "10px", border: "none", background: "#3C1628", color: "#fff", fontWeight: 600, cursor: "pointer" }}
          >
            Sign In
          </button>
        </form>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", display: "flex", background: "#FAF6F2", color: "#2C1D23", fontFamily: "system-ui, -apple-system, sans-serif" }}>
      <aside
        style={{
          width: "250px",
          background: "#3C1628",
          color: "#FAF6F2",
          padding: "22px 16px",
          display: "flex",
          flexDirection: "column",
          gap: "18px",
          flexShrink: 0,
        }}
        className="superadmin-desktop-sidebar"
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 8px" }}>
          <Link href="/superadmin" style={{ display: "flex", alignItems: "center", gap: "10px", textDecoration: "none", color: "#fff" }}>
            <Image src="/sora-logo.png" alt="SORA" width={96} height={28} style={{ filter: "brightness(0) invert(1)", height: "auto" }} />
          </Link>
          <span style={{ fontSize: "0.7rem", textTransform: "uppercase", letterSpacing: "0.08em", background: "rgba(255,255,255,0.14)", padding: "3px 8px", borderRadius: "999px" }}>
            Admin
          </span>
        </div>

        <nav style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          {COMMERCE_NAV.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/superadmin"
                ? pathname === "/superadmin"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  padding: "10px 12px",
                  borderRadius: "10px",
                  textDecoration: "none",
                  fontSize: "0.9rem",
                  fontWeight: active ? 600 : 500,
                  color: active ? "#3C1628" : "#F3E8E2",
                  background: active ? "#F5E4D7" : "transparent",
                }}
              >
                <Icon size={17} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div style={{ marginTop: "auto", borderTop: "1px solid rgba(255,255,255,0.14)", paddingTop: "14px", fontSize: "0.8rem", color: "#D9C6BF" }}>
          <Link href="/superadmin" style={{ display: "inline-flex", alignItems: "center", gap: "6px", color: "#F5E4D7", textDecoration: "none" }}>
            <ArrowLeft size={14} /> Back to Main Console
          </Link>
        </div>
      </aside>

      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <header
          style={{
            background: "#fff",
            borderBottom: "1px solid #EAE0D8",
            padding: "18px 28px",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "14px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Toggle navigation"
              style={{
                display: "none",
                background: "#FAF6F2",
                border: "1px solid #DFD2C8",
                borderRadius: "8px",
                padding: "7px",
                cursor: "pointer",
              }}
              className="superadmin-mobile-toggle"
            >
              {mobileOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
            <div>
              <h1 style={{ margin: 0, fontSize: "1.35rem", color: "#3C1628" }}>{title}</h1>
              {subtitle && (
                <p style={{ margin: "3px 0 0", fontSize: "0.88rem", color: "#6E5D63" }}>{subtitle}</p>
              )}
            </div>
          </div>
          {actions && <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>{actions}</div>}
        </header>

        {mobileOpen && (
          <nav style={{ background: "#3C1628", padding: "12px 16px", display: "flex", flexDirection: "column", gap: "6px" }}>
            {COMMERCE_NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                style={{ color: "#FAF6F2", textDecoration: "none", padding: "8px 10px", borderRadius: "8px", fontSize: "0.9rem" }}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        )}

        <main style={{ padding: "24px 28px", maxWidth: "1360px", width: "100%", boxSizing: "border-box" }}>
          {children}
        </main>
      </div>

      <style jsx>{`
        @media (max-width: 900px) {
          .superadmin-desktop-sidebar {
            display: none !important;
          }
          .superadmin-mobile-toggle {
            display: inline-flex !important;
          }
        }
      `}</style>
    </div>
  );
}
