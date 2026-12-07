"use client";

import { useEffect, useState } from "react";
import SuperadminShell from "@/components/SuperadminShell";
import { formatPriceMinorUnits } from "@/lib/commerce/format";

export default function SuperadminCustomersPage() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState("all");
  const [membershipStatus, setMembershipStatus] = useState("all");
  const [purchaseActivity, setPurchaseActivity] = useState("all");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  async function fetchCustomers(targetPage = page) {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams({
        search,
        period,
        membershipStatus,
        purchaseActivity,
        page: String(targetPage),
        limit: "20",
      });
      const res = await fetch(`/api/superadmin/operations/customers?${qs.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setError(data.message || "Failed to load customers.");
      } else {
        setCustomers(data.customers || []);
        setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
      }
    } catch {
      setError("Network error while loading customers.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) fetchCustomers(1);
    });
    return () => {
      cancelled = true;
    };
  }, [period, membershipStatus, purchaseActivity]);

  async function openDetail(id) {
    setDetailLoading(true);
    setDetail(null);
    const res = await fetch(`/api/superadmin/operations/customers/${id}`);
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) setDetail(data);
    setDetailLoading(false);
  }

  return (
    <SuperadminShell
      title="Customer Directory"
      subtitle="Unified consumer accounts, verified purchases, and membership status (health records excluded)."
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          fetchCustomers(1);
        }}
        style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "14px 16px", marginBottom: "18px", display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center" }}
      >
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name or email..."
          style={{ flex: "1 1 220px", padding: "8px 12px", borderRadius: "8px", border: "1px solid #D8C7BE" }}
        />
        <select value={period} onChange={(e) => { setPeriod(e.target.value); setPage(1); }} style={{ padding: "8px 10px", borderRadius: "8px", border: "1px solid #D8C7BE" }}>
          <option value="all">All Registration Dates</option>
          <option value="7d">Last 7 Days</option>
          <option value="30d">Last 30 Days</option>
        </select>
        <select value={membershipStatus} onChange={(e) => { setMembershipStatus(e.target.value); setPage(1); }} style={{ padding: "8px 10px", borderRadius: "8px", border: "1px solid #D8C7BE" }}>
          <option value="all">All Memberships</option>
          <option value="active">Active SORA+</option>
          <option value="free">Free Account</option>
          <option value="expired">Expired</option>
          <option value="revoked">Revoked</option>
        </select>
        <select value={purchaseActivity} onChange={(e) => { setPurchaseActivity(e.target.value); setPage(1); }} style={{ padding: "8px 10px", borderRadius: "8px", border: "1px solid #D8C7BE" }}>
          <option value="all">All Purchase Activity</option>
          <option value="purchased">Has Digital Purchases</option>
          <option value="none">No Purchases</option>
        </select>
        <button type="submit" style={{ padding: "8px 14px", borderRadius: "8px", border: "none", background: "#3C1628", color: "#fff", fontWeight: 600, cursor: "pointer" }}>
          Search
        </button>
      </form>

      {error && <div style={{ background: "#FCE8E6", color: "#9E2A2B", padding: "12px 16px", borderRadius: "10px", marginBottom: "16px" }}>{error}</div>}

      {loading ? (
        <div style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "36px", textAlign: "center" }}>Loading customers...</div>
      ) : customers.length === 0 ? (
        <div style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "36px", textAlign: "center", color: "#6E5D63" }}>
          No customers match the current filters.
        </div>
      ) : (
        <div style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.86rem" }}>
            <thead>
              <tr style={{ background: "#FAF6F2", borderBottom: "1px solid #E5D7CE", textAlign: "left", color: "#5C4D52" }}>
                <th style={{ padding: "12px 14px" }}>Customer</th>
                <th style={{ padding: "12px 14px" }}>Account</th>
                <th style={{ padding: "12px 14px" }}>Purchases</th>
                <th style={{ padding: "12px 14px" }}>Recorded Spend</th>
                <th style={{ padding: "12px 14px" }}>Membership</th>
                <th style={{ padding: "12px 14px" }}>Registered</th>
                <th style={{ padding: "12px 14px" }}>Last Activity</th>
                <th style={{ padding: "12px 14px" }}>Details</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.id} style={{ borderBottom: "1px solid #F1EAE4" }}>
                  <td style={{ padding: "12px 14px" }}>
                    <div style={{ fontWeight: 600, color: "#3C1628" }}>{c.name}</div>
                    <div style={{ fontSize: "0.78rem", color: "#6E5D63" }}>{c.email}</div>
                  </td>
                  <td style={{ padding: "12px 14px" }}>{c.accountStatus}</td>
                  <td style={{ padding: "12px 14px" }}>{c.oneTimePurchaseCount}</td>
                  <td style={{ padding: "12px 14px", fontWeight: 600 }}>{formatPriceMinorUnits(c.recordedPurchasePaise, "INR")}</td>
                  <td style={{ padding: "12px 14px" }}>
                    {c.membershipPlan} ({c.membershipStatus})
                  </td>
                  <td style={{ padding: "12px 14px", color: "#6E5D63", fontSize: "0.8rem" }}>
                    {c.registeredAt ? new Date(c.registeredAt).toLocaleDateString("en-IN") : "-"}
                  </td>
                  <td style={{ padding: "12px 14px", color: "#6E5D63", fontSize: "0.8rem" }}>
                    {c.lastActivityAt ? new Date(c.lastActivityAt).toLocaleDateString("en-IN") : "Not recorded"}
                  </td>
                  <td style={{ padding: "12px 14px" }}>
                    <button type="button" onClick={() => openDetail(c.id)} style={{ padding: "5px 10px", borderRadius: "7px", border: "1px solid #D8C7BE", background: "#FAF6F2", color: "#3C1628", fontWeight: 600, cursor: "pointer" }}>
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {pagination.totalPages > 1 && (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 16px", borderTop: "1px solid #EAE0D8" }}>
              <span style={{ fontSize: "0.84rem", color: "#6E5D63" }}>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} customers)
              </span>
              <div style={{ display: "flex", gap: "8px" }}>
                <button type="button" disabled={pagination.page <= 1} onClick={() => { const p = pagination.page - 1; setPage(p); fetchCustomers(p); }} style={{ padding: "6px 12px", borderRadius: "7px", border: "1px solid #D8C7BE", background: "#fff", cursor: "pointer" }}>Previous</button>
                <button type="button" disabled={pagination.page >= pagination.totalPages} onClick={() => { const p = pagination.page + 1; setPage(p); fetchCustomers(p); }} style={{ padding: "6px 12px", borderRadius: "7px", border: "1px solid #D8C7BE", background: "#fff", cursor: "pointer" }}>Next</button>
              </div>
            </div>
          )}
        </div>
      )}

      {(detailLoading || detail) && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(32,16,24,0.45)", display: "flex", justifyContent: "flex-end", zIndex: 50 }}>
          <div style={{ width: "min(540px, 100%)", background: "#fff", height: "100%", overflowY: "auto", padding: "24px", boxSizing: "border-box" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
              <h2 style={{ margin: 0, color: "#3C1628" }}>Customer Detail</h2>
              <button type="button" onClick={() => setDetail(null)} style={{ padding: "6px 12px", borderRadius: "8px", border: "1px solid #D8C7BE", background: "#fff", cursor: "pointer" }}>Close</button>
            </div>
            {detailLoading ? <p>Loading customer profile...</p> : (
              <div style={{ display: "grid", gap: "16px", fontSize: "0.88rem" }}>
                <div style={{ background: "#FAF6F2", padding: "14px", borderRadius: "10px" }}>
                  <div><strong>Name:</strong> {detail.customer.name}</div>
                  <div><strong>Email:</strong> {detail.customer.email}</div>
                  <div><strong>Registered:</strong> {detail.customer.registeredAt ? new Date(detail.customer.registeredAt).toLocaleString("en-IN") : "-"}</div>
                  <div><strong>Last Sign-In:</strong> {detail.customer.lastSignInAt ? new Date(detail.customer.lastSignInAt).toLocaleString("en-IN") : "Not recorded"}</div>
                </div>
                <div>
                  <h3 style={{ margin: "0 0 8px", fontSize: "0.95rem", color: "#3C1628" }}>Order History ({detail.orders.length})</h3>
                  {detail.orders.length === 0 ? <p style={{ color: "#7C6D73" }}>No verified orders.</p> : detail.orders.map((o) => (
                    <div key={o.id} style={{ padding: "8px 0", borderBottom: "1px solid #EFE7DF" }}>
                      <strong>{o.order_ref}</strong> — {formatPriceMinorUnits(o.total_paise, o.currency)} ({o.status})
                    </div>
                  ))}
                </div>
                <div>
                  <h3 style={{ margin: "0 0 8px", fontSize: "0.95rem", color: "#3C1628" }}>Purchased Digital Products ({detail.purchasedProducts.length})</h3>
                  {detail.purchasedProducts.length === 0 ? <p style={{ color: "#7C6D73" }}>No purchased digital products.</p> : detail.purchasedProducts.map((p) => (
                    <div key={p.entitlementId} style={{ padding: "6px 0" }}>{p.productTitle} — <strong>{p.status}</strong></div>
                  ))}
                </div>
                <div>
                  <h3 style={{ margin: "0 0 8px", fontSize: "0.95rem", color: "#3C1628" }}>Membership History ({detail.memberships.length})</h3>
                  {detail.memberships.length === 0 ? <p style={{ color: "#7C6D73" }}>Default SORA Free tier.</p> : detail.memberships.map((m) => (
                    <div key={m.id} style={{ padding: "6px 0", borderBottom: "1px solid #EFE7DF" }}>
                      {m.membership_plans?.name || "SORA+"} — <strong>{m.status}</strong> ({m.source})
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </SuperadminShell>
  );
}
