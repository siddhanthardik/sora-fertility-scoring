"use client";

import { useEffect, useState } from "react";
import SuperadminShell from "@/components/SuperadminShell";
import { formatPriceMinorUnits } from "@/lib/commerce/format";

export default function SuperadminGrowthPage() {
  const [range, setRange] = useState("all");
  const [growth, setGrowth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const res = await fetch(`/api/superadmin/operations/growth?range=${encodeURIComponent(range)}`);
        const data = await res.json().catch(() => ({}));
        if (!active) return;
        if (!res.ok || !data.success) setError(data.message || "Failed to load Growth Intelligence.");
        else setGrowth(data.growth);
      } catch {
        if (active) setError("Network error while loading Growth Intelligence.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [range]);

  return (
    <SuperadminShell
      title="Growth Intelligence"
      subtitle="Real, separated database metrics across Digital Commerce, Memberships, Clinic Operations, and Consumer Growth."
      actions={
        <select value={range} onChange={(e) => setRange(e.target.value)} style={{ padding: "8px 12px", borderRadius: "9px", border: "1px solid #D8C7BE", background: "#fff" }}>
          <option value="all">All Time</option>
          <option value="this_month">This Month</option>
          <option value="30d">Last 30 Days</option>
          <option value="7d">Last 7 Days</option>
        </select>
      }
    >
      {error && <div style={{ background: "#FCE8E6", color: "#9E2A2B", padding: "12px 16px", borderRadius: "10px", marginBottom: "16px" }}>{error}</div>}

      {loading ? (
        <div style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "36px", textAlign: "center" }}>Loading Growth Intelligence...</div>
      ) : growth && (
        <div style={{ display: "grid", gap: "20px" }}>
          <section style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "20px" }}>
            <h2 style={{ margin: "0 0 12px", fontSize: "1.06rem", color: "#3C1628" }}>Digital Commerce (One-Time INR Products)</h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "12px" }}>
              <div><div style={{ fontSize: "0.78rem", color: "#6E5D63" }}>Published Products</div><strong style={{ fontSize: "1.2rem" }}>{growth.digitalCommerce.publishedProductsCount}</strong></div>
              <div><div style={{ fontSize: "0.78rem", color: "#6E5D63" }}>Paid Orders</div><strong style={{ fontSize: "1.2rem" }}>{growth.digitalCommerce.totalPaidOrders}</strong></div>
              <div><div style={{ fontSize: "0.78rem", color: "#6E5D63" }}>Gross Sales</div><strong style={{ fontSize: "1.2rem" }}>{formatPriceMinorUnits(growth.digitalCommerce.grossSalesPaise, "INR")}</strong></div>
              <div><div style={{ fontSize: "0.78rem", color: "#6E5D63" }}>Refunded</div><strong style={{ fontSize: "1.2rem" }}>{formatPriceMinorUnits(growth.digitalCommerce.refundedAmountPaise, "INR")}</strong></div>
              <div><div style={{ fontSize: "0.78rem", color: "#6E5D63" }}>Net Revenue</div><strong style={{ fontSize: "1.2rem" }}>{formatPriceMinorUnits(growth.digitalCommerce.netSalesPaise, "INR")}</strong></div>
              <div><div style={{ fontSize: "0.78rem", color: "#6E5D63" }}>Average Order Value</div><strong style={{ fontSize: "1.2rem" }}>{formatPriceMinorUnits(growth.digitalCommerce.averageOrderValuePaise, "INR")}</strong></div>
            </div>
          </section>

          <section style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "20px" }}>
            <h2 style={{ margin: "0 0 12px", fontSize: "1.06rem", color: "#3C1628" }}>Consumer Memberships (Separate from Digital Products)</h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "12px" }}>
              <div><div style={{ fontSize: "0.78rem", color: "#6E5D63" }}>Active Memberships</div><strong style={{ fontSize: "1.2rem" }}>{growth.memberships.totalActive}</strong></div>
              <div><div style={{ fontSize: "0.78rem", color: "#6E5D63" }}>Expired Memberships</div><strong style={{ fontSize: "1.2rem" }}>{growth.memberships.totalExpired}</strong></div>
              <div><div style={{ fontSize: "0.78rem", color: "#6E5D63" }}>Revoked / Cancelled</div><strong style={{ fontSize: "1.2rem" }}>{growth.memberships.totalRevoked}</strong></div>
              <div><div style={{ fontSize: "0.78rem", color: "#6E5D63" }}>Recorded Membership Revenue</div><strong style={{ fontSize: "0.95rem" }}>Data unavailable</strong></div>
            </div>
          </section>

          <section style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "20px" }}>
            <h2 style={{ margin: "0 0 12px", fontSize: "1.06rem", color: "#3C1628" }}>Clinic Operations</h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "12px" }}>
              <div><div style={{ fontSize: "0.78rem", color: "#6E5D63" }}>Registered Clinics</div><strong style={{ fontSize: "1.2rem" }}>{growth.clinicOperations.registeredClinics}</strong></div>
              <div><div style={{ fontSize: "0.78rem", color: "#6E5D63" }}>Active Clinics</div><strong style={{ fontSize: "1.2rem" }}>{growth.clinicOperations.activeClinics}</strong></div>
              <div><div style={{ fontSize: "0.78rem", color: "#6E5D63" }}>Leads Received</div><strong style={{ fontSize: "1.2rem" }}>{growth.clinicOperations.leadsReceived}</strong></div>
              <div><div style={{ fontSize: "0.78rem", color: "#6E5D63" }}>Consultation Requests</div><strong style={{ fontSize: "1.2rem" }}>{growth.clinicOperations.consultationRequests}</strong></div>
            </div>
          </section>

          <section style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "20px" }}>
            <h2 style={{ margin: "0 0 12px", fontSize: "1.06rem", color: "#3C1628" }}>Consumer Growth</h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "12px" }}>
              <div><div style={{ fontSize: "0.78rem", color: "#6E5D63" }}>Registered Consumers</div><strong style={{ fontSize: "1.2rem" }}>{growth.consumerGrowth.registeredConsumers}</strong></div>
              <div><div style={{ fontSize: "0.78rem", color: "#6E5D63" }}>New Registrations ({range})</div><strong style={{ fontSize: "1.2rem" }}>{growth.consumerGrowth.newRegistrationsInPeriod}</strong></div>
              <div><div style={{ fontSize: "0.78rem", color: "#6E5D63" }}>Tool Completions ({range})</div><strong style={{ fontSize: "1.2rem" }}>{growth.consumerGrowth.assessmentCompletions}</strong></div>
              <div><div style={{ fontSize: "0.78rem", color: "#6E5D63" }}>Active Subscribers</div><strong style={{ fontSize: "1.2rem" }}>{growth.consumerGrowth.activeSubscribers}</strong></div>
            </div>
          </section>
        </div>
      )}
    </SuperadminShell>
  );
}
