"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  CalendarCheck,
  Stethoscope,
  CreditCard,
  Settings,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import styles from "./clinicLayout.module.css";

export default function ClinicShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [openPath, setOpenPath] = useState(null);
  const isMobileMenuOpen = openPath === pathname;

  const handleLogout = async () => {
    await fetch("/api/clinics/login", { method: "DELETE" });
    router.push("/clinic/login");
  };

  const navLinks = [
    { name: "Dashboard", href: "/clinic", icon: LayoutDashboard },
    { name: "Leads", href: "/clinic/leads", icon: Users },
    { name: "Appointments", href: "/clinic/appointments", icon: CalendarCheck },
    { name: "Clinicians & Availability", href: "/clinic/clinicians", icon: Stethoscope },
    { name: "Billing", href: "/clinic/billing", icon: CreditCard },
    { name: "Settings", href: "/clinic/settings", icon: Settings },
  ];

  const isAuthPage =
    pathname === "/clinic/login" ||
    pathname === "/clinic/register" ||
    pathname === "/clinic/forgot-password" ||
    pathname === "/clinic/reset-password";

  if (isAuthPage) {
    return <>{children}</>;
  }

  return (
    <div className={styles.layoutContainer}>
      <div
        className={`${styles.overlay} ${isMobileMenuOpen ? styles.overlayOpen : ""}`}
        onClick={() => setOpenPath(null)}
      />

      <aside className={`${styles.sidebar} ${isMobileMenuOpen ? styles.sidebarOpen : ""}`}>
        <div
          className={styles.brand}
          style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}
        >
          <Image
            src="/sora-logo.png"
            alt="SORA Logo"
            width={132}
            height={42}
            style={{ width: "auto", height: "34px", objectFit: "contain" }}
            priority
          />
          <span
            style={{
              fontSize: "0.75rem",
              fontWeight: 600,
              color: "#5c5658",
              background: "#faf7f2",
              border: "1px solid #e6ddd3",
              padding: "2px 8px",
              borderRadius: "6px",
            }}
          >
            Clinic Portal
          </span>
        </div>
        <nav className={styles.nav}>
          {navLinks.map((link) => {
            const Icon = link.icon;
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.name}
                href={link.href}
                className={`${styles.navLink} ${isActive ? styles.navLinkActive : ""}`}
              >
                <Icon className={styles.navIcon} size={20} />
                {link.name}
              </Link>
            );
          })}
        </nav>
        <div className={styles.footer}>
          <button onClick={handleLogout} className={styles.logoutBtn}>
            <LogOut className={styles.logoutIcon} size={20} />
            Sign Out
          </button>
        </div>
      </aside>

      <main className={styles.mainContent}>
        <div className={styles.mobileHeader}>
          <div className={styles.mobileBrand} style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Image
              src="/sora-logo.png"
              alt="SORA Logo"
              width={116}
              height={36}
              style={{ width: "auto", height: "30px", objectFit: "contain" }}
              priority
            />
            <span style={{ fontSize: "0.72rem", fontWeight: 600, color: "#5c5658" }}>Clinic Portal</span>
          </div>
          <button
            className={styles.menuBtn}
            onClick={() => setOpenPath((prev) => (prev === pathname ? null : pathname))}
            aria-label="Toggle menu"
          >
            {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>

        <div className={styles.pageContent}>{children}</div>
      </main>
    </div>
  );
}
