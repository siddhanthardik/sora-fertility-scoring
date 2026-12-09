"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Building2, Link2, CheckCircle2, Edit3, Power, Users, AlertCircle, Calendar } from "lucide-react";
import {
  EmptyState,
  ErrorState,
  FormDialog,
  LoadingState,
  SearchAndFilters,
  StatCard,
  SuperadminShell,
} from "@/components/superadmin";

const FILTERS = [
  { id: "all", label: "All Clinics" },
  { id: "linked", label: "Linked" },
  { id: "not_linked", label: "Not Linked" },
  { id: "inactive", label: "Inactive" },
];

export default function SuperadminCareNetworkClinicsPage() {
  const [clinics, setClinics] = useState([]);
  const [clinicianCatalog, setClinicianCatalog] = useState([]);
  const [serviceCatalog, setServiceCatalog] = useState([]);
  const [summary, setSummary] = useState({ total: 0, linked: 0, notLinked: 0, inactive: 0 });
  const [careUnavailable, setCareUnavailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [linkTarget, setLinkTarget] = useState(null);
  const [editTarget, setEditTarget] = useState(null);
  const [detailTargetId, setDetailTargetId] = useState(null);
  const [saving, setSaving] = useState(false);

  const [assocForm, setAssocForm] = useState({ clinicianId: "", roleLabel: "Consultant" });
  const [serviceForm, setServiceForm] = useState({
    clinicianId: "",
    serviceId: "",
    standardFeeRupees: "",
    memberFeeRupees: "",
    currency: "INR",
    supportsOnline: true,
    supportsInPerson: true,
  });
  const [modalError, setModalError] = useState("");
  const [modalNotice, setModalNotice] = useState("");
  const [mutatingModal, setMutatingModal] = useState(false);

  const [clinicianAccounts, setClinicianAccounts] = useState([]);
  const [accountActionId, setAccountActionId] = useState(null);
  const [provisionTarget, setProvisionTarget] = useState(null);
  const [provisionEmail, setProvisionEmail] = useState("");
  const [provisionError, setProvisionError] = useState("");

  const [form, setForm] = useState({
    name: "",
    city: "",
    state: "",
    country: "IN",
    postalCode: "",
    addressLine: "",
    mapUrl: "",
    checkinInstructions: "",
    timezone: "Asia/Kolkata",
    verificationStatus: "verified",
    isPublished: true,
  });

  const loadClinics = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [res, accRes] = await Promise.all([
        fetch("/api/superadmin/care-network/clinics"),
        fetch("/api/superadmin/care-network/clinician-accounts"),
      ]);
      const json = await res.json().catch(() => ({}));
      const accJson = await accRes.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setError(json.message || "Unable to load Care Network clinics.");
        setClinics([]);
      } else {
        setClinics(json.clinics || []);
        setClinicianCatalog(json.clinicianCatalog || []);
        setServiceCatalog(json.serviceCatalog || []);
        setSummary(json.summary || { total: 0, linked: 0, notLinked: 0, inactive: 0 });
        setCareUnavailable(Boolean(json.careUnavailable));
      }
      if (accRes.ok && accJson.success) {
        setClinicianAccounts(accJson.accounts || []);
      }
    } catch {
      setError("Network error while loading Care Network clinics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      loadClinics();
    });
  }, [loadClinics]);

  const accountByClinicianId = useMemo(
    () => new Map(clinicianAccounts.map((a) => [a.clinicianId, a])),
    [clinicianAccounts]
  );

  const handleProvisionAccount = async (e) => {
    e.preventDefault();
    if (!provisionTarget) return;
    setProvisionError("");
    setAccountActionId(provisionTarget.clinicianId);
    try {
      const res = await fetch("/api/superadmin/care-network/clinician-accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clinicianId: provisionTarget.clinicianId,
          privateEmail: provisionEmail,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setProvisionError(json.message || "Unable to provision clinician account.");
        return;
      }
      setNotice(
        json.emailDelivered
          ? `Account created and invitation sent to ${json.account?.maskedEmail || "clinician"}.`
          : json.emailError || "Account created, but invitation email failed to send. Use Resend Invitation."
      );
      setProvisionTarget(null);
      setProvisionEmail("");
      await loadClinics();
    } catch {
      setProvisionError("Network error while provisioning clinician account.");
    } finally {
      setAccountActionId(null);
    }
  };

  const handleClinicianAccountAction = async (clinicianId, action) => {
    setError("");
    setNotice("");
    setAccountActionId(clinicianId);
    try {
      const res = await fetch(`/api/superadmin/care-network/clinician-accounts/${clinicianId}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setError(json.message || "Unable to complete clinician account action.");
        return;
      }
      const labels = {
        resend_invite: "Invitation resent to clinician.",
        reset_password: "Password reset email sent to clinician.",
        suspend: "Clinician account suspended and sessions invalidated.",
        reactivate: "Clinician account reactivated.",
      };
      setNotice(labels[action] || "Clinician account updated.");
      await loadClinics();
    } catch {
      setError("Network error while updating clinician account.");
    } finally {
      setAccountActionId(null);
    }
  };

  const detailTarget = useMemo(
    () => clinics.find((c) => c.clinicId === detailTargetId) || null,
    [clinics, detailTargetId]
  );

  const openDetailModal = (clinic) => {
    setDetailTargetId(clinic.clinicId);
    setModalError("");
    setModalNotice("");
    const firstActiveClinician = (clinic.associatedClinicians || []).find((c) => c.isActive)?.id || "";
    setAssocForm({ clinicianId: "", roleLabel: "Consultant" });
    setServiceForm({
      clinicianId: firstActiveClinician,
      serviceId: "",
      standardFeeRupees: "",
      memberFeeRupees: "",
      currency: "INR",
      supportsOnline: true,
      supportsInPerson: true,
    });
  };

  const handleAssociateClinician = async (e) => {
    e.preventDefault();
    if (!detailTarget?.careClinic?.id || !assocForm.clinicianId) return;
    setMutatingModal(true);
    setModalError("");
    setModalNotice("");
    try {
      const res = await fetch(
        `/api/superadmin/care-network/clinics/${detailTarget.careClinic.id}/associations`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(assocForm),
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setModalError(json.message || "Unable to associate clinician.");
        return;
      }
      setModalNotice("Clinician associated with clinic.");
      setAssocForm({ clinicianId: "", roleLabel: "Consultant" });
      await loadClinics();
    } catch {
      setModalError("Network error while associating clinician.");
    } finally {
      setMutatingModal(false);
    }
  };

  const handleToggleAssociation = async (associationId, nextActive) => {
    if (!detailTarget?.careClinic?.id) return;
    setMutatingModal(true);
    setModalError("");
    setModalNotice("");
    try {
      const res = await fetch(
        `/api/superadmin/care-network/clinics/${detailTarget.careClinic.id}/associations`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ associationId, isActive: nextActive }),
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setModalError(json.message || "Unable to update association.");
        return;
      }
      setModalNotice(nextActive ? "Clinician association activated." : "Clinician association deactivated.");
      await loadClinics();
    } catch {
      setModalError("Network error while updating association.");
    } finally {
      setMutatingModal(false);
    }
  };

  const handleAssignService = async (e) => {
    e.preventDefault();
    if (!detailTarget?.careClinic?.id) return;
    setMutatingModal(true);
    setModalError("");
    setModalNotice("");
    try {
      const stdPaise = Math.round(Number(serviceForm.standardFeeRupees) * 100);
      const memPaise = Math.round(Number(serviceForm.memberFeeRupees) * 100);
      const res = await fetch(
        `/api/superadmin/care-network/clinics/${detailTarget.careClinic.id}/services`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clinicianId: serviceForm.clinicianId,
            serviceId: serviceForm.serviceId,
            standardFeePaise: stdPaise,
            memberFeePaise: memPaise,
            currency: serviceForm.currency || "INR",
            supportsOnline: serviceForm.supportsOnline,
            supportsInPerson: serviceForm.supportsInPerson,
          }),
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setModalError(json.message || "Unable to assign consultation service.");
        return;
      }
      setModalNotice("Consultation service assigned.");
      setServiceForm((prev) => ({ ...prev, serviceId: "", standardFeeRupees: "", memberFeeRupees: "" }));
      await loadClinics();
    } catch {
      setModalError("Network error while assigning consultation service.");
    } finally {
      setMutatingModal(false);
    }
  };

  const handleToggleServiceAssignment = async (assignmentId, nextActive) => {
    if (!detailTarget?.careClinic?.id) return;
    setMutatingModal(true);
    setModalError("");
    setModalNotice("");
    try {
      const res = await fetch(
        `/api/superadmin/care-network/clinics/${detailTarget.careClinic.id}/services`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ assignmentId, isActive: nextActive }),
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setModalError(json.message || "Unable to update service assignment.");
        return;
      }
      setModalNotice(nextActive ? "Service assignment activated." : "Service assignment deactivated.");
      await loadClinics();
    } catch {
      setModalError("Network error while updating service assignment.");
    } finally {
      setMutatingModal(false);
    }
  };

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return clinics.filter((c) => {
      if (filter === "linked" && !c.linked) return false;
      if (filter === "not_linked" && c.linked) return false;
      if (filter === "inactive" && !c.isInactive) return false;

      if (!q) return true;
      return (
        c.name?.toLowerCase().includes(q) ||
        c.clinicId?.toLowerCase().includes(q) ||
        c.ownerName?.toLowerCase().includes(q) ||
        c.careClinic?.city?.toLowerCase().includes(q)
      );
    });
  }, [clinics, filter, searchQuery]);

  const openLinkModal = (clinic) => {
    setEditTarget(null);
    setLinkTarget(clinic);
    setNotice("");
    setError("");
    setForm({
      name: clinic.name || "",
      city: "",
      state: "",
      country: "IN",
      postalCode: "",
      addressLine: "",
      mapUrl: "",
      checkinInstructions: "",
      timezone: "Asia/Kolkata",
      verificationStatus: "verified",
      isPublished: true,
    });
  };

  const openEditModal = (clinic) => {
    const cc = clinic.careClinic;
    if (!cc) return;
    setLinkTarget(null);
    setEditTarget(clinic);
    setNotice("");
    setError("");
    setForm({
      name: cc.name || clinic.name || "",
      city: cc.city || "",
      state: cc.state || "",
      country: cc.country || "IN",
      postalCode: cc.postalCode || "",
      addressLine: cc.addressLine || "",
      mapUrl: cc.mapUrl || "",
      checkinInstructions: cc.checkinInstructions || "",
      timezone: cc.timezone || "Asia/Kolkata",
      verificationStatus: cc.verificationStatus || "pending_verification",
      isPublished: Boolean(cc.isPublished),
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const isLinking = Boolean(linkTarget);
      const url = isLinking
        ? "/api/superadmin/care-network/clinics"
        : `/api/superadmin/care-network/clinics/${editTarget.careClinic.id}`;
      const method = isLinking ? "POST" : "PATCH";
      const payload = isLinking
        ? {
            legacyClinicId: linkTarget.clinicId,
            ...form,
          }
        : form;

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setError(json.message || "Unable to save Care Network profile.");
        return;
      }

      setNotice(
        isLinking
          ? `Linked "${linkTarget.name}" (${linkTarget.clinicId}) to Care Network.`
          : `Updated Care Network profile for "${editTarget.name}".`
      );
      setLinkTarget(null);
      setEditTarget(null);
      await loadClinics();
    } catch {
      setError("Network error while saving Care Network profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublished = async (clinic) => {
    const cc = clinic.careClinic;
    if (!cc) return;
    setError("");
    setNotice("");
    const nextPublished = !cc.isPublished;
    try {
      const res = await fetch(`/api/superadmin/care-network/clinics/${cc.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isPublished: nextPublished,
          verificationStatus: nextPublished ? "verified" : cc.verificationStatus,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setError(json.message || "Unable to update Care Network listing status.");
        return;
      }
      setNotice(
        nextPublished
          ? `Activated Care Network listing for "${clinic.name}".`
          : `Deactivated Care Network listing for "${clinic.name}".`
      );
      await loadClinics();
    } catch {
      setError("Network error while updating Care Network listing status.");
    }
  };

  return (
    <SuperadminShell
      title="Care Network — Clinic Management"
      subtitle="Link existing SORA clinics to Care Network profiles, verify consultation locations, and manage active listings."
    >
      {careUnavailable && (
        <div
          style={{
            marginBottom: "1rem",
            padding: "0.9rem 1.15rem",
            borderRadius: "12px",
            background: "#fffbeb",
            border: "1px solid #fde68a",
            color: "#92400e",
            display: "flex",
            alignItems: "center",
            gap: "0.55rem",
            fontSize: "0.9rem",
          }}
        >
          <AlertCircle size={18} />
          <span>
            Phase 10 Care Network tables (`care_clinics`) are not yet migrated in this environment. Existing
            `clinic_registry` accounts are shown below; linking will be enabled once the Phase 10 migration is applied.
          </span>
        </div>
      )}

      {notice && (
        <div
          style={{
            marginBottom: "1rem",
            padding: "0.85rem 1.15rem",
            borderRadius: "12px",
            background: "#eef5f1",
            border: "1px solid #c7ddd0",
            color: "#2d4c3b",
            fontSize: "0.9rem",
          }}
        >
          {notice}
        </div>
      )}

      {error && <ErrorState message={error} onRetry={loadClinics} />}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: "1rem",
          marginBottom: "1.5rem",
        }}
      >
        <StatCard label="All Clinics" value={summary.total} icon={Building2} />
        <StatCard label="Linked to Care Network" value={summary.linked} icon={Link2} />
        <StatCard label="Not Linked" value={summary.notLinked} icon={AlertCircle} />
        <StatCard label="Inactive / Unpublished" value={summary.inactive} icon={Power} />
      </div>

      <SearchAndFilters
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search by clinic name, clinic ID, owner, or city..."
        filters={FILTERS}
        activeFilter={filter}
        onFilterChange={setFilter}
      />

      {loading ? (
        <LoadingState message="Loading clinic directory..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No matching clinics"
          description="Try clearing your search query or switching filters."
        />
      ) : (
        <div
          style={{
            background: "#ffffff",
            borderRadius: "16px",
            border: "1px solid #e6ddd3",
            overflow: "hidden",
          }}
        >
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.9rem" }}>
              <thead>
                <tr style={{ background: "#faf7f2", borderBottom: "1px solid #e6ddd3", textAlign: "left" }}>
                  <th style={{ padding: "0.9rem 1rem" }}>Clinic &amp; Contact</th>
                  <th style={{ padding: "0.9rem 1rem" }}>Clinic ID</th>
                  <th style={{ padding: "0.9rem 1rem" }}>Care Network Status</th>
                  <th style={{ padding: "0.9rem 1rem" }}>Clinicians</th>
                  <th style={{ padding: "0.9rem 1rem" }}>Account Status</th>
                  <th style={{ padding: "0.9rem 1rem", textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((clinic) => (
                  <tr key={clinic.clinicId} style={{ borderBottom: "1px solid #f1ebe3" }}>
                    <td style={{ padding: "0.95rem 1rem" }}>
                      <div style={{ fontWeight: 600, color: "#242124" }}>{clinic.name}</div>
                      <div style={{ fontSize: "0.8rem", color: "#5c5658" }}>
                        {clinic.ownerName || "Owner"} • {clinic.notificationEmail || clinic.ownerEmail}
                      </div>
                      {clinic.careClinic && (
                        <div style={{ fontSize: "0.78rem", color: "#7d7678", marginTop: "0.2rem" }}>
                          {clinic.careClinic.city}
                          {clinic.careClinic.state ? `, ${clinic.careClinic.state}` : ""} • {clinic.careClinic.timezone}
                        </div>
                      )}
                    </td>
                    <td style={{ padding: "0.95rem 1rem", fontFamily: "monospace", fontSize: "0.82rem" }}>
                      {clinic.clinicId}
                    </td>
                    <td style={{ padding: "0.95rem 1rem" }}>
                      {clinic.linked ? (
                        <div>
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "0.3rem",
                              padding: "0.25rem 0.65rem",
                              borderRadius: "999px",
                              fontSize: "0.78rem",
                              fontWeight: 600,
                              background: clinic.careClinic.isPublished ? "#eef5f1" : "#fffbeb",
                              color: clinic.careClinic.isPublished ? "#3f5b4c" : "#b45309",
                            }}
                          >
                            <CheckCircle2 size={13} />
                            {clinic.careClinic.isPublished ? "Linked & Published" : "Linked (Inactive)"}
                          </span>
                          <div style={{ fontSize: "0.75rem", color: "#7d7678", marginTop: "0.25rem" }}>
                            Verification: {clinic.careClinic.verificationStatus}
                          </div>
                        </div>
                      ) : (
                        <span
                          style={{
                            display: "inline-block",
                            padding: "0.25rem 0.65rem",
                            borderRadius: "999px",
                            fontSize: "0.78rem",
                            fontWeight: 600,
                            background: "#f3f4f6",
                            color: "#4b5563",
                          }}
                        >
                          Not Linked
                        </span>
                      )}
                    </td>
                    <td style={{ padding: "0.95rem 1rem" }}>
                      <div style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", fontWeight: 600 }}>
                        <Users size={15} style={{ color: "#5c5658" }} />
                        {clinic.associatedClinicianCount}
                      </div>
                    </td>
                    <td style={{ padding: "0.95rem 1rem", textTransform: "capitalize" }}>{clinic.status}</td>
                    <td style={{ padding: "0.95rem 1rem", textAlign: "right" }}>
                      {!clinic.linked ? (
                        <button
                          type="button"
                          disabled={careUnavailable}
                          onClick={() => openLinkModal(clinic)}
                          style={{
                            padding: "0.45rem 0.85rem",
                            borderRadius: "8px",
                            border: "1px solid #b85d6f",
                            background: "#b85d6f",
                            color: "#ffffff",
                            fontSize: "0.82rem",
                            fontWeight: 600,
                            cursor: careUnavailable ? "not-allowed" : "pointer",
                            opacity: careUnavailable ? 0.55 : 1,
                          }}
                        >
                          Create Care Network Profile
                        </button>
                      ) : (
                        <div style={{ display: "inline-flex", flexWrap: "wrap", gap: "0.45rem", justifyContent: "flex-end" }}>
                          <button
                            type="button"
                            onClick={() => openEditModal(clinic)}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "0.3rem",
                              padding: "0.4rem 0.7rem",
                              borderRadius: "8px",
                              border: "1px solid #d5cbc0",
                              background: "#ffffff",
                              color: "#242124",
                              fontSize: "0.8rem",
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            <Edit3 size={13} /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => openDetailModal(clinic)}
                            style={{
                              padding: "0.4rem 0.7rem",
                              borderRadius: "8px",
                              border: "1px solid #d5cbc0",
                              background: "#faf7f2",
                              color: "#242124",
                              fontSize: "0.8rem",
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            Clinicians &amp; Services
                          </button>
                          <button
                            type="button"
                            onClick={() => handleTogglePublished(clinic)}
                            style={{
                              padding: "0.4rem 0.7rem",
                              borderRadius: "8px",
                              border: "1px solid #e6ddd3",
                              background: clinic.careClinic.isPublished ? "#fef2f2" : "#eef5f1",
                              color: clinic.careClinic.isPublished ? "#991b1b" : "#3f5b4c",
                              fontSize: "0.8rem",
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            {clinic.careClinic.isPublished ? "Deactivate" : "Activate"}
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Care Network Profile Modal */}
      {(linkTarget || editTarget) && (
        <FormDialog
          open
          title={
            linkTarget
              ? `Link "${linkTarget.name}" to Care Network`
              : `Edit Care Network Profile — ${editTarget.name}`
          }
          onClose={() => {
            setLinkTarget(null);
            setEditTarget(null);
          }}
        >
          <form onSubmit={handleSubmit} style={{ display: "grid", gap: "0.9rem" }}>
            <div
              style={{
                padding: "0.75rem 0.9rem",
                borderRadius: "10px",
                background: "#faf7f2",
                border: "1px solid #e6ddd3",
                fontSize: "0.83rem",
                color: "#5c5658",
              }}
            >
              <strong>Linked Clinic Registry ID:</strong>{" "}
              <code>{linkTarget ? linkTarget.clinicId : editTarget.clinicId}</code>
              <div>
                <strong>Owner / Contact:</strong>{" "}
                {(linkTarget || editTarget).ownerName || "—"} ({(linkTarget || editTarget).ownerEmail || "—"})
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
              <label style={{ display: "grid", gap: "0.3rem", fontSize: "0.84rem", fontWeight: 600 }}>
                Care Clinic Display Name
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  style={{ padding: "0.55rem 0.7rem", borderRadius: "8px", border: "1px solid #cfc3b6" }}
                />
              </label>

              <label style={{ display: "grid", gap: "0.3rem", fontSize: "0.84rem", fontWeight: 600 }}>
                Timezone (IANA)
                <input
                  type="text"
                  required
                  value={form.timezone}
                  onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                  style={{ padding: "0.55rem 0.7rem", borderRadius: "8px", border: "1px solid #cfc3b6" }}
                />
              </label>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 100px", gap: "0.75rem" }}>
              <label style={{ display: "grid", gap: "0.3rem", fontSize: "0.84rem", fontWeight: 600 }}>
                City
                <input
                  type="text"
                  required
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="Bengaluru"
                  style={{ padding: "0.55rem 0.7rem", borderRadius: "8px", border: "1px solid #cfc3b6" }}
                />
              </label>

              <label style={{ display: "grid", gap: "0.3rem", fontSize: "0.84rem", fontWeight: 600 }}>
                State
                <input
                  type="text"
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                  placeholder="Karnataka"
                  style={{ padding: "0.55rem 0.7rem", borderRadius: "8px", border: "1px solid #cfc3b6" }}
                />
              </label>

              <label style={{ display: "grid", gap: "0.3rem", fontSize: "0.84rem", fontWeight: 600 }}>
                Country
                <input
                  type="text"
                  required
                  maxLength={2}
                  value={form.country}
                  onChange={(e) => setForm({ ...form, country: e.target.value.toUpperCase() })}
                  style={{ padding: "0.55rem 0.7rem", borderRadius: "8px", border: "1px solid #cfc3b6" }}
                />
              </label>
            </div>

            <label style={{ display: "grid", gap: "0.3rem", fontSize: "0.84rem", fontWeight: 600 }}>
              Consultation Location / Street Address
              <input
                type="text"
                required
                value={form.addressLine}
                onChange={(e) => setForm({ ...form, addressLine: e.target.value })}
                placeholder="100 Feet Road, Indiranagar"
                style={{ padding: "0.55rem 0.7rem", borderRadius: "8px", border: "1px solid #cfc3b6" }}
              />
            </label>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
              <label style={{ display: "grid", gap: "0.3rem", fontSize: "0.84rem", fontWeight: 600 }}>
                Verification Status
                <select
                  value={form.verificationStatus}
                  onChange={(e) => {
                    const nextStatus = e.target.value;
                    setForm({
                      ...form,
                      verificationStatus: nextStatus,
                      isPublished: nextStatus === "verified" ? form.isPublished : false,
                    });
                  }}
                  style={{ padding: "0.55rem 0.7rem", borderRadius: "8px", border: "1px solid #cfc3b6" }}
                >
                  <option value="verified">Verified</option>
                  <option value="pending_verification">Pending Verification</option>
                  <option value="draft">Draft</option>
                  <option value="suspended">Suspended</option>
                  <option value="archived">Archived</option>
                </select>
              </label>

              <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.86rem", fontWeight: 600, paddingTop: "1.4rem" }}>
                <input
                  type="checkbox"
                  checked={form.isPublished}
                  disabled={form.verificationStatus !== "verified"}
                  onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
                />
                Publish on Care Network
              </label>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.65rem", marginTop: "0.5rem" }}>
              <button
                type="button"
                onClick={() => {
                  setLinkTarget(null);
                  setEditTarget(null);
                }}
                style={{
                  padding: "0.55rem 1rem",
                  borderRadius: "8px",
                  border: "1px solid #d5cbc0",
                  background: "#ffffff",
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                style={{
                  padding: "0.55rem 1.15rem",
                  borderRadius: "8px",
                  border: "none",
                  background: "#b85d6f",
                  color: "#ffffff",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {saving
                  ? "Saving..."
                  : linkTarget
                    ? "Create Care Network Profile"
                    : "Save Profile Changes"}
              </button>
            </div>
          </form>
        </FormDialog>
      )}

      {/* Clinicians & Services Management Modal */}
      {detailTarget && (
        <FormDialog
          open
          title={`${detailTarget.name} — Clinicians & Services`}
          onClose={() => setDetailTargetId(null)}
        >
          <div style={{ display: "grid", gap: "1.15rem", fontSize: "0.88rem" }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "0.5rem",
                padding: "0.75rem",
                borderRadius: "10px",
                background: "#faf7f2",
                border: "1px solid #e6ddd3",
              }}
            >
              <span>
                <strong>Bookings recorded:</strong> {detailTarget.bookingCount || 0}
              </span>
              <Link
                href="/clinic/clinicians"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.35rem",
                  color: "#b85d6f",
                  fontWeight: 600,
                  textDecoration: "none",
                }}
              >
                <Calendar size={14} /> Open Clinician Availability Portal
              </Link>
            </div>

            {modalError && (
              <div style={{ padding: "0.65rem 0.85rem", borderRadius: "8px", background: "#fef2f2", color: "#991b1b" }}>
                {modalError}
              </div>
            )}
            {modalNotice && (
              <div style={{ padding: "0.65rem 0.85rem", borderRadius: "8px", background: "#eef5f1", color: "#2d4c3b" }}>
                {modalNotice}
              </div>
            )}

            {/* Existing Associated Clinicians */}
            <div>
              <h4 style={{ margin: "0 0 0.5rem 0" }}>
                Associated Clinicians ({detailTarget.associatedClinicianCount})
              </h4>
              {detailTarget.associatedClinicians.length === 0 ? (
                <p style={{ margin: 0, color: "#5c5658" }}>No clinicians associated with this clinic yet.</p>
              ) : (
                <div style={{ display: "grid", gap: "0.45rem" }}>
                  {detailTarget.associatedClinicians.map((c) => {
                    const accInfo = accountByClinicianId.get(c.id);
                    const accLabel =
                      accInfo?.accountStatus === "active"
                        ? "Active"
                        : accInfo?.accountStatus === "pending"
                          ? "Invitation Pending"
                          : accInfo?.accountStatus === "suspended"
                            ? "Suspended"
                            : "Not Created";
                    return (
                    <div
                      key={c.associationId}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "0.5rem",
                        padding: "0.6rem 0.75rem",
                        borderRadius: "8px",
                        border: "1px solid #e6ddd3",
                        background: c.isActive ? "#ffffff" : "#f9fafb",
                      }}
                    >
                      <div>
                        <strong>{c.displayName}</strong> — {c.specialization}
                        <div style={{ fontSize: "0.78rem", color: "#5c5658" }}>
                          Verification: {c.verificationStatus} • Account: <strong>{accLabel}</strong>
                          {accInfo?.maskedEmail ? ` (${accInfo.maskedEmail})` : ""} • Role: {c.roleLabel} • Availability rules:{" "}
                          {c.availabilityRuleCount ?? 0}
                          {!c.isActive ? " • Inactive" : ""}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={mutatingModal}
                        onClick={() => handleToggleAssociation(c.associationId, !c.isActive)}
                        style={{
                          padding: "0.35rem 0.65rem",
                          borderRadius: "6px",
                          border: "1px solid #d5cbc0",
                          background: c.isActive ? "#fef2f2" : "#eef5f1",
                          color: c.isActive ? "#991b1b" : "#2d4c3b",
                          fontSize: "0.78rem",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        {c.isActive ? "Deactivate" : "Reactivate"}
                      </button>
                    </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Associate Existing Verified Clinician */}
            <form
              onSubmit={handleAssociateClinician}
              style={{
                padding: "0.85rem",
                borderRadius: "10px",
                background: "#faf7f2",
                border: "1px solid #e6ddd3",
                display: "grid",
                gap: "0.65rem",
              }}
            >
              <h4 style={{ margin: 0 }}>Associate Existing Clinician</h4>
              {clinicianCatalog.length === 0 ? (
                <p style={{ margin: 0, fontSize: "0.82rem", color: "#5c5658" }}>
                  No clinician profiles exist in the Care Network yet.
                </p>
              ) : (
                <>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 160px", gap: "0.6rem" }}>
                    <select
                      required
                      value={assocForm.clinicianId}
                      onChange={(e) => setAssocForm({ ...assocForm, clinicianId: e.target.value })}
                      style={{ padding: "0.5rem", borderRadius: "8px", border: "1px solid #cfc3b6" }}
                    >
                      <option value="">Select verified clinician...</option>
                      {clinicianCatalog.map((c) => (
                        <option
                          key={c.id}
                          value={c.id}
                          disabled={c.verificationStatus !== "verified"}
                        >
                          {c.displayName} — {c.specialization} ({c.verificationStatus})
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={assocForm.roleLabel}
                      onChange={(e) => setAssocForm({ ...assocForm, roleLabel: e.target.value })}
                      placeholder="Role (e.g. Consultant)"
                      style={{ padding: "0.5rem", borderRadius: "8px", border: "1px solid #cfc3b6" }}
                    />
                  </div>
                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <button
                      type="submit"
                      disabled={mutatingModal || !assocForm.clinicianId}
                      style={{
                        padding: "0.45rem 0.9rem",
                        borderRadius: "8px",
                        border: "none",
                        background: "#b85d6f",
                        color: "#ffffff",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      Associate Clinician
                    </button>
                  </div>
                </>
              )}
            </form>

            {/* Existing Service Assignments */}
            <div>
              <h4 style={{ margin: "0 0 0.5rem 0" }}>
                Assigned Consultation Services ({detailTarget.assignedServices.length})
              </h4>
              {(detailTarget.serviceAssignments || []).length === 0 ? (
                <p style={{ margin: 0, color: "#5c5658" }}>No consultation services assigned yet.</p>
              ) : (
                <div style={{ display: "grid", gap: "0.45rem" }}>
                  {detailTarget.serviceAssignments.map((a) => (
                    <div
                      key={a.assignmentId}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "0.5rem",
                        padding: "0.6rem 0.75rem",
                        borderRadius: "8px",
                        border: "1px solid #e6ddd3",
                        background: a.isActive ? "#ffffff" : "#f9fafb",
                      }}
                    >
                      <div>
                        <strong>{a.serviceName}</strong> — {a.clinicianName}
                        <div style={{ fontSize: "0.78rem", color: "#5c5658" }}>
                          {a.currency} {(a.standardFeePaise / 100).toFixed(0)} (SORA+: {a.currency}{" "}
                          {(a.memberFeePaise / 100).toFixed(0)}) •{" "}
                          {[a.supportsOnline && "Online", a.supportsInPerson && "In-Person"]
                            .filter(Boolean)
                            .join(" / ")}
                          {!a.isActive ? " • Inactive" : ""}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={mutatingModal}
                        onClick={() => handleToggleServiceAssignment(a.assignmentId, !a.isActive)}
                        style={{
                          padding: "0.35rem 0.65rem",
                          borderRadius: "6px",
                          border: "1px solid #d5cbc0",
                          background: a.isActive ? "#fef2f2" : "#eef5f1",
                          color: a.isActive ? "#991b1b" : "#2d4c3b",
                          fontSize: "0.78rem",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        {a.isActive ? "Deactivate" : "Reactivate"}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Assign Consultation Services */}
            <form
              onSubmit={handleAssignService}
              style={{
                padding: "0.85rem",
                borderRadius: "10px",
                background: "#faf7f2",
                border: "1px solid #e6ddd3",
                display: "grid",
                gap: "0.65rem",
              }}
            >
              <h4 style={{ margin: 0 }}>Assign Consultation Services</h4>
              {detailTarget.associatedClinicians.filter((c) => c.isActive && c.verificationStatus === "verified")
                .length === 0 || serviceCatalog.length === 0 ? (
                <p style={{ margin: 0, fontSize: "0.82rem", color: "#5c5658" }}>
                  Associate at least one verified clinician and ensure active consultation services exist before
                  assigning services.
                </p>
              ) : (
                <>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.6rem" }}>
                    <select
                      required
                      value={serviceForm.clinicianId}
                      onChange={(e) => setServiceForm({ ...serviceForm, clinicianId: e.target.value })}
                      style={{ padding: "0.5rem", borderRadius: "8px", border: "1px solid #cfc3b6" }}
                    >
                      <option value="">Select associated clinician...</option>
                      {detailTarget.associatedClinicians
                        .filter((c) => c.isActive && c.verificationStatus === "verified")
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.displayName}
                          </option>
                        ))}
                    </select>
                    <select
                      required
                      value={serviceForm.serviceId}
                      onChange={(e) => {
                        const svc = serviceCatalog.find((s) => s.id === e.target.value);
                        setServiceForm({
                          ...serviceForm,
                          serviceId: e.target.value,
                          standardFeeRupees: svc ? String(svc.defaultStandardFeePaise / 100) : "",
                          memberFeeRupees: svc ? String(svc.defaultMemberFeePaise / 100) : "",
                          currency: svc?.currency || "INR",
                          supportsOnline: svc ? svc.supportsOnline : true,
                          supportsInPerson: svc ? svc.supportsInPerson : true,
                        });
                      }}
                      style={{ padding: "0.5rem", borderRadius: "8px", border: "1px solid #cfc3b6" }}
                    >
                      <option value="">Select consultation service...</option>
                      {serviceCatalog.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.durationMinutes} mins)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 90px", gap: "0.6rem" }}>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      required
                      value={serviceForm.standardFeeRupees}
                      onChange={(e) => setServiceForm({ ...serviceForm, standardFeeRupees: e.target.value })}
                      placeholder="Standard fee (₹)"
                      style={{ padding: "0.5rem", borderRadius: "8px", border: "1px solid #cfc3b6" }}
                    />
                    <input
                      type="number"
                      min="0"
                      step="1"
                      required
                      value={serviceForm.memberFeeRupees}
                      onChange={(e) => setServiceForm({ ...serviceForm, memberFeeRupees: e.target.value })}
                      placeholder="SORA+ fee (₹)"
                      style={{ padding: "0.5rem", borderRadius: "8px", border: "1px solid #cfc3b6" }}
                    />
                    <input
                      type="text"
                      maxLength={3}
                      required
                      value={serviceForm.currency}
                      onChange={(e) => setServiceForm({ ...serviceForm, currency: e.target.value.toUpperCase() })}
                      style={{ padding: "0.5rem", borderRadius: "8px", border: "1px solid #cfc3b6" }}
                    />
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
                    <div style={{ display: "flex", gap: "1rem", fontSize: "0.82rem" }}>
                      <label style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                        <input
                          type="checkbox"
                          checked={serviceForm.supportsOnline}
                          onChange={(e) => setServiceForm({ ...serviceForm, supportsOnline: e.target.checked })}
                        />
                        Online
                      </label>
                      <label style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                        <input
                          type="checkbox"
                          checked={serviceForm.supportsInPerson}
                          onChange={(e) => setServiceForm({ ...serviceForm, supportsInPerson: e.target.checked })}
                        />
                        In-Person
                      </label>
                    </div>
                    <button
                      type="submit"
                      disabled={mutatingModal || !serviceForm.clinicianId || !serviceForm.serviceId}
                      style={{
                        padding: "0.45rem 0.9rem",
                        borderRadius: "8px",
                        border: "none",
                        background: "#b85d6f",
                        color: "#ffffff",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      Assign Service
                    </button>
                  </div>
                </>
              )}
            </form>
          </div>
        </FormDialog>
      )}

      {/* Clinician Accounts Section */}
      {!careUnavailable && (
        <section
          aria-label="Clinician Accounts"
          style={{
            marginTop: "2rem",
            background: "#ffffff",
            borderRadius: "16px",
            border: "1px solid #e6ddd3",
            overflow: "hidden",
          }}
        >
          <div style={{ padding: "1rem 1.25rem", borderBottom: "1px solid #e6ddd3", background: "#faf7f2" }}>
            <h2 style={{ margin: 0, fontSize: "1.05rem", color: "#242124" }}>Clinician Accounts</h2>
            <p style={{ margin: "0.2rem 0 0 0", fontSize: "0.82rem", color: "#5c5658" }}>
              Provision secure Supabase Auth logins for verified clinicians so they can set a password and manage availability.
            </p>
          </div>

          {clinicianAccounts.length === 0 ? (
            <div style={{ padding: "1.5rem", fontSize: "0.88rem", color: "#5c5658" }}>
              No clinician profiles found yet.
            </div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.88rem" }}>
                <thead>
                  <tr style={{ background: "#faf7f2", borderBottom: "1px solid #e6ddd3", textAlign: "left" }}>
                    <th style={{ padding: "0.8rem 1rem" }}>Clinician</th>
                    <th style={{ padding: "0.8rem 1rem" }}>Verification</th>
                    <th style={{ padding: "0.8rem 1rem" }}>Account Status</th>
                    <th style={{ padding: "0.8rem 1rem" }}>Login Email</th>
                    <th style={{ padding: "0.8rem 1rem" }}>Last Login</th>
                    <th style={{ padding: "0.8rem 1rem", textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {clinicianAccounts.map((acc) => {
                    const busy = accountActionId === acc.clinicianId;
                    const isVerified = acc.verificationStatus === "verified";
                    const statusLabel =
                      acc.accountStatus === "active"
                        ? "Active"
                        : acc.accountStatus === "pending"
                          ? "Invitation Pending"
                          : acc.accountStatus === "suspended"
                            ? "Suspended"
                            : "Not Created";
                    return (
                      <tr key={acc.clinicianId} style={{ borderBottom: "1px solid #f1ebe3" }}>
                        <td style={{ padding: "0.85rem 1rem" }}>
                          <div style={{ fontWeight: 600 }}>{acc.displayName}</div>
                          <div style={{ fontSize: "0.78rem", color: "#5c5658" }}>{acc.specialization}</div>
                        </td>
                        <td style={{ padding: "0.85rem 1rem", textTransform: "capitalize" }}>
                          {acc.verificationStatus.replace(/_/g, " ")}
                        </td>
                        <td style={{ padding: "0.85rem 1rem" }}>
                          <span
                            style={{
                              padding: "0.2rem 0.6rem",
                              borderRadius: "999px",
                              fontSize: "0.76rem",
                              fontWeight: 600,
                              background:
                                acc.accountStatus === "active"
                                  ? "#eef5f1"
                                  : acc.accountStatus === "pending"
                                    ? "#fffbeb"
                                    : acc.accountStatus === "suspended"
                                      ? "#fef2f2"
                                      : "#f3f4f6",
                              color:
                                acc.accountStatus === "active"
                                  ? "#2d4c3b"
                                  : acc.accountStatus === "pending"
                                    ? "#b45309"
                                    : acc.accountStatus === "suspended"
                                      ? "#991b1b"
                                      : "#4b5563",
                            }}
                          >
                            {statusLabel}
                          </span>
                        </td>
                        <td style={{ padding: "0.85rem 1rem", fontFamily: "monospace", fontSize: "0.8rem" }}>
                          {acc.maskedEmail || "—"}
                        </td>
                        <td style={{ padding: "0.85rem 1rem", fontSize: "0.8rem", color: "#5c5658" }}>
                          {acc.lastLoginAt ? new Date(acc.lastLoginAt).toLocaleString() : "—"}
                        </td>
                        <td style={{ padding: "0.85rem 1rem", textAlign: "right" }}>
                          <div style={{ display: "inline-flex", flexWrap: "wrap", gap: "0.4rem", justifyContent: "flex-end" }}>
                            {acc.accountStatus === "not_created" && isVerified && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  setProvisionTarget(acc);
                                  setProvisionEmail("");
                                  setProvisionError("");
                                }}
                                style={{
                                  padding: "0.35rem 0.7rem",
                                  borderRadius: "7px",
                                  border: "none",
                                  background: "#b85d6f",
                                  color: "#ffffff",
                                  fontSize: "0.78rem",
                                  fontWeight: 600,
                                  cursor: "pointer",
                                }}
                              >
                                Create Account
                              </button>
                            )}
                            {acc.accountStatus === "pending" && isVerified && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleClinicianAccountAction(acc.clinicianId, "resend_invite")}
                                style={{
                                  padding: "0.35rem 0.7rem",
                                  borderRadius: "7px",
                                  border: "1px solid #d5cbc0",
                                  background: "#faf7f2",
                                  fontSize: "0.78rem",
                                  fontWeight: 600,
                                  cursor: "pointer",
                                }}
                              >
                                Resend Invitation
                              </button>
                            )}
                            {acc.accountStatus === "active" && isVerified && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleClinicianAccountAction(acc.clinicianId, "reset_password")}
                                style={{
                                  padding: "0.35rem 0.7rem",
                                  borderRadius: "7px",
                                  border: "1px solid #d5cbc0",
                                  background: "#ffffff",
                                  fontSize: "0.78rem",
                                  fontWeight: 600,
                                  cursor: "pointer",
                                }}
                              >
                                Reset Password
                              </button>
                            )}
                            {(acc.accountStatus === "active" || acc.accountStatus === "pending") && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleClinicianAccountAction(acc.clinicianId, "suspend")}
                                style={{
                                  padding: "0.35rem 0.7rem",
                                  borderRadius: "7px",
                                  border: "1px solid #fecaca",
                                  background: "#fef2f2",
                                  color: "#991b1b",
                                  fontSize: "0.78rem",
                                  fontWeight: 600,
                                  cursor: "pointer",
                                }}
                              >
                                Suspend Account
                              </button>
                            )}
                            {acc.accountStatus === "suspended" && isVerified && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleClinicianAccountAction(acc.clinicianId, "reactivate")}
                                style={{
                                  padding: "0.35rem 0.7rem",
                                  borderRadius: "7px",
                                  border: "1px solid #c7ddd0",
                                  background: "#eef5f1",
                                  color: "#2d4c3b",
                                  fontSize: "0.78rem",
                                  fontWeight: 600,
                                  cursor: "pointer",
                                }}
                              >
                                Reactivate Account
                              </button>
                            )}
                            {!isVerified && (
                              <span style={{ fontSize: "0.76rem", color: "#7d7678" }}>Verify clinician first</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Provision Clinician Account Modal */}
      {provisionTarget && (
        <FormDialog
          open
          title={`Create Portal Account — ${provisionTarget.displayName}`}
          onClose={() => setProvisionTarget(null)}
        >
          <form onSubmit={handleProvisionAccount} style={{ display: "grid", gap: "0.9rem" }}>
            {provisionError && (
              <div style={{ padding: "0.65rem 0.85rem", borderRadius: "8px", background: "#fef2f2", color: "#991b1b", fontSize: "0.84rem" }}>
                {provisionError}
              </div>
            )}
            <p style={{ margin: 0, fontSize: "0.85rem", color: "#5c5658", lineHeight: 1.5 }}>
              Enter the verified clinician&apos;s private login email. A secure one-time password setup link will be emailed directly and never displayed in the portal.
            </p>
            <label style={{ display: "grid", gap: "0.3rem", fontSize: "0.84rem", fontWeight: 600 }}>
              Clinician Private Login Email *
              <input
                type="email"
                required
                value={provisionEmail}
                onChange={(e) => setProvisionEmail(e.target.value)}
                placeholder="doctor@clinic.com"
                style={{ padding: "0.55rem 0.7rem", borderRadius: "8px", border: "1px solid #cfc3b6" }}
              />
            </label>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.6rem" }}>
              <button
                type="button"
                onClick={() => setProvisionTarget(null)}
                style={{ padding: "0.5rem 0.9rem", borderRadius: "8px", border: "1px solid #d5cbc0", background: "#ffffff", cursor: "pointer" }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={accountActionId === provisionTarget.clinicianId}
                style={{ padding: "0.5rem 1.05rem", borderRadius: "8px", border: "none", background: "#b85d6f", color: "#ffffff", fontWeight: 600, cursor: "pointer" }}
              >
                {accountActionId === provisionTarget.clinicianId ? "Provisioning..." : "Create & Send Invite"}
              </button>
            </div>
          </form>
        </FormDialog>
      )}
    </SuperadminShell>
  );
}
