"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Copy, Plus, RefreshCw, Settings } from "lucide-react";
import {
  EmptyState,
  ErrorState,
  FormDialog,
  LoadingState,
  SearchAndFilters,
  StatCard,
  SuperadminShell,
} from "@/components/superadmin";

const EMPTY_CLINIC_FORM = {
  name: "",
  ownerName: "",
  ownerEmail: "",
  notificationEmail: "",
  allowedDomains: "",
  plan: "starter",
  status: "trial",
};

export default function SuperadminClinicsPage() {
  const [clinics, setClinics] = useState([]);
  const [summary, setSummary] = useState(null);
  const [widgetHostUrl, setWidgetHostUrl] = useState("https://www.sorafertility.com");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 12;

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_CLINIC_FORM);
  const [creating, setCreating] = useState(false);

  const [editingClinic, setEditingClinic] = useState(null);
  const [reportSettings, setReportSettings] = useState({
    allowPremium: false,
    forceReportType: "basic",
    whiteLabel: false,
    customLogoUrl: "",
    clinicName: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [clinicsRes, settingsRes] = await Promise.all([
        fetch("/api/superadmin/clinics"),
        fetch("/api/superadmin/settings"),
      ]);
      const clinicsJson = await clinicsRes.json().catch(() => ({}));
      const settingsJson = await settingsRes.json().catch(() => ({}));
      if (!clinicsRes.ok || !clinicsJson.success) {
        setError(clinicsJson.message || "Unable to load registered clinics.");
      } else {
        setClinics(clinicsJson.clinics || []);
        setSummary(clinicsJson.summary || null);
      }
      if (settingsRes.ok && settingsJson.settings?.widgetHostUrl) {
        setWidgetHostUrl(settingsJson.settings.widgetHostUrl);
      }
    } catch {
      setError("Network error while loading clinics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) loadData();
    });
    return () => {
      active = false;
    };
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return clinics;
    return clinics.filter(
      (c) =>
        (c.name && c.name.toLowerCase().includes(q)) ||
        (c.ownerName && c.ownerName.toLowerCase().includes(q)) ||
        (c.ownerEmail && c.ownerEmail.toLowerCase().includes(q)) ||
        (c.clinicId && c.clinicId.toLowerCase().includes(q))
    );
  }, [clinics, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage));
  const paginated = useMemo(() => {
    const safePage = Math.min(currentPage, totalPages);
    const start = (safePage - 1) * itemsPerPage;
    return filtered.slice(start, start + itemsPerPage);
  }, [filtered, currentPage, totalPages]);

  async function handleUpdateClinic(clinicId, patch) {
    setError("");
    setNotice("");
    const res = await fetch("/api/superadmin/clinics/update", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clinicId, patch }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      setError(data.message || "Could not update clinic.");
      return;
    }
    setNotice("Clinic updated.");
    await loadData();
  }

  async function handleCreateClinic(e) {
    e.preventDefault();
    setCreating(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/superadmin/clinics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setError(data.message || "Could not provision clinic.");
        return;
      }
      setNotice(`Provisioned clinic "${data.clinic.name}".`);
      setForm(EMPTY_CLINIC_FORM);
      setCreateOpen(false);
      await loadData();
    } finally {
      setCreating(false);
    }
  }

  async function copyEmbed(clinic) {
    const host = widgetHostUrl.trim().replace(/\/$/, "");
    const snippet = `<script src="${host}/embed.js" data-sora-token="${clinic.widgetToken || "YOUR_TOKEN"}"></script>\n<div data-sora-fertility-widget></div>`;
    await navigator.clipboard.writeText(snippet);
    setNotice(`Copied widget embed snippet for ${clinic.name}.`);
  }

  function openReportSettings(clinic) {
    setEditingClinic(clinic);
    setReportSettings({
      allowPremium: clinic.reportSettings?.allowPremium || false,
      forceReportType: clinic.reportSettings?.forceReportType || "basic",
      whiteLabel: clinic.reportSettings?.whiteLabel || false,
      customLogoUrl: clinic.reportSettings?.customLogoUrl || "",
      clinicName: clinic.reportSettings?.clinicName || clinic.name || "",
    });
  }

  async function saveReportSettings(e) {
    e.preventDefault();
    if (!editingClinic) return;
    await handleUpdateClinic(editingClinic.clinicId, { reportSettings });
    setEditingClinic(null);
  }

  const inputStyle = {
    width: "100%",
    padding: "9px 12px",
    borderRadius: "8px",
    border: "1px solid #D6CCC0",
    fontSize: "0.9rem",
    boxSizing: "border-box",
  };
  const labelStyle = {
    display: "block",
    fontSize: "0.82rem",
    fontWeight: 600,
    color: "#3C1628",
    marginBottom: "5px",
  };

  return (
    <SuperadminShell
      title="Registered Clinics"
      subtitle="Provision B2B clinic tenants, manage widget embed tokens, plans, and white-label settings."
      actions={
        <>
          <button
            type="button"
            onClick={loadData}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "9px 14px",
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
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "9px 16px",
              borderRadius: "9px",
              border: "none",
              background: "#B85D6F",
              color: "#FFFFFF",
              fontWeight: 600,
              fontSize: "0.88rem",
              cursor: "pointer",
            }}
          >
            <Plus size={16} /> Register Clinic
          </button>
        </>
      }
    >
      {summary && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
            gap: "12px",
            marginBottom: "18px",
          }}
        >
          <StatCard label="Total Clinics" value={summary.totalClinics ?? clinics.length} />
          <StatCard label="Active Clinics" value={summary.activeClinics ?? 0} tone="sage" />
          <StatCard label="Trial Clinics" value={summary.trialClinics ?? 0} tone="rose" />
          <StatCard label="Monthly Assessments" value={summary.monthlyAssessments ?? 0} />
        </div>
      )}

      {error && <ErrorState message={error} onRetry={loadData} />}
      {notice && (
        <div
          style={{
            background: "#EDF2EE",
            border: "1px solid #C5D5CA",
            color: "#395745",
            padding: "11px 15px",
            borderRadius: "10px",
            marginBottom: "16px",
            fontSize: "0.88rem",
            fontWeight: 600,
          }}
        >
          {notice}
        </div>
      )}

      <SearchAndFilters
        search={searchQuery}
        onSearchChange={(val) => {
          setSearchQuery(val);
          setCurrentPage(1);
        }}
        searchPlaceholder="Search clinic name, owner email, or ID..."
      >
        <span style={{ fontSize: "0.84rem", color: "#5C5658" }}>
          {filtered.length} tenant{filtered.length === 1 ? "" : "s"}
        </span>
      </SearchAndFilters>

      {loading ? (
        <LoadingState message="Loading registered clinics..." />
      ) : paginated.length === 0 ? (
        <EmptyState
          title="No clinics found"
          description="Register your first B2B clinic tenant or adjust your search filter."
        />
      ) : (
        <div style={{ background: "#FFFFFF", border: "1px solid #E9E2D9", borderRadius: "14px", overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.86rem" }}>
            <thead>
              <tr style={{ background: "#FAF7F2", borderBottom: "1px solid #E9E2D9", textAlign: "left", color: "#5C5658" }}>
                <th style={{ padding: "12px 14px" }}>Clinic</th>
                <th style={{ padding: "12px 14px" }}>Assessments</th>
                <th style={{ padding: "12px 14px" }}>Plan</th>
                <th style={{ padding: "12px 14px" }}>Status &amp; Verification</th>
                <th style={{ padding: "12px 14px", textAlign: "right" }}>Controls</th>
              </tr>
            </thead>
            <tbody>
              {paginated.map((clinic) => (
                <tr key={clinic.clinicId} style={{ borderBottom: "1px solid #F4EFE8" }}>
                  <td style={{ padding: "12px 14px" }}>
                    <div style={{ fontWeight: 700, color: "#3C1628" }}>{clinic.name}</div>
                    <div style={{ fontSize: "0.78rem", color: "#5C5658" }}>
                      {clinic.ownerName || "No Owner Name"} • {clinic.ownerEmail}
                    </div>
                    <div style={{ fontSize: "0.74rem", fontFamily: "monospace", color: "#7C6D73" }}>
                      {clinic.clinicId}
                    </div>
                  </td>
                  <td style={{ padding: "12px 14px" }}>
                    <div>Total: <strong>{clinic.usage?.totalAssessments || 0}</strong></div>
                    <div style={{ fontSize: "0.78rem", color: "#5C5658" }}>
                      This month: {clinic.usage?.monthlyAssessments || 0}
                    </div>
                  </td>
                  <td style={{ padding: "12px 14px" }}>
                    <select
                      value={clinic.plan}
                      onChange={(e) => handleUpdateClinic(clinic.clinicId, { plan: e.target.value })}
                      style={{ padding: "6px 10px", borderRadius: "8px", border: "1px solid #D6CCC0", fontWeight: 600 }}
                    >
                      <option value="starter">STARTER</option>
                      <option value="growth">GROWTH</option>
                      <option value="enterprise">ENTERPRISE</option>
                    </select>
                  </td>
                  <td style={{ padding: "12px 14px" }}>
                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                      <select
                        value={clinic.status}
                        onChange={(e) => handleUpdateClinic(clinic.clinicId, { status: e.target.value })}
                        style={{ padding: "6px 10px", borderRadius: "8px", border: "1px solid #D6CCC0", fontWeight: 600 }}
                      >
                        <option value="active">ACTIVE</option>
                        <option value="trial">TRIAL</option>
                        <option value="paused">PAUSED</option>
                        <option value="blocked">BLOCKED</option>
                      </select>
                      <select
                        value={clinic.verificationStatus}
                        onChange={(e) =>
                          handleUpdateClinic(clinic.clinicId, { verificationStatus: e.target.value })
                        }
                        style={{ padding: "6px 10px", borderRadius: "8px", border: "1px solid #D6CCC0", fontWeight: 600 }}
                      >
                        <option value="verified">VERIFIED</option>
                        <option value="pending">PENDING</option>
                      </select>
                    </div>
                  </td>
                  <td style={{ padding: "12px 14px", textAlign: "right" }}>
                    <div style={{ display: "inline-flex", gap: "6px" }}>
                      <button
                        type="button"
                        onClick={() => openReportSettings(clinic)}
                        style={{ padding: "6px 10px", borderRadius: "8px", border: "1px solid #D6CCC0", background: "#FAF7F2", color: "#3C1628", fontWeight: 600, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "4px" }}
                      >
                        <Settings size={14} /> Setup
                      </button>
                      <button
                        type="button"
                        onClick={() => copyEmbed(clinic)}
                        style={{ padding: "6px 10px", borderRadius: "8px", border: "1px solid #D6CCC0", background: "#FFFFFF", color: "#3C1628", fontWeight: 600, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "4px" }}
                      >
                        <Copy size={14} /> Embed
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {totalPages > 1 && (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 16px", borderTop: "1px solid #E9E2D9" }}>
              <span style={{ fontSize: "0.84rem", color: "#5C5658" }}>
                Page {currentPage} of {totalPages}
              </span>
              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  style={{ padding: "6px 12px", borderRadius: "8px", border: "1px solid #D6CCC0", background: "#FFFFFF", cursor: "pointer" }}
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  style={{ padding: "6px 12px", borderRadius: "8px", border: "1px solid #D6CCC0", background: "#FFFFFF", cursor: "pointer" }}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <FormDialog open={createOpen} title="Register New Clinic Tenant" onClose={() => setCreateOpen(false)}>
        <form onSubmit={handleCreateClinic} style={{ display: "grid", gap: "12px" }}>
          <div>
            <label style={labelStyle}>Clinic Name *</label>
            <input required style={inputStyle} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Acme Fertility" />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
            <div>
              <label style={labelStyle}>Owner Name</label>
              <input style={inputStyle} value={form.ownerName} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} placeholder="Dr. Sharma" />
            </div>
            <div>
              <label style={labelStyle}>Owner Email *</label>
              <input required type="email" style={inputStyle} value={form.ownerEmail} onChange={(e) => setForm({ ...form, ownerEmail: e.target.value })} placeholder="owner@clinic.com" />
            </div>
          </div>
          <div>
            <label style={labelStyle}>Notification Email (optional)</label>
            <input type="email" style={inputStyle} value={form.notificationEmail} onChange={(e) => setForm({ ...form, notificationEmail: e.target.value })} placeholder="leads@clinic.com" />
          </div>
          <div>
            <label style={labelStyle}>Allowed Domains (comma-separated) *</label>
            <input required style={inputStyle} value={form.allowedDomains} onChange={(e) => setForm({ ...form, allowedDomains: e.target.value })} placeholder="clinic.com, www.clinic.com" />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
            <div>
              <label style={labelStyle}>Initial Plan</label>
              <select style={inputStyle} value={form.plan} onChange={(e) => setForm({ ...form, plan: e.target.value })}>
                <option value="starter">Starter</option>
                <option value="growth">Growth</option>
                <option value="enterprise">Enterprise</option>
              </select>
            </div>
            <div>
              <label style={labelStyle}>Account Status</label>
              <select style={inputStyle} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="trial">14-Day Trial</option>
                <option value="active">Active Immediately</option>
              </select>
            </div>
          </div>
          <button
            type="submit"
            disabled={creating}
            style={{ marginTop: "6px", padding: "11px 16px", borderRadius: "10px", border: "none", background: "#B85D6F", color: "#FFFFFF", fontWeight: 600, cursor: "pointer" }}
          >
            {creating ? "Provisioning..." : "Provision Clinic"}
          </button>
        </form>
      </FormDialog>

      <FormDialog
        open={Boolean(editingClinic)}
        title={editingClinic ? `Report & Branding — ${editingClinic.name}` : "Clinic Setup"}
        onClose={() => setEditingClinic(null)}
      >
        <form onSubmit={saveReportSettings} style={{ display: "grid", gap: "14px" }}>
          <label style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 600, fontSize: "0.9rem" }}>
            <input
              type="checkbox"
              checked={reportSettings.allowPremium}
              onChange={(e) => setReportSettings({ ...reportSettings, allowPremium: e.target.checked })}
            />
            Enable Premium Report Upsell
          </label>
          {reportSettings.allowPremium && (
            <div>
              <label style={labelStyle}>Default Report Option</label>
              <select
                style={inputStyle}
                value={reportSettings.forceReportType}
                onChange={(e) => setReportSettings({ ...reportSettings, forceReportType: e.target.value })}
              >
                <option value="basic">Give User Choice (Free Basic / Paid Premium)</option>
                <option value="premium">Force Premium Checkout Only</option>
              </select>
            </div>
          )}
          <label style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 600, fontSize: "0.9rem" }}>
            <input
              type="checkbox"
              checked={reportSettings.whiteLabel}
              onChange={(e) => setReportSettings({ ...reportSettings, whiteLabel: e.target.checked })}
            />
            Enable Clinic White Labeling
          </label>
          {reportSettings.whiteLabel && (
            <>
              <div>
                <label style={labelStyle}>Clinic Name on Report</label>
                <input
                  style={inputStyle}
                  value={reportSettings.clinicName}
                  onChange={(e) => setReportSettings({ ...reportSettings, clinicName: e.target.value })}
                />
              </div>
              <div>
                <label style={labelStyle}>Custom Logo URL</label>
                <input
                  type="url"
                  style={inputStyle}
                  value={reportSettings.customLogoUrl}
                  onChange={(e) => setReportSettings({ ...reportSettings, customLogoUrl: e.target.value })}
                  placeholder="https://example.com/logo.png"
                />
              </div>
            </>
          )}
          <button
            type="submit"
            style={{ padding: "11px 16px", borderRadius: "10px", border: "none", background: "#3C1628", color: "#FFFFFF", fontWeight: 600, cursor: "pointer" }}
          >
            Save Clinic Settings
          </button>
        </form>
      </FormDialog>
    </SuperadminShell>
  );
}
