"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import {
  EmptyState,
  ErrorState,
  FormDialog,
  LoadingState,
  SuperadminShell,
} from "@/components/superadmin";

export default function SuperadminClinicPlansPage() {
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [newFeatureText, setNewFeatureText] = useState({});

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPrice, setNewPrice] = useState("4999");
  const [newLimit, setNewLimit] = useState("500");

  const loadPackages = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/superadmin/packages");
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setError(data.message || "Unable to load clinic plans.");
      } else {
        setPackages(data.packages || []);
      }
    } catch {
      setError("Network error while loading clinic plans.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) loadPackages();
    });
    return () => {
      active = false;
    };
  }, [loadPackages]);

  async function handleUpdatePackage(pkgId, updates) {
    setError("");
    setNotice("");
    const res = await fetch(`/api/superadmin/packages/${pkgId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      setError(data.message || "Could not update clinic plan.");
      return;
    }
    setNotice("Clinic plan saved.");
    await loadPackages();
  }

  function addFeature(pkg) {
    const text = (newFeatureText[pkg.id] || "").trim();
    if (!text) return;
    handleUpdatePackage(pkg.id, { features: [...(pkg.features || []), text] });
    setNewFeatureText({ ...newFeatureText, [pkg.id]: "" });
  }

  function removeFeature(pkg, idx) {
    const next = [...(pkg.features || [])];
    next.splice(idx, 1);
    handleUpdatePackage(pkg.id, { features: next });
  }

  async function handleCreatePlan(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    const res = await fetch("/api/superadmin/packages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newName.trim(),
        price_inr: Number(newPrice) || 0,
        assessment_limit: newLimit === "" ? null : Number(newLimit),
        features: [],
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      setError(data.message || "Could not create clinic plan.");
      return;
    }
    setCreateOpen(false);
    setNewName("");
    setNotice("New clinic plan created.");
    await loadPackages();
  }

  const inputStyle = {
    padding: "8px 10px",
    borderRadius: "8px",
    border: "1px solid #D6CCC0",
    fontSize: "0.9rem",
    boxSizing: "border-box",
  };

  return (
    <SuperadminShell
      title="Clinic Plans"
      subtitle="B2B SaaS subscription tiers, monthly assessment quotas, and clinic feature entitlements (separate from Consumer Memberships)."
      actions={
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
          <Plus size={16} /> New Clinic Plan
        </button>
      }
    >
      {error && <ErrorState message={error} onRetry={loadPackages} />}
      {notice && (
        <div style={{ background: "#EDF2EE", border: "1px solid #C5D5CA", color: "#395745", padding: "10px 14px", borderRadius: "10px", marginBottom: "16px", fontSize: "0.88rem", fontWeight: 600 }}>
          {notice}
        </div>
      )}

      {loading ? (
        <LoadingState message="Loading clinic subscription plans..." />
      ) : packages.length === 0 ? (
        <EmptyState title="No clinic plans configured" description="Create a clinic SaaS tier to assign to registered clinic tenants." />
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: "18px" }}>
          {packages.map((pkg) => (
            <section
              key={pkg.id}
              style={{
                background: "#FFFFFF",
                border: "1px solid #E9E2D9",
                borderRadius: "14px",
                padding: "20px",
                display: "flex",
                flexDirection: "column",
                gap: "14px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
                <input
                  style={{ ...inputStyle, fontWeight: 700, fontSize: "1.05rem", flex: 1 }}
                  defaultValue={pkg.name}
                  onBlur={(e) => {
                    if (e.target.value !== pkg.name) {
                      handleUpdatePackage(pkg.id, { name: e.target.value });
                    }
                  }}
                />
                <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                  <span style={{ color: "#5C5658", fontWeight: 600 }}>₹</span>
                  <input
                    type="number"
                    style={{ ...inputStyle, width: "92px", textAlign: "right", fontWeight: 700 }}
                    defaultValue={pkg.price_inr}
                    onBlur={(e) => {
                      const val = Number(e.target.value) || 0;
                      if (val !== pkg.price_inr) {
                        handleUpdatePackage(pkg.id, { price_inr: val });
                      }
                    }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.8rem", fontWeight: 600, color: "#5C5658", marginBottom: "4px" }}>
                  Monthly Assessment Limit (blank = unlimited)
                </label>
                <input
                  type="number"
                  placeholder="Unlimited"
                  style={{ ...inputStyle, width: "100%" }}
                  defaultValue={pkg.assessment_limit ?? ""}
                  onBlur={(e) => {
                    const nextVal = e.target.value === "" ? null : Number(e.target.value);
                    if (nextVal !== (pkg.assessment_limit ?? null)) {
                      handleUpdatePackage(pkg.id, { assessment_limit: nextVal });
                    }
                  }}
                />
              </div>

              <div style={{ flex: 1 }}>
                <div style={{ fontSize: "0.8rem", fontWeight: 600, color: "#5C5658", marginBottom: "8px" }}>
                  Included Features
                </div>
                <ul style={{ listStyle: "none", margin: "0 0 10px", padding: 0, display: "grid", gap: "6px" }}>
                  {(pkg.features || []).map((feat, idx) => (
                    <li
                      key={idx}
                      style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "0.86rem", background: "#FAF7F2", padding: "6px 10px", borderRadius: "8px" }}
                    >
                      <Check size={14} style={{ color: "#5E7C6B", flexShrink: 0 }} />
                      <span style={{ flex: 1 }}>{feat}</span>
                      <button
                        type="button"
                        onClick={() => removeFeature(pkg, idx)}
                        aria-label="Remove feature"
                        style={{ border: "none", background: "transparent", color: "#9E2A2B", cursor: "pointer", padding: "2px" }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </li>
                  ))}
                </ul>

                <div style={{ display: "flex", gap: "8px" }}>
                  <input
                    style={{ ...inputStyle, flex: 1 }}
                    placeholder="Add feature..."
                    value={newFeatureText[pkg.id] || ""}
                    onChange={(e) => setNewFeatureText({ ...newFeatureText, [pkg.id]: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addFeature(pkg);
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => addFeature(pkg)}
                    style={{ padding: "8px 12px", borderRadius: "8px", border: "1px solid #D6CCC0", background: "#FAF7F2", color: "#3C1628", fontWeight: 600, cursor: "pointer" }}
                  >
                    Add
                  </button>
                </div>
              </div>
            </section>
          ))}
        </div>
      )}

      <FormDialog open={createOpen} title="Create Clinic SaaS Plan" onClose={() => setCreateOpen(false)}>
        <form onSubmit={handleCreatePlan} style={{ display: "grid", gap: "12px" }}>
          <div>
            <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, marginBottom: "5px" }}>Plan Name *</label>
            <input required style={{ ...inputStyle, width: "100%" }} value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Pro Clinic" />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
            <div>
              <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, marginBottom: "5px" }}>Price (INR/month)</label>
              <input type="number" style={{ ...inputStyle, width: "100%" }} value={newPrice} onChange={(e) => setNewPrice(e.target.value)} />
            </div>
            <div>
              <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, marginBottom: "5px" }}>Monthly Limit</label>
              <input type="number" style={{ ...inputStyle, width: "100%" }} value={newLimit} onChange={(e) => setNewLimit(e.target.value)} placeholder="Unlimited if empty" />
            </div>
          </div>
          <button
            type="submit"
            style={{ padding: "10px 16px", borderRadius: "9px", border: "none", background: "#B85D6F", color: "#FFFFFF", fontWeight: 600, cursor: "pointer" }}
          >
            Create Clinic Plan
          </button>
        </form>
      </FormDialog>
    </SuperadminShell>
  );
}
