"use client";

import { useEffect, useState } from "react";
import SuperadminShell from "@/components/SuperadminShell";

export default function SuperadminDeliveryPage() {
  const [deliveries, setDeliveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadDeliveries() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/superadmin/commerce/delivery");
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setError(data.message || "Failed to load delivery records.");
      } else {
        setDeliveries(data.deliveries || []);
      }
    } catch {
      setError("Network error while loading delivery records.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) loadDeliveries();
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleAction(entitlementId, action) {
    setNotice("");
    setError("");
    const res = await fetch("/api/superadmin/commerce/delivery", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entitlementId, action }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      setError(data.message || "Unable to update entitlement.");
      return;
    }
    setNotice(data.message || "Entitlement updated.");
    loadDeliveries();
  }

  return (
    <SuperadminShell
      title="Delivery & Downloads"
      subtitle="Inspect digital product fulfilment, customer entitlements, and download activity."
    >
      {error && (
        <div style={{ background: "#FCE8E6", color: "#9E2A2B", padding: "12px 16px", borderRadius: "10px", marginBottom: "16px" }}>{error}</div>
      )}
      {notice && (
        <div style={{ background: "#E7F4EC", color: "#1B6E3D", padding: "12px 16px", borderRadius: "10px", marginBottom: "16px" }}>{notice}</div>
      )}

      {loading ? (
        <div style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "36px", textAlign: "center", color: "#6E5D63" }}>
          Loading delivery and entitlement records...
        </div>
      ) : deliveries.length === 0 ? (
        <div style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "40px", textAlign: "center", color: "#6E5D63" }}>
          No digital product deliveries recorded yet.
        </div>
      ) : (
        <div style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.86rem" }}>
            <thead>
              <tr style={{ background: "#FAF6F2", borderBottom: "1px solid #E5D7CE", textAlign: "left", color: "#5C4D52" }}>
                <th style={{ padding: "12px 14px" }}>Order</th>
                <th style={{ padding: "12px 14px" }}>Customer</th>
                <th style={{ padding: "12px 14px" }}>Product</th>
                <th style={{ padding: "12px 14px" }}>Payment</th>
                <th style={{ padding: "12px 14px" }}>Entitlement</th>
                <th style={{ padding: "12px 14px" }}>Delivery</th>
                <th style={{ padding: "12px 14px" }}>Last Activity</th>
                <th style={{ padding: "12px 14px" }}>Control</th>
              </tr>
            </thead>
            <tbody>
              {deliveries.map((d) => (
                <tr key={d.entitlementId} style={{ borderBottom: "1px solid #F1EAE4" }}>
                  <td style={{ padding: "12px 14px", fontWeight: 600 }}>{d.orderRef}</td>
                  <td style={{ padding: "12px 14px" }}>{d.customerEmail}</td>
                  <td style={{ padding: "12px 14px" }}>{d.productTitle}</td>
                  <td style={{ padding: "12px 14px" }}>{d.paymentStatus}</td>
                  <td style={{ padding: "12px 14px", fontWeight: 600 }}>{d.entitlementStatus}</td>
                  <td style={{ padding: "12px 14px" }}>{d.deliveryStatus}</td>
                  <td style={{ padding: "12px 14px", color: "#6E5D63", fontSize: "0.8rem" }}>
                    {d.lastActivityAt ? new Date(d.lastActivityAt).toLocaleString("en-IN") : "-"}
                  </td>
                  <td style={{ padding: "12px 14px" }}>
                    {d.entitlementStatus === "active" ? (
                      <button
                        type="button"
                        onClick={() => handleAction(d.entitlementId, "revoke")}
                        style={{ padding: "5px 10px", borderRadius: "7px", border: "1px solid #9E2A2B", background: "#FCE8E6", color: "#9E2A2B", fontWeight: 600, cursor: "pointer" }}
                      >
                        Revoke Access
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleAction(d.entitlementId, "restore")}
                        style={{ padding: "5px 10px", borderRadius: "7px", border: "1px solid #1B6E3D", background: "#E7F4EC", color: "#1B6E3D", fontWeight: 600, cursor: "pointer" }}
                      >
                        Restore Access
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </SuperadminShell>
  );
}
