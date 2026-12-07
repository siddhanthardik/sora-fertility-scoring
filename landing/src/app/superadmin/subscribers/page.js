"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import SuperadminShell from "@/components/SuperadminShell";

export default function SuperadminSubscribersPage() {
  const [subscribers, setSubscribers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });

  async function fetchSubscribers(targetPage = page) {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams({
        search,
        status,
        page: String(targetPage),
        limit: "25",
      });
      const res = await fetch(`/api/superadmin/subscribers?${qs.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) setError(data.message || "Failed to load subscribers.");
      else {
        setSubscribers(data.subscribers || []);
        if (data.pagination) setPagination(data.pagination);
      }
    } catch {
      setError("Network error while loading subscribers.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) fetchSubscribers(1);
    });
    return () => {
      cancelled = true;
    };
  }, [status]);

  async function handleUnsubscribe(subscriberId) {
    setNotice("");
    setError("");
    const res = await fetch("/api/superadmin/subscribers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subscriberId, action: "unsubscribe" }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      setError(data.message || "Unable to unsubscribe user.");
      return;
    }
    setNotice("Subscriber marked as unsubscribed.");
    fetchSubscribers(page);
  }

  return (
    <SuperadminShell
      title="Subscriber Management"
      subtitle="Newsletter and blog subscribers. Unsubscribed users are never silently resubscribed."
      actions={
        <a
          href="/api/superadmin/subscribers?format=csv"
          style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "9px 14px", borderRadius: "10px", background: "#3C1628", color: "#fff", textDecoration: "none", fontWeight: 600, fontSize: "0.88rem" }}
        >
          <Download size={15} /> Export Active CSV
        </a>
      }
    >
      <form
        onSubmit={(e) => { e.preventDefault(); setPage(1); fetchSubscribers(1); }}
        style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "14px 16px", marginBottom: "18px", display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center" }}
      >
        <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search subscriber email..." style={{ flex: "1 1 220px", padding: "8px 12px", borderRadius: "8px", border: "1px solid #D8C7BE" }} />
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} style={{ padding: "8px 10px", borderRadius: "8px", border: "1px solid #D8C7BE" }}>
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="unsubscribed">Unsubscribed</option>
        </select>
        <button type="submit" style={{ padding: "8px 14px", borderRadius: "8px", border: "none", background: "#3C1628", color: "#fff", fontWeight: 600, cursor: "pointer" }}>Filter</button>
      </form>

      {error && <div style={{ background: "#FCE8E6", color: "#9E2A2B", padding: "12px 16px", borderRadius: "10px", marginBottom: "16px" }}>{error}</div>}
      {notice && <div style={{ background: "#E7F4EC", color: "#1B6E3D", padding: "12px 16px", borderRadius: "10px", marginBottom: "16px" }}>{notice}</div>}

      {loading ? (
        <div style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "36px", textAlign: "center" }}>Loading subscribers...</div>
      ) : subscribers.length === 0 ? (
        <div style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "36px", textAlign: "center", color: "#6E5D63" }}>No subscribers found.</div>
      ) : (
        <div style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.86rem" }}>
            <thead>
              <tr style={{ background: "#FAF6F2", borderBottom: "1px solid #E5D7CE", textAlign: "left", color: "#5C4D52" }}>
                <th style={{ padding: "12px 14px" }}>Email</th>
                <th style={{ padding: "12px 14px" }}>Source</th>
                <th style={{ padding: "12px 14px" }}>Status</th>
                <th style={{ padding: "12px 14px" }}>Subscribed On</th>
                <th style={{ padding: "12px 14px" }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {subscribers.map((s) => (
                <tr key={s.id} style={{ borderBottom: "1px solid #F1EAE4" }}>
                  <td style={{ padding: "12px 14px", fontWeight: 600, color: "#3C1628" }}>{s.email}</td>
                  <td style={{ padding: "12px 14px" }}>{s.source || "blog"}</td>
                  <td style={{ padding: "12px 14px" }}>{s.status}</td>
                  <td style={{ padding: "12px 14px", color: "#6E5D63", fontSize: "0.8rem" }}>{new Date(s.created_at).toLocaleDateString("en-IN")}</td>
                  <td style={{ padding: "12px 14px" }}>
                    {s.status === "active" ? (
                      <button type="button" onClick={() => handleUnsubscribe(s.id)} style={{ padding: "5px 10px", borderRadius: "7px", border: "1px solid #9E2A2B", background: "#FCE8E6", color: "#9E2A2B", fontWeight: 600, cursor: "pointer" }}>
                        Unsubscribe
                      </button>
                    ) : (
                      <span style={{ color: "#7C6D73", fontSize: "0.8rem" }}>Unsubscribed</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {pagination.totalPages > 1 && (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 16px", borderTop: "1px solid #EAE0D8" }}>
              <span style={{ fontSize: "0.84rem", color: "#6E5D63" }}>Page {pagination.page} of {pagination.totalPages} ({pagination.total} subscribers)</span>
              <div style={{ display: "flex", gap: "8px" }}>
                <button type="button" disabled={pagination.page <= 1} onClick={() => { const p = pagination.page - 1; setPage(p); fetchSubscribers(p); }} style={{ padding: "6px 12px", borderRadius: "7px", border: "1px solid #D8C7BE", background: "#fff", cursor: "pointer" }}>Previous</button>
                <button type="button" disabled={pagination.page >= pagination.totalPages} onClick={() => { const p = pagination.page + 1; setPage(p); fetchSubscribers(p); }} style={{ padding: "6px 12px", borderRadius: "7px", border: "1px solid #D8C7BE", background: "#fff", cursor: "pointer" }}>Next</button>
              </div>
            </div>
          )}
        </div>
      )}
    </SuperadminShell>
  );
}
