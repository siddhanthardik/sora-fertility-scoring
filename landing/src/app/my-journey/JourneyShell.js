"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarDays,
  Clock,
  Crown,
  FolderLock,
  LayoutDashboard,
  LogOut,
  Menu,
  NotebookPen,
  Pill,
  Settings,
  ShoppingBag,
  Stethoscope,
  X,
} from "lucide-react";
import styles from "./journey.module.css";

const NAV_GROUPS = [
  {
    label: "TRACKING & HEALTH",
    items: [
      { href: "/my-journey", label: "Overview", icon: LayoutDashboard },
      { href: "/my-journey/cycle", label: "Cycle Records", icon: CalendarDays },
      { href: "/my-journey/journal", label: "Daily Journal", icon: NotebookPen },
      { href: "/my-journey/medications", label: "Medications", icon: Pill },
      { href: "/my-journey/reports", label: "Document Vault", icon: FolderLock },
      { href: "/my-journey/appointments", label: "Appointments", icon: Stethoscope },
      { href: "/my-journey/timeline", label: "Timeline", icon: Clock },
    ],
  },
  {
    label: "ACCOUNT & RESOURCES",
    items: [
      { href: "/my-journey/library", label: "My Library", icon: ShoppingBag },
      { href: "/my-journey/membership", label: "Membership", icon: Crown },
      { href: "/my-journey/settings", label: "Settings", icon: Settings },
    ],
  },
];

export default function JourneyShell({ userEmail, children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await fetch("/api/my-account/logout", { method: "POST" });
    router.push("/my-account/login");
    router.refresh();
  };

  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar} aria-label="Consumer Panel sidebar">
        <div className={styles.brandRow}>
          <Link href="/" aria-label="SORA Home">
            <Image
              src="/sora-logo.png"
              alt="SORA Fertility"
              width={95}
              height={34}
              className={styles.logoImage}
              priority
            />
          </Link>
          <span className={styles.privateBadge}>Private</span>
        </div>

        <nav className={styles.navList} aria-label="My Journey navigation">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} style={{ marginBottom: "12px" }}>
              <div
                style={{
                  fontSize: "0.68rem",
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                  color: "#7C6D73",
                  padding: "4px 12px 6px",
                }}
              >
                {group.label}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`${styles.navItem} ${active ? styles.navItemActive : ""}`}
                    >
                      <Icon size={17} aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className={styles.sidebarFooter}>
          <Link
            href="/products"
            style={{
              fontSize: "0.82rem",
              fontWeight: 600,
              color: "#B85D6F",
              textDecoration: "none",
              padding: "4px 6px",
            }}
          >
            Explore SORA Shop →
          </Link>
          <div style={{ fontSize: "0.78rem", color: "#5c5658", padding: "0 6px", wordBreak: "break-all" }}>
            {userEmail}
          </div>
          <button type="button" onClick={handleLogout} className={styles.logoutBtn}>
            <LogOut size={16} aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <header className={styles.mobileHeader}>
          <Link href="/my-journey" aria-label="My Journey Overview">
            <Image
              src="/sora-logo.png"
              alt="SORA Fertility"
              width={89}
              height={32}
              className={styles.logoImage}
              priority
            />
          </Link>
          <button
            type="button"
            className={styles.mobileMenuBtn}
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
          >
            {mobileOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </header>

        {mobileOpen && (
          <nav className={styles.mobileDrawer} aria-label="Mobile My Journey navigation">
            {NAV_GROUPS.flatMap((g) => g.items).map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`${styles.navItem} ${active ? styles.navItemActive : ""}`}
                >
                  <Icon size={17} aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
            <button type="button" onClick={handleLogout} className={styles.logoutBtn} style={{ marginTop: "8px" }}>
              <LogOut size={16} aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </nav>
        )}

        <main className={styles.main}>{children}</main>
      </div>
    </div>
  );
}
