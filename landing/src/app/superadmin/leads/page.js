"use client";

import { useEffect, useState } from "react";
import SuperadminShell from "@/components/SuperadminShell";

export default function SuperadminLeadsPage() {
  const [leads, setLeads] = useState([]);
  const [clinics, setClinics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [clinicId, setClinicId] = useState("all");
  const [consultation, setConsultation] = useState("all");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });

  const [selectedLead, setSelectedLead] = useState(null);
  const [editClinicId, setEditClinicId] = useState("");
  const [editStatus, setEditStatus] = useState("new");
  const [adminNote, setAdminNote] = useState("");
  const [saving, setSaving] = useState(false);

  async function fetchLeads(targetPage = page) {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams({
        search,
        status,
        clinicId,
        consultation,
        page: String(targetPage),
        limit: "20",
      });
      const res = await fetch(`/api/superadmin/leads?${qs.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setError(data.message || "Failed to load leads.");
      } else {
        setLeads(data.data || []);
        setClinics(data.clinics || []);
        if (data.pagination) setPagination(data.pagination);
      }
    } catch {
      setError("Network error while loading leads.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) fetchLeads(1);
    });
    return () => {
      cancelled = true;
    };
  }, [status, clinicId, consultation]);

  function openLead(lead) {
    setSelectedLead(lead);
    setEditClinicId(lead.clinic_id || "");
    setEditStatus(lead.status || "new");
    setAdminNote("");
  }

  async function handleSaveLead(e) {
    e.preventDefault();
    if (!selectedLead) return;
    setSaving(true);
    setNotice("");
    setError("");
    const res = await fetch("/api/superadmin/leads", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        leadId: selectedLead.id,
        clinicId: editClinicId,
        status: editStatus,
        adminNote,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok || !data.success) {
      setError(data.message || "Unable to update lead.");
      return;
    }
    setNotice("Lead updated and audit event recorded.");
    setSelectedLead(data.lead);
    setAdminNote("");
    fetchLeads(page);
  }

  return (
    <SuperadminShell
      title="Clinic Lead Operations"
      subtitle="Manage explicit consultation inquiries, clinic assignments/transfers, and status history."
    >
      <form
        onSubmit={(e) => { e.preventDefault(); setPage(1); fetchLeads(1); }}
        style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "14px 16px", marginBottom: "18px", display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center" }}
      >
        <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, email, or phone..." style={{ flex: "1 1 220px", padding: "8px 12px", borderRadius: "8px", border: "1px solid #D8C7BE" }} />
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} style={{ padding: "8px 10px", borderRadius: "8px", border: "1px solid #D8C7BE" }}>
          <option value="all">All Statuses</option>
          <option value="new">New</option>
          <option value="contacted">Contacted</option>
          <option value="consultation_booked">Consultation Booked</option>
          <option value="archived">Archived</option>
        </select>
        <select value={clinicId} onChange={(e) => { setClinicId(e.target.value); setPage(1); }} style={{ padding: "8px 10px", borderRadius: "8px", border: "1px solid #D8C7BE" }}>
          <option value="all">All Clinics</option>
          {clinics.map((c) => <option key={c.clinic_id} value={c.clinic_id}>{c.name}</option>)}
        </select>
        <select value={consultation} onChange={(e) => { setConsultation(e.target.value); setPage(1); }} style={{ padding: "8px 10px", borderRadius: "8px", border: "1px solid #D8C7BE" }}>
          <option value="all">All Inquiry Types</option>
          <option value="yes">Consultation Requested</option>
          <option value="no">General Inquiry</option>
        </select>
        <button type="submit" style={{ padding: "8px 14px", borderRadius: "8px", border: "none", background: "#3C1628", color: "#fff", fontWeight: 600, cursor: "pointer" }}>Filter</button>
      </form>

      {error && <div style={{ background: "#FCE8E6", color: "#9E2A2B", padding: "12px 16px", borderRadius: "10px", marginBottom: "16px" }}>{error}</div>}
      {notice && <div style={{ background: "#E7F4EC", color: "#1B6E3D", padding: "12px 16px", borderRadius: "10px", marginBottom: "16px" }}>{notice}</div>}

      {loading ? (
        <div style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "36px", textAlign: "center" }}>Loading leads...</div>
      ) : leads.length === 0 ? (
        <div style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "36px", textAlign: "center", color: "#6E5D63" }}>No leads match the current filters.</div>
      ) : (
        <div style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.86rem" }}>
            <thead>
              <tr style={{ background: "#FAF6F2", borderBottom: "1px solid #E5D7CE", textAlign: "left", color: "#5C4D52" }}>
                <th style={{ padding: "12px 14px" }}>Lead</th>
                <th style={{ padding: "12px 14px" }}>Clinic</th>
                <th style={{ padding: "12px 14px" }}>Consultation</th>
                <th style={{ padding: "12px 14px" }}>Status</th>
                <th style={{ padding: "12px 14px" }}>Created</th>
                <th style={{ padding: "12px 14px" }}>Manage</th>
              </tr>
            </thead>
            <tbody>
              {leads.map((l) => (
                <tr key={l.id} style={{ borderBottom: "1px solid #F1EAE4" }}>
                  <td style={{ padding: "12px 14px" }}>
                    <div style={{ fontWeight: 600, color: "#3C1628" }}>{l.name}</div>
                    <div style={{ fontSize: "0.78rem", color: "#6E5D63" }}>{l.email}{l.phone ? ` • ${l.phone}` : ""}</div>
                  </td>
                  <td style={{ padding: "12px 14px" }}>{l.clinic_id || "Unassigned"}</td>
                  <td style={{ padding: "12px 14px" }}>{l.consultation_request ? "Requested" : "No"}</td>
                  <td style={{ padding: "12px 14px", fontWeight: 600 }}>{l.status}</td>
                  <td style={{ padding: "12px 14px", fontSize: "0.8rem", color: "#6E5D63" }}>{new Date(l.created_at).toLocaleDateString("en-IN")}</td>
                  <td style={{ padding: "12px 14px" }}>
                    <button type="button" onClick={() => openLead(l)} style={{ padding: "5px 10px", borderRadius: "7px", border: "1px solid #D8C7BE", background: "#FAF6F2", color: "#3C1628", fontWeight: 600, cursor: "pointer" }}>
                      Assign / Update
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {pagination.totalPages > 1 && (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 16px", borderTop: "1px solid #EAE0D8" }}>
              <span style={{ fontSize: "0.84rem", color: "#6E5D63" }}>Page {pagination.page} of {pagination.totalPages} ({pagination.total} leads)</span>
              <div style={{ display: "flex", gap: "8px" }}>
                <button type="button" disabled={pagination.page <= 1} onClick={() => { const p = pagination.page - 1; setPage(p); fetchLeads(p); }} style={{ padding: "6px 12px", borderRadius: "7px", border: "1px solid #D8C7BE", background: "#fff", cursor: "pointer" }}>Previous</button>
                <button type="button" disabled={pagination.page >= pagination.totalPages} onClick={() => { const p = pagination.page + 1; setPage(p); fetchLeads(p); }} style={{ padding: "6px 12px", borderRadius: "7px", border: "1px solid #D8C7BE", background: "#fff", cursor: "pointer" }}>Next</button>
              </div>
            </div>
          )}
        </div>
      )}

      {selectedLead && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(32,16,24,0.45)", display: "flex", justifyContent: "flex-end", zIndex: 50 }}>
          <div style={{ width: "min(500px, 100%)", background: "#fff", height: "100%", overflowY: "auto", padding: "24px", boxSizing: "border-box" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
              <h2 style={{ margin: 0, color: "#3C1628" }}>Manage Lead</h2>
              <button type="button" onClick={() => setSelectedLead(null)} style={{ padding: "6px 12px", borderRadius: "8px", border: "1px solid #D8C7BE", background: "#fff", cursor: "pointer" }}>Close</button>
            </div>
            <form onSubmit={handleSaveLead} style={{ display: "grid", gap: "14px", fontSize: "0.88rem" }}>
              <div style={{ background: "#FAF6F2", padding: "12px", borderRadius: "10px" }}>
                <div><strong>Name:</strong> {selectedLead.name}</div>
                <div><strong>Email:</strong> {selectedLead.email}</div>
                <div><strong>Consultation Request:</strong> {selectedLead.consultation_request ? "Yes" : "No"}</div>
              </div>
              <div>
                <label style={{ display: "block", fontWeight: 600, marginBottom: "6px" }}>Assigned Clinic</label>
                <select value={editClinicId} onChange={(e) => setEditClinicId(e.target.value)} style={{ width: "100%", padding: "9px", borderRadius: "8px", border: "1px solid #D8C7BE" }}>
                  <option value="">Unassigned</option>
                  {clinics.map((c) => <option key={c.clinic_id} value={c.clinic_id}>{c.name} ({c.clinic_id})</option>)}
                </select>
              </div>
              <div>
                <label style={{ display: "block", fontWeight: 600, marginBottom: "6px" }}>Lead Status</label>
                <select value={editStatus} onChange={(e) => setEditStatus(e.target.value)} style={{ width: "100%", padding: "9px", borderRadius: "8px", border: "1px solid #D8C7BE" }}>
                  <option value="new">New</option>
                  <option value="contacted">Contacted</option>
                  <option value="consultation_booked">Consultation Booked</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
              <div>
                <label style={{ display: "block", fontWeight: 600, marginBottom: "6px" }}>Add Internal Admin Note</label>
                <textarea rows={3} value={adminNote} onChange={(e) => setAdminNote(e.target.value)} placeholder="Internal operational note..." style={{ width: "100%", padding: "9px", borderRadius: "8px", border: "1px solid #D8C7BE", boxSizing: "border-box" }} />
              </div>
              <button type="submit" disabled={saving} style={{ padding: "10px 16px", borderRadius: "10px", border: "none", background: "#3C1628", color: "#fff", fontWeight: 600, cursor: "pointer" }}>
                {saving ? "Saving..." : "Save Assignment & Status"}
              </button>
            </form>

            {Array.isArray(selectedLead.payload?.admin_notes) && selectedLead.payload.admin_notes.length > 0 && (
              <div style={{ marginTop: "20px" }}>
                <h3 style={{ margin: "0 0 8px", fontSize: "0.94rem", color: "#3C1628" }}>Internal Notes</h3>
                {selectedLead.payload.admin_notes.map((n, idx) => (
                  <div key={idx} style={{ padding: "8px", background: "#FAF6F2", borderRadius: "8px", marginBottom: "6px", fontSize: "0.82rem" }}>
                    <div>{n.note}</div>
                    <div style={{ color: "#7C6D73", fontSize: "0.74rem" }}>{new Date(n.at).toLocaleString("en-IN")}</div>
                  </div>
                ))}
              </div>
            )}

            {Array.isArray(selectedLead.payload?.audit_history) && selectedLead.payload.audit_history.length > 0 && (
              <div style={{ marginTop: "16px" }}>
                <h3 style={{ margin: "0 0 8px", fontSize: "0.94rem", color: "#3C1628" }}>Assignment &amp; Status History</h3>
                {selectedLead.payload.audit_history.map((h, idx) => (
                  <div key={idx} style={{ padding: "6px 0", borderBottom: "1px solid #EFE7DF", fontSize: "0.8rem" }}>
                    <strong>{(h.actions || []).join(", ")}</strong> — {h.fromClinicId || "none"} → {h.toClinicId || "none"} ({h.toStatus}) • {new Date(h.at).toLocaleString("en-IN")}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </SuperadminShell>
  );
}
