"use client";

import { useEffect, useState } from "react";
import SuperadminShell from "@/components/SuperadminShell";

export default function SuperadminAuditPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch("/api/superadmin/operations/audit");
        const data = await res.json().catch(() => ({}));
        if (!active) return;
        if (!res.ok || !data.success) setError(data.message || "Failed to load audit history.");
        else setLogs(data.logs || []);
      } catch {
        if (active) setError("Network error while loading audit history.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, []);

  return (
    <SuperadminShell
      title="Operational Audit History"
      subtitle="Non-sensitive administrative activity across products, memberships, clinic leads, and settings."
    >
      {error && <div style={{ background: "#FCE8E6", color: "#9E2A2B", padding: "12px 16px", borderRadius: "10px", marginBottom: "16px" }}>{error}</div>}
      {loading ? (
        <div style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "36px", textAlign: "center" }}>Loading audit history...</div>
      ) : logs.length === 0 ? (
        <div style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "36px", textAlign: "center", color: "#6E5D63" }}>No administrative audit events recorded yet.</div>
      ) : (
        <div style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.86rem" }}>
            <thead>
              <tr style={{ background: "#FAF6F2", borderBottom: "1px solid #E5D7CE", textAlign: "left", color: "#5C4D52" }}>
                <th style={{ padding: "12px 14px" }}>Action</th>
                <th style={{ padding: "12px 14px" }}>Admin</th>
                <th style={{ padding: "12px 14px" }}>Target</th>
                <th style={{ padding: "12px 14px" }}>Summary</th>
                <th style={{ padding: "12px 14px" }}>Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id} style={{ borderBottom: "1px solid #F1EAE4" }}>
                  <td style={{ padding: "12px 14px", fontWeight: 600, color: "#3C1628" }}>{log.action}</td>
                  <td style={{ padding: "12px 14px" }}>{log.adminIdentity}</td>
                  <td style={{ padding: "12px 14px", fontFamily: "monospace", fontSize: "0.78rem" }}>{log.targetType}: {log.targetId}</td>
                  <td style={{ padding: "12px 14px", fontSize: "0.8rem", color: "#5C4D52" }}>{JSON.stringify(log.summary || {})}</td>
                  <td style={{ padding: "12px 14px", fontSize: "0.8rem", color: "#6E5D63" }}>{new Date(log.timestamp).toLocaleString("en-IN")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </SuperadminShell>
  );
}
