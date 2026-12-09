"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import SuperadminSidebar from "./superadmin/SuperadminSidebar";
import SuperadminHeader from "./superadmin/SuperadminHeader";
import { LoadingState, UnauthorizedState } from "./superadmin/UiPrimitives";

export default function SuperadminShell({ title, subtitle = "", actions = null, children }) {
  const pathname = usePathname();
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    let active = true;
    async function check() {
      try {
        const res = await fetch("/api/superadmin/session", {
          credentials: "include",
          cache: "no-store",
        });
        if (!active) return;
        setAuthenticated(res.ok);
      } catch {
        if (active) setAuthenticated(false);
      } finally {
        if (active) setChecking(false);
      }
    }
    check();
    return () => {
      active = false;
    };
  }, [pathname]);

  if (checking) {
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#FAF7F2", padding: "24px" }}>
        <div style={{ width: "min(360px, 100%)" }}>
          <LoadingState message="Verifying Superadmin session..." />
        </div>
      </div>
    );
  }

  if (!authenticated) {
    const loginHref = pathname && pathname !== "/superadmin"
      ? `/superadmin/login?next=${encodeURIComponent(pathname)}`
      : "/superadmin/login";
    return <UnauthorizedState loginHref={loginHref} />;
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        background: "#FAF7F2",
        color: "#242124",
        fontFamily: "var(--font-sans), system-ui, -apple-system, sans-serif",
      }}
    >
      <SuperadminSidebar mobileOpen={mobileOpen} onNavigate={() => setMobileOpen(false)} />

      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <SuperadminHeader
          title={title}
          subtitle={subtitle}
          actions={actions}
          mobileOpen={mobileOpen}
          onToggleMobile={() => setMobileOpen((prev) => !prev)}
        />

        <main style={{ flex: 1, padding: "26px 28px", maxWidth: "1360px", width: "100%", boxSizing: "border-box" }}>
          {children}
        </main>
      </div>

      <style jsx global>{`
        @media (max-width: 960px) {
          .superadmin-sidebar {
            position: fixed !important;
            top: 0;
            left: 0;
            bottom: 0;
            z-index: 70;
            transform: translateX(-100%);
            transition: transform 0.2s ease;
          }
          .superadmin-sidebar.superadmin-sidebar-open {
            transform: translateX(0);
          }
          .superadmin-mobile-toggle {
            display: inline-flex !important;
          }
        }
        @media (min-width: 961px) {
          .superadmin-mobile-overlay {
            display: none !important;
          }
        }
      `}</style>
    </div>
  );
}
