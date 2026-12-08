"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, RefreshCw } from "lucide-react";
import {
  ErrorState,
  LoadingState,
  StatCard,
  SuperadminShell,
} from "@/components/superadmin";
import { formatPriceMinorUnits } from "@/lib/commerce/format";
import { SUPERADMIN_NAV_GROUPS } from "@/lib/superadmin-nav";

export default function SuperadminOverviewPage() {
  const [growth, setGrowth] = useState(null);
  const [clinicSummary, setClinicSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [growthRes, clinicsRes] = await Promise.all([
        fetch("/api/superadmin/operations/growth?range=all"),
        fetch("/api/superadmin/clinics"),
      ]);
      const growthJson = await growthRes.json().catch(() => ({}));
      const clinicsJson = await clinicsRes.json().catch(() => ({}));
      if (!growthRes.ok || !growthJson.success) {
        setError(growthJson.message || "Unable to load platform metrics.");
      } else {
        setGrowth(growthJson.growth);
      }
      if (clinicsRes.ok && clinicsJson.success) {
        setClinicSummary(clinicsJson.summary || null);
      }
    } catch {
      setError("Network error while loading platform overview.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) loadOverview();
    });
    return () => {
      active = false;
    };
  }, [loadOverview]);

  return (
    <SuperadminShell
      title="Platform Overview"
      subtitle="Unified operational snapshot across SORA Clinics, Digital Commerce, Consumer Accounts, and Content."
      actions={
        <button
          type="button"
          onClick={loadOverview}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            padding: "8px 14px",
            borderRadius: "9px",
            border: "1px solid #D6CCC0",
            background: "#FFFFFF",
            color: "#3C1628",
            fontWeight: 600,
            fontSize: "0.86rem",
            cursor: "pointer",
          }}
        >
          <RefreshCw size={15} /> Refresh
        </button>
      }
    >
      {error && <ErrorState message={error} onRetry={loadOverview} />}

      {loading ? (
        <LoadingState message="Loading unified platform metrics..." />
      ) : (
        <div style={{ display: "grid", gap: "24px" }}>
          <section
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: "12px",
            }}
          >
            <StatCard
              label="Registered Clinics"
              value={clinicSummary?.totalClinics ?? growth?.clinics?.totalClinics ?? 0}
              hint={`${clinicSummary?.activeClinics ?? 0} active`}
            />
            <StatCard
              label="Clinic Leads"
              value={growth?.clinics?.totalLeads ?? 0}
              hint="B2B inquiry pipeline"
              tone="rose"
            />
            <StatCard
              label="Digital Store Net Sales"
              value={formatPriceMinorUnits(growth?.digitalCommerce?.netSalesPaise || 0, "INR")}
              hint={`${growth?.digitalCommerce?.totalPaidOrders ?? 0} paid orders`}
              tone="sage"
            />
            <StatCard
              label="Active SORA+ Members"
              value={growth?.memberships?.activeMemberships ?? 0}
              hint="Consumer subscriptions"
            />
            <StatCard
              label="Published Digital Products"
              value={growth?.digitalCommerce?.publishedProductsCount ?? 0}
              hint="Live on /products"
            />
            <StatCard
              label="Newsletter Subscribers"
              value={growth?.consumerGrowth?.activeSubscribers ?? 0}
              hint="Opted-in email readers"
            />
          </section>

          <section style={{ display: "grid", gap: "14px" }}>
            <h2 style={{ margin: 0, fontSize: "1.08rem", color: "#3C1628" }}>
              Administrative Modules
            </h2>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                gap: "14px",
              }}
            >
              {SUPERADMIN_NAV_GROUPS.filter((g) => g.id !== "overview").map((group) => (
                <div
                  key={group.id}
                  style={{
                    background: "#FFFFFF",
                    border: "1px solid #E9E2D9",
                    borderRadius: "14px",
                    padding: "16px 18px",
                    display: "grid",
                    gap: "10px",
                    alignContent: "start",
                  }}
                >
                  <div
                    style={{
                      fontSize: "0.72rem",
                      fontWeight: 700,
                      letterSpacing: "0.08em",
                      color: "#B85D6F",
                    }}
                  >
                    {group.label}
                  </div>
                  <div style={{ display: "grid", gap: "6px" }}>
                    {group.items.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          padding: "8px 10px",
                          borderRadius: "8px",
                          background: "#FAF7F2",
                          color: "#3C1628",
                          textDecoration: "none",
                          fontSize: "0.88rem",
                          fontWeight: 600,
                        }}
                      >
                        <span>{item.label}</span>
                        <ArrowRight size={14} style={{ color: "#B85D6F" }} />
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </SuperadminShell>
  );
}
