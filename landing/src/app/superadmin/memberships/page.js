"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ShieldCheck } from "lucide-react";

export default function SuperadminMembershipsPage() {
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");

  const [plans, setPlans] = useState([]);
  const [memberships, setMemberships] = useState([]);
  const [events, setEvents] = useState([]);
  const [report, setReport] = useState(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [confirmRevokeId, setConfirmRevokeId] = useState(null);

  // Grant form state
  const [lookupEmail, setLookupEmail] = useState("");
  const [matchedUsers, setMatchedUsers] = useState([]);
  const [grantUserId, setGrantUserId] = useState("");
  const [grantPlanSlug, setGrantPlanSlug] = useState("premium");
  const [grantExpiresAt, setGrantExpiresAt] = useState("");
  const [grantNotes, setGrantNotes] = useState("");

  // Plan form state
  const [planSlug, setPlanSlug] = useState("");
  const [planName, setPlanName] = useState("");
  const [planTier, setPlanTier] = useState("premium");
  const [planDesc, setPlanDesc] = useState("");
  const [planMonthlyInr, setPlanMonthlyInr] = useState("");
  const [planAnnualInr, setPlanAnnualInr] = useState("");
  const [planBenefitsText, setPlanBenefitsText] = useState("");

  async function refreshAll(targetStatus = statusFilter, targetPage = page) {
    const qs = new URLSearchParams({
      status: targetStatus,
      page: String(targetPage),
      limit: "20",
    });
    const [plansRes, grantsRes] = await Promise.all([
      fetch("/api/superadmin/memberships/plans"),
      fetch(`/api/superadmin/memberships/grants?${qs.toString()}`),
    ]);
    const plansJson = await plansRes.json().catch(() => ({}));
    const grantsJson = await grantsRes.json().catch(() => ({}));
    if (plansRes.ok) setPlans(plansJson.plans || []);
    if (grantsRes.ok) {
      setMemberships(grantsJson.memberships || []);
      setEvents(grantsJson.events || []);
      setReport(grantsJson.report || null);
      if (grantsJson.pagination) setPagination(grantsJson.pagination);
    }
  }

  useEffect(() => {
    let active = true;
    async function check() {
      const res = await fetch("/api/superadmin/session");
      if (!active) return;
      if (res.ok) {
        setAuthenticated(true);
        await refreshAll();
      }
      if (active) setChecking(false);
    }
    check();
    return () => {
      active = false;
    };
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError("");
    const res = await fetch("/api/superadmin/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      setAuthError(data.message || "Invalid superadmin password.");
      return;
    }
    setPassword("");
    setAuthenticated(true);
    await refreshAll();
  };

  const handleLookup = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    const res = await fetch(
      `/api/superadmin/memberships/grants?email=${encodeURIComponent(lookupEmail)}`
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErrorMsg(data.message || "Lookup failed.");
      return;
    }
    setMatchedUsers(data.matchedUsers || []);
    if (data.matchedUsers?.[0]?.id) {
      setGrantUserId(data.matchedUsers[0].id);
    }
  };

  const handleGrant = async (e) => {
    e.preventDefault();
    setStatusMsg("");
    setErrorMsg("");
    const res = await fetch("/api/superadmin/memberships/grants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: grantUserId,
        planSlug: grantPlanSlug,
        expiresAt: grantExpiresAt ? new Date(grantExpiresAt).toISOString() : null,
        notes: grantNotes || null,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      setErrorMsg(data.message || "Failed to grant membership.");
      return;
    }
    setStatusMsg("Membership granted and entitlements recorded.");
    setGrantNotes("");
    await refreshAll();
  };

  const handleRevoke = async (membershipId) => {
    setStatusMsg("");
    setErrorMsg("");
    const res = await fetch("/api/superadmin/memberships/grants", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ membershipId, reason: "Revoked via Superadmin Console" }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      setErrorMsg(data.message || "Unable to revoke membership.");
      return;
    }
    setStatusMsg("Membership and entitlements revoked.");
    setConfirmRevokeId(null);
    await refreshAll();
  };

  const handleSavePlan = async (e) => {
    e.preventDefault();
    setStatusMsg("");
    setErrorMsg("");
    const res = await fetch("/api/superadmin/memberships/plans", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        slug: planSlug,
        name: planName,
        tier_code: planTier,
        description: planDesc,
        monthly_price_inr: planMonthlyInr === "" ? null : Number(planMonthlyInr),
        annual_price_inr: planAnnualInr === "" ? null : Number(planAnnualInr),
        benefits: planBenefitsText,
        is_active: true,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      setErrorMsg(data.message || "Unable to save plan.");
      return;
    }
    setStatusMsg(`Saved plan ${data.plan.slug}.`);
    setPlanSlug("");
    setPlanName("");
    setPlanDesc("");
    setPlanMonthlyInr("");
    setPlanAnnualInr("");
    setPlanBenefitsText("");
    await refreshAll();
  };

  const loadPlanForEdit = (plan) => {
    setPlanSlug(plan.slug || "");
    setPlanName(plan.name || "");
    setPlanTier(plan.tier_code || "premium");
    setPlanDesc(plan.description || "");
    setPlanMonthlyInr(
      plan.access_rules?.monthly_price_inr !== undefined && plan.access_rules?.monthly_price_inr !== null
        ? String(plan.access_rules.monthly_price_inr)
        : ""
    );
    setPlanAnnualInr(
      plan.access_rules?.annual_price_inr !== undefined && plan.access_rules?.annual_price_inr !== null
        ? String(plan.access_rules.annual_price_inr)
        : ""
    );
    setPlanBenefitsText(Array.isArray(plan.benefits) ? plan.benefits.join("\n") : "");
  };

  const handleTogglePlan = async (plan) => {
    const res = await fetch("/api/superadmin/memberships/plans", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: plan.id, is_active: !plan.is_active }),
    });
    if (res.ok) await refreshAll();
  };

  if (checking) {
    return <main style={{ padding: 40, fontFamily: "sans-serif" }}>Checking superadmin session...</main>;
  }

  if (!authenticated) {
    return (
      <div style={{ minHeight: "100vh", background: "#faf7f2", display: "flex", alignItems: "center", justifyContent: "center", padding: "24px 16px" }}>
        <main style={{ width: "100%", maxWidth: 440, background: "#ffffff", border: "1px solid #e6ddd3", borderRadius: 16, padding: "34px 32px", boxShadow: "0 8px 24px rgba(36, 33, 36, 0.03)", fontFamily: "var(--font-sans)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 22 }}>
            <Image src="/sora-logo.png" alt="SORA Logo" width={116} height={36} style={{ width: "auto", height: 30, objectFit: "contain" }} priority />
            <span style={{ fontSize: "0.72rem", fontWeight: 600, color: "#5c5658", background: "#faf7f2", border: "1px solid #e6ddd3", padding: "3px 10px", borderRadius: 999 }}>
              Superadmin Console
            </span>
          </div>
          <h1 style={{ fontSize: "1.35rem", fontWeight: 600, color: "#242124", margin: "0 0 6px" }}>Superadmin Access</h1>
          <p style={{ color: "#5c5658", fontSize: "0.86rem", lineHeight: 1.5, margin: "0 0 20px" }}>
            Enter your platform access code to manage SORA consumer membership plans, grants, and entitlements.
          </p>
          {authError && <p style={{ color: "#913443", background: "#fae8ea", border: "1px solid #e8c9cf", borderRadius: 8, padding: "10px 12px", fontSize: "0.875rem", marginBottom: 14 }}>{authError}</p>}
          <form onSubmit={handleLogin} style={{ display: "grid", gap: 14 }}>
            <div>
              <label htmlFor="memberships-email" style={{ display: "block", fontSize: "0.8rem", fontWeight: 600, color: "#242124", marginBottom: 6 }}>
                Superadmin Email
              </label>
              <input
                id="memberships-email"
                type="email"
                required
                placeholder="admin@sorafertility.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={{ width: "100%", boxSizing: "border-box", padding: "11px 14px", borderRadius: 8, border: "1px solid #dfd6cc", fontSize: "0.94rem", background: "#ffffff", color: "#242124" }}
              />
            </div>
            <div>
              <label htmlFor="memberships-access-code" style={{ display: "block", fontSize: "0.8rem", fontWeight: 600, color: "#242124", marginBottom: 6 }}>
                Access Code
              </label>
              <input
                id="memberships-access-code"
                type="password"
                required
                placeholder="Enter access code..."
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ width: "100%", boxSizing: "border-box", padding: "11px 14px", borderRadius: 8, border: "1px solid #dfd6cc", fontSize: "0.94rem", background: "#ffffff", color: "#242124" }}
              />
            </div>
            <button
              type="submit"
              style={{
                padding: "12px 16px",
                background: "#b85d6f",
                color: "#fff",
                border: "none",
                borderRadius: 8,
                fontWeight: 600,
                fontSize: "0.94rem",
                cursor: "pointer",
              }}
            >
              Authenticate
            </button>
          </form>
          <div style={{ marginTop: 20, paddingTop: 16, borderTop: "1px solid #efe7de", fontSize: "0.74rem", lineHeight: 1.5, color: "#6b6466", display: "flex", gap: 8, alignItems: "flex-start" }}>
            <ShieldCheck size={15} style={{ flexShrink: 0, marginTop: 2, color: "#5e7c6b" }} aria-hidden="true" />
            <span>
              Restricted administrative access. All authentication attempts and session activities are logged for clinical operations security.
            </span>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: "#faf7f2", color: "#242124" }}>
      <main style={{ maxWidth: 1080, margin: "0 auto", padding: "32px 20px", fontFamily: "var(--font-sans)" }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 24 }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
              <span style={{ fontSize: "0.72rem", fontWeight: 600, color: "#a24b5d", background: "#f8ecee", border: "1px solid #ead1d6", padding: "3px 10px", borderRadius: 999 }}>
                SORA Operations
              </span>
              <span style={{ fontSize: "0.78rem", color: "#7c7577", fontFamily: "ui-monospace, monospace" }}>
                /superadmin/memberships
              </span>
            </div>
            <h1 style={{ fontFamily: "var(--font-display)", fontWeight: 500, margin: 0, color: "#242124" }}>Superadmin: Consumer Memberships</h1>
            <p style={{ margin: "6px 0 0", color: "#5c5658" }}>
              Server-enforced plan management, admin grants, revocations, and audit history.
            </p>
          </div>
          <Link href="/superadmin" style={{ color: "#242124", fontWeight: 600, border: "1px solid #e6ddd3", background: "#ffffff", padding: "8px 14px", borderRadius: 8, textDecoration: "none" }}>
            &larr; Back to Superadmin
          </Link>
        </div>

        {statusMsg && <div style={{ padding: 12, background: "#edf2ee", color: "#395745", border: "1px solid #c5d5ca", borderRadius: 8, marginBottom: 16 }}>{statusMsg}</div>}
        {errorMsg && <div style={{ padding: 12, background: "#fae8ea", color: "#913443", border: "1px solid #e8c9cf", borderRadius: 8, marginBottom: 16 }}>{errorMsg}</div>}

        {report && (
          <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12, marginBottom: 24 }}>
            <div style={{ background: "#ffffff", border: "1px solid #e6ddd3", borderRadius: 12, padding: 14 }}>
              <div style={{ fontSize: "0.78rem", color: "#5c5658" }}>Active Memberships</div>
              <div style={{ fontSize: "1.4rem", fontWeight: 700, color: "#395745" }}>{report.totalActive}</div>
            </div>
            <div style={{ background: "#ffffff", border: "1px solid #e6ddd3", borderRadius: 12, padding: 14 }}>
              <div style={{ fontSize: "0.78rem", color: "#5c5658" }}>Expired Memberships</div>
              <div style={{ fontSize: "1.4rem", fontWeight: 700, color: "#854d0e" }}>{report.totalExpired}</div>
            </div>
            <div style={{ background: "#ffffff", border: "1px solid #e6ddd3", borderRadius: 12, padding: 14 }}>
              <div style={{ fontSize: "0.78rem", color: "#5c5658" }}>Revoked / Cancelled</div>
              <div style={{ fontSize: "1.4rem", fontWeight: 700, color: "#913443" }}>{report.totalRevoked}</div>
            </div>
            <div style={{ background: "#ffffff", border: "1px solid #e6ddd3", borderRadius: 12, padding: 14 }}>
              <div style={{ fontSize: "0.78rem", color: "#5c5658" }}>Recorded Membership Revenue</div>
              <div style={{ fontSize: "0.92rem", fontWeight: 600, color: "#242124", marginTop: 4 }}>
                Unavailable (Payment activation deferred)
              </div>
            </div>
          </section>
        )}

        <section style={{ background: "#ffffff", border: "1px solid #e6ddd3", borderRadius: 12, padding: 20, marginBottom: 24 }}>
          <h2 style={{ fontFamily: "var(--font-display)", marginTop: 0, color: "#242124" }}>Grant Membership to Consumer</h2>
          <form onSubmit={handleLookup} style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
            <input
              type="text"
              placeholder="Search consumer email..."
              value={lookupEmail}
              onChange={(e) => setLookupEmail(e.target.value)}
              style={{ flex: "1 1 220px", padding: "10px 12px", borderRadius: 8, border: "1px solid #e6ddd3" }}
            />
            <button type="submit" style={{ padding: "10px 16px", borderRadius: 8, border: "1px solid #b85d6f", background: "#ffffff", color: "#b85d6f", fontWeight: 600, cursor: "pointer" }}>
              Find User
            </button>
          </form>
          {matchedUsers.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: "0.875rem", marginBottom: 14, padding: "10px 12px", background: "#edf2ee", border: "1px solid #c5d5ca", borderRadius: 8, color: "#395745", overflowWrap: "anywhere", wordBreak: "break-word" }}>
              {matchedUsers.map((u) => (
                <div key={u.id}>
                  <strong>{u.email}</strong> <span style={{ color: "#5c5658" }}>({u.id})</span>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleGrant} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
            <input
              type="text"
              required
              placeholder="User UUID"
              value={grantUserId}
              onChange={(e) => setGrantUserId(e.target.value)}
              style={{ padding: "10px 12px", borderRadius: 8, border: "1px solid #e6ddd3" }}
            />
            <select
              value={grantPlanSlug}
              onChange={(e) => setGrantPlanSlug(e.target.value)}
              style={{ padding: "10px 1.75rem 10px 12px", borderRadius: 8, border: "1px solid #e6ddd3", background: "#ffffff" }}
            >
              {plans.map((p) => (
                <option key={p.slug} value={p.slug}>{p.name} ({p.slug})</option>
              ))}
            </select>
            <input
              type="date"
              value={grantExpiresAt}
              onChange={(e) => setGrantExpiresAt(e.target.value)}
              title="Optional expiry date"
              style={{ padding: "10px 12px", borderRadius: 8, border: "1px solid #e6ddd3" }}
            />
            <input
              type="text"
              placeholder="Notes (optional)"
              value={grantNotes}
              onChange={(e) => setGrantNotes(e.target.value)}
              style={{ padding: "10px 12px", borderRadius: 8, border: "1px solid #e6ddd3" }}
            />
            <button type="submit" style={{ padding: "10px 16px", background: "#b85d6f", color: "#fff", border: "1px solid #b85d6f", borderRadius: 8, fontWeight: 600, cursor: "pointer" }}>
              Grant Membership
            </button>
          </form>
        </section>

        <section style={{ background: "#ffffff", border: "1px solid #e6ddd3", borderRadius: 12, padding: 20, marginBottom: 24 }}>
          <h2 style={{ fontFamily: "var(--font-display)", marginTop: 0, color: "#242124" }}>Membership Plans</h2>
          <div style={{ display: "grid", gap: 10, marginBottom: 16 }}>
            {plans.map((p) => (
              <div key={p.id} style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10, padding: 12, border: "1px solid #e6ddd3", borderRadius: 8 }}>
                <div style={{ overflowWrap: "anywhere" }}>
                  <strong>{p.name}</strong> ({p.slug} &bull; tier: {p.tier_code}) — {p.is_active ? "Active" : "Inactive"}
                  {Number.isInteger(p.access_rules?.monthly_price_inr) ? ` • ₹${p.access_rules.monthly_price_inr}/mo` : ""}
                  {Number.isInteger(p.access_rules?.annual_price_inr) ? ` • ₹${p.access_rules.annual_price_inr}/yr` : ""}
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button type="button" onClick={() => loadPlanForEdit(p)} style={{ padding: "6px 12px", borderRadius: 8, border: "1px solid #cfc3b6", background: "#faf7f2", color: "#242124", cursor: "pointer" }}>
                    Edit
                  </button>
                  <button type="button" onClick={() => handleTogglePlan(p)} style={{ padding: "6px 12px", borderRadius: 8, border: "1px solid #cfc3b6", background: "#ffffff", color: "#242124", cursor: "pointer" }}>
                    {p.is_active ? "Deactivate" : "Activate"}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleSavePlan} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10 }}>
            <input type="text" required placeholder="Slug (e.g. plus)" value={planSlug} onChange={(e) => setPlanSlug(e.target.value)} style={{ padding: "10px 12px", borderRadius: 8, border: "1px solid #e6ddd3" }} />
            <input type="text" required placeholder="Plan name" value={planName} onChange={(e) => setPlanName(e.target.value)} style={{ padding: "10px 12px", borderRadius: 8, border: "1px solid #e6ddd3" }} />
            <input type="text" required placeholder="Tier code" value={planTier} onChange={(e) => setPlanTier(e.target.value)} style={{ padding: "10px 12px", borderRadius: 8, border: "1px solid #e6ddd3" }} />
            <input type="number" min="0" step="1" placeholder="Monthly INR (e.g. 499)" value={planMonthlyInr} onChange={(e) => setPlanMonthlyInr(e.target.value)} style={{ padding: "10px 12px", borderRadius: 8, border: "1px solid #e6ddd3" }} />
            <input type="number" min="0" step="1" placeholder="Annual INR (e.g. 4999)" value={planAnnualInr} onChange={(e) => setPlanAnnualInr(e.target.value)} style={{ padding: "10px 12px", borderRadius: 8, border: "1px solid #e6ddd3" }} />
            <input type="text" placeholder="Description" value={planDesc} onChange={(e) => setPlanDesc(e.target.value)} style={{ padding: "10px 12px", borderRadius: 8, border: "1px solid #e6ddd3" }} />
            <textarea rows={2} placeholder="Benefits (one per line)" value={planBenefitsText} onChange={(e) => setPlanBenefitsText(e.target.value)} style={{ padding: "10px 12px", borderRadius: 8, border: "1px solid #e6ddd3", gridColumn: "1 / -1" }} />
            <button type="submit" style={{ padding: "10px 14px", background: "#242124", color: "#fff", border: "none", borderRadius: 8, fontWeight: 600, cursor: "pointer" }}>
              Save Plan
            </button>
          </form>
        </section>

        <section style={{ background: "#ffffff", border: "1px solid #e6ddd3", borderRadius: 12, padding: 20, marginBottom: 24 }}>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 14 }}>
            <h2 style={{ fontFamily: "var(--font-display)", margin: 0, color: "#242124" }}>User Memberships</h2>
            <select
              value={statusFilter}
              onChange={(e) => {
                const nextStatus = e.target.value;
                setStatusFilter(nextStatus);
                setPage(1);
                refreshAll(nextStatus, 1);
              }}
              aria-label="Filter memberships by status"
              style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #e6ddd3", background: "#ffffff" }}
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="expired">Expired</option>
              <option value="cancelled">Revoked / Cancelled</option>
            </select>
          </div>
          {memberships.length === 0 ? (
            <p style={{ color: "#5c5658" }}>No user memberships recorded yet.</p>
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              {memberships.map((m) => (
                <div key={m.id} style={{ padding: 12, border: "1px solid #e6ddd3", borderRadius: 8, fontSize: "0.9rem" }}>
                  <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                    <div style={{ overflowWrap: "anywhere", wordBreak: "break-word" }}>
                      User: <code>{m.user_id}</code> &bull; Plan: <strong>{m.membership_plans?.slug}</strong> &bull; Status: <strong>{m.status}</strong> &bull;{" "}
                      <span>{m.source === "admin_grant" ? "Manual Superadmin Grant" : m.source}</span>
                      {m.expires_at ? ` • Expires: ${m.expires_at.slice(0, 10)}` : ""}
                    </div>
                    {m.status === "active" && confirmRevokeId !== m.id && (
                      <button type="button" onClick={() => setConfirmRevokeId(m.id)} style={{ padding: "6px 12px", borderRadius: 8, border: "1px solid #913443", color: "#913443", background: "#ffffff", fontWeight: 600, cursor: "pointer" }}>
                        Revoke
                      </button>
                    )}
                  </div>
                  {confirmRevokeId === m.id && (
                    <div style={{ marginTop: 10, padding: "10px 12px", background: "#fae8ea", border: "1px solid #e8c9cf", borderRadius: 8, display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                      <span style={{ color: "#913443", fontWeight: 500, fontSize: "0.875rem" }}>
                        Confirm revocation of this active membership?
                      </span>
                      <div style={{ display: "flex", gap: 8 }}>
                        <button type="button" onClick={() => setConfirmRevokeId(null)} style={{ padding: "6px 12px", borderRadius: 8, border: "1px solid #cfc3b6", background: "#ffffff", color: "#242124", cursor: "pointer" }}>
                          Cancel
                        </button>
                        <button type="button" onClick={() => handleRevoke(m.id)} style={{ padding: "6px 12px", borderRadius: 8, border: "1px solid #913443", background: "#913443", color: "#ffffff", fontWeight: 600, cursor: "pointer" }}>
                          Confirm Revoke
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
          {pagination.totalPages > 1 && (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 14 }}>
              <span style={{ fontSize: "0.84rem", color: "#5c5658" }}>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} records)
              </span>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => {
                    const prev = pagination.page - 1;
                    setPage(prev);
                    refreshAll(statusFilter, prev);
                  }}
                  style={{ padding: "6px 12px", borderRadius: 8, border: "1px solid #cfc3b6", background: "#fff", cursor: "pointer" }}
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => {
                    const next = pagination.page + 1;
                    setPage(next);
                    refreshAll(statusFilter, next);
                  }}
                  style={{ padding: "6px 12px", borderRadius: 8, border: "1px solid #cfc3b6", background: "#fff", cursor: "pointer" }}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </section>

        <section style={{ background: "#ffffff", border: "1px solid #e6ddd3", borderRadius: 12, padding: 20 }}>
          <h2 style={{ fontFamily: "var(--font-display)", marginTop: 0, color: "#242124" }}>Recent Membership Audit Events ({events.length})</h2>
          <div style={{ display: "grid", gap: 6, fontSize: "0.85rem" }}>
            {events.map((ev) => (
              <div key={ev.id} style={{ padding: "8px 0", borderBottom: "1px solid #e6ddd3", overflowWrap: "anywhere", wordBreak: "break-word" }}>
                <strong>{ev.event_type}</strong> &bull; User: <code>{ev.user_id}</code> &bull; Actor: {ev.actor_type} &bull; {ev.created_at}
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
