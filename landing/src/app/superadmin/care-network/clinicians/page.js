"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, ShieldCheck, XCircle, CheckCircle2, FileText, Building2, AlertCircle } from "lucide-react";
import {
  EmptyState,
  ErrorState,
  FormDialog,
  LoadingState,
  SearchAndFilters,
  SuperadminShell,
} from "@/components/superadmin";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "pending_verification", label: "Pending Verification" },
  { id: "verified", label: "Verified" },
  { id: "rejected", label: "Rejected" },
  { id: "inactive", label: "Inactive" },
];

const EMPTY_CLINICIAN_FORM = {
  displayName: "",
  primaryCategoryId: "",
  qualifications: "",
  registrationCouncil: "",
  registrationNumber: "",
  registrationState: "",
  supportsOnline: true,
  supportsInPerson: true,
  yearsExperience: "",
  bio: "",
  languages: "English",
};

function getVerificationBadgeStyle(clinician) {
  if (clinician.verificationStatus === "verified") {
    return { label: "Verified", background: "#eef5f1", color: "#2d4c3b" };
  }
  if (clinician.isRejected) {
    return { label: "Rejected", background: "#fef2f2", color: "#991b1b" };
  }
  if (clinician.verificationStatus === "pending_verification") {
    return { label: "Pending Verification", background: "#fffbeb", color: "#b45309" };
  }
  return { label: clinician.verificationStatus || "Draft", background: "#f3f4f6", color: "#4b5563" };
}

export default function SuperadminCareNetworkCliniciansPage() {
  const [clinicians, setClinicians] = useState([]);
  const [categories, setCategories] = useState([]);
  const [careClinics, setCareClinics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_CLINICIAN_FORM);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState("");

  const [detailId, setDetailId] = useState(null);
  const [verifyNotes, setVerifyNotes] = useState("");
  const [assocClinicId, setAssocClinicId] = useState("");
  const [assocRoleLabel, setAssocRoleLabel] = useState("Consultant");
  const [modalError, setModalError] = useState("");
  const [modalNotice, setModalNotice] = useState("");
  const [mutatingModal, setMutatingModal] = useState(false);

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/superadmin/care-network/clinicians");
      const json = await res.json().catch(() => ({}));
      if (res.status === 503 || json.unavailable) {
        setUnavailable(true);
        setClinicians([]);
        return;
      }
      if (!res.ok || !json.success) {
        setError(json.message || "Unable to load clinician directory.");
        setClinicians([]);
        return;
      }
      setUnavailable(false);
      setClinicians(json.clinicians || []);
      setCategories(json.categories || []);
      setCareClinics(json.careClinics || []);
    } catch {
      setError("Network error while loading clinician directory.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      loadDirectory();
    });
  }, [loadDirectory]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return clinicians.filter((item) => {
      if (filter === "pending_verification" && item.verificationStatus !== "pending_verification") {
        return false;
      }
      if (filter === "verified" && item.verificationStatus !== "verified") {
        return false;
      }
      if (filter === "rejected" && !item.isRejected) {
        return false;
      }
      if (
        filter === "inactive" &&
        item.isPublished &&
        item.verificationStatus !== "archived" &&
        item.verificationStatus !== "suspended"
      ) {
        return false;
      }

      if (!q) return true;
      const haystack = [
        item.displayName,
        item.registrationNumber,
        item.specialization,
        item.designation,
        item.qualifications,
        item.registrationCouncil,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [clinicians, filter, searchQuery]);

  const detailTarget = useMemo(
    () => clinicians.find((c) => c.id === detailId) || null,
    [clinicians, detailId]
  );

  const handleCreateClinician = async (e) => {
    e.preventDefault();
    setFormError("");
    if (!form.supportsOnline && !form.supportsInPerson) {
      setFormError("Select at least one consultation mode (Online or In-Person).");
      return;
    }
    setCreating(true);
    try {
      const res = await fetch("/api/superadmin/care-network/clinicians", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          languages: form.languages
            .split(",")
            .map((l) => l.trim())
            .filter(Boolean),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setFormError(json.message || "Unable to create clinician profile.");
        return;
      }
      setNotice(
        `Created clinician profile for "${form.displayName}" with status Pending Verification.`
      );
      setCreateOpen(false);
      setForm(EMPTY_CLINICIAN_FORM);
      await loadDirectory();
    } catch {
      setFormError("Network error while creating clinician profile.");
    } finally {
      setCreating(false);
    }
  };

  const handleVerificationDecision = async (decision) => {
    if (!detailTarget) return;
    setModalError("");
    setModalNotice("");
    if (decision === "reject" && !verifyNotes.trim()) {
      setModalError("Please provide a reason before rejecting verification.");
      return;
    }
    setMutatingModal(true);
    try {
      const res = await fetch(`/api/superadmin/care-network/clinicians/${detailTarget.id}/verify`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          notes: verifyNotes.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setModalError(json.message || "Unable to update verification status.");
        return;
      }
      setModalNotice(
        decision === "approve"
          ? "Clinician credentials verified and profile published."
          : "Clinician verification rejected and excluded from discovery."
      );
      setVerifyNotes("");
      await loadDirectory();
    } catch {
      setModalError("Network error while reviewing verification.");
    } finally {
      setMutatingModal(false);
    }
  };

  const handleAssociateClinic = async (e) => {
    e.preventDefault();
    if (!detailTarget || !assocClinicId) return;
    setModalError("");
    setModalNotice("");
    setMutatingModal(true);
    try {
      const res = await fetch(`/api/superadmin/care-network/clinics/${assocClinicId}/associations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clinicianId: detailTarget.id,
          roleLabel: assocRoleLabel || "Consultant",
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setModalError(json.message || "Unable to associate clinician with clinic.");
        return;
      }
      setModalNotice("Clinician associated with clinic.");
      setAssocClinicId("");
      await loadDirectory();
    } catch {
      setModalError("Network error while associating clinician.");
    } finally {
      setMutatingModal(false);
    }
  };

  const handleToggleClinicAssociation = async (careClinicId, associationId, nextActive) => {
    setModalError("");
    setModalNotice("");
    setMutatingModal(true);
    try {
      const res = await fetch(`/api/superadmin/care-network/clinics/${careClinicId}/associations`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ associationId, isActive: nextActive }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setModalError(json.message || "Unable to update clinic association.");
        return;
      }
      setModalNotice(nextActive ? "Clinic association reactivated." : "Clinic association deactivated.");
      await loadDirectory();
    } catch {
      setModalError("Network error while updating clinic association.");
    } finally {
      setMutatingModal(false);
    }
  };

  const handleOpenDocument = async (docId) => {
    setModalError("");
    try {
      const res = await fetch(`/api/superadmin/care-network/clinicians/documents/${docId}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.signedUrl) {
        setModalError(json.message || "Unable to open verification document.");
        return;
      }
      window.open(json.signedUrl, "_blank", "noopener,noreferrer");
    } catch {
      setModalError("Unable to open verification document.");
    }
  };

  return (
    <SuperadminShell
      title="Care Network — Clinicians"
      subtitle="Onboard clinicians, review registration credentials, and manage clinic associations."
      actions={
        <button
          type="button"
          disabled={unavailable}
          onClick={() => {
            setForm(EMPTY_CLINICIAN_FORM);
            setFormError("");
            setCreateOpen(true);
          }}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.45rem",
            padding: "0.6rem 1.05rem",
            borderRadius: "10px",
            border: "none",
            background: "#b85d6f",
            color: "#ffffff",
            fontWeight: 600,
            fontSize: "0.88rem",
            cursor: unavailable ? "not-allowed" : "pointer",
            opacity: unavailable ? 0.55 : 1,
          }}
        >
          <Plus size={16} /> Add Clinician
        </button>
      }
    >
      {unavailable && (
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
          <span>Phase 10 Care Network tables are not yet migrated in this environment.</span>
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

      {error && <ErrorState message={error} onRetry={loadDirectory} />}

      <SearchAndFilters
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search by clinician name, registration number, or specialization..."
        filters={FILTERS}
        activeFilter={filter}
        onFilterChange={setFilter}
      />

      {loading ? (
        <LoadingState message="Loading clinician directory..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No clinicians found"
          description="Add a clinician profile to begin credential review and Care Network clinic association."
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
                  <th style={{ padding: "0.9rem 1rem" }}>Clinician Name</th>
                  <th style={{ padding: "0.9rem 1rem" }}>Specialization</th>
                  <th style={{ padding: "0.9rem 1rem" }}>Qualifications</th>
                  <th style={{ padding: "0.9rem 1rem" }}>Registration Number</th>
                  <th style={{ padding: "0.9rem 1rem" }}>Verification Status</th>
                  <th style={{ padding: "0.9rem 1rem" }}>Associated Clinics</th>
                  <th style={{ padding: "0.9rem 1rem" }}>Account Status</th>
                  <th style={{ padding: "0.9rem 1rem", textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((clinician) => {
                  const badge = getVerificationBadgeStyle(clinician);
                  return (
                    <tr key={clinician.id} style={{ borderBottom: "1px solid #f1ebe3" }}>
                      <td style={{ padding: "0.95rem 1rem" }}>
                        <div style={{ fontWeight: 600, color: "#242124" }}>{clinician.displayName}</div>
                        <div style={{ fontSize: "0.78rem", color: "#5c5658" }}>
                          {[clinician.supportsOnline && "Online", clinician.supportsInPerson && "In-Person"]
                            .filter(Boolean)
                            .join(" / ")}
                        </div>
                      </td>
                      <td style={{ padding: "0.95rem 1rem" }}>{clinician.specialization}</td>
                      <td style={{ padding: "0.95rem 1rem" }}>{clinician.qualifications || "—"}</td>
                      <td style={{ padding: "0.95rem 1rem", fontFamily: "monospace", fontSize: "0.82rem" }}>
                        <div>{clinician.registrationNumber || "—"}</div>
                        {clinician.registrationCouncil && (
                          <div style={{ fontFamily: "inherit", fontSize: "0.75rem", color: "#5c5658" }}>
                            {clinician.registrationCouncil}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: "0.95rem 1rem" }}>
                        <span
                          style={{
                            display: "inline-block",
                            padding: "0.25rem 0.65rem",
                            borderRadius: "999px",
                            fontSize: "0.78rem",
                            fontWeight: 600,
                            background: badge.background,
                            color: badge.color,
                          }}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td style={{ padding: "0.95rem 1rem" }}>
                        {clinician.associatedClinicCount === 0 ? (
                          <span style={{ color: "#7d7678", fontSize: "0.82rem" }}>None</span>
                        ) : (
                          <span>
                            {clinician.associatedClinics
                              .filter((c) => c.isActive)
                              .map((c) => c.name)
                              .join(", ")}
                          </span>
                        )}
                      </td>
                      <td style={{ padding: "0.95rem 1rem", textTransform: "capitalize", fontSize: "0.82rem" }}>
                        {clinician.accountStatus.replace(/_/g, " ")}
                      </td>
                      <td style={{ padding: "0.95rem 1rem", textAlign: "right" }}>
                        <button
                          type="button"
                          onClick={() => {
                            setDetailId(clinician.id);
                            setVerifyNotes("");
                            setModalError("");
                            setModalNotice("");
                            setAssocClinicId("");
                          }}
                          style={{
                            padding: "0.4rem 0.8rem",
                            borderRadius: "8px",
                            border: "1px solid #d5cbc0",
                            background: "#faf7f2",
                            color: "#242124",
                            fontSize: "0.8rem",
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          Details &amp; Verify
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Clinician Modal */}
      {createOpen && (
        <FormDialog
          open
          title="Add Clinician Profile"
          onClose={() => setCreateOpen(false)}
        >
          <form onSubmit={handleCreateClinician} style={{ display: "grid", gap: "0.85rem" }}>
            <div
              style={{
                padding: "0.65rem 0.85rem",
                borderRadius: "8px",
                background: "#fffbeb",
                border: "1px solid #fde68a",
                color: "#92400e",
                fontSize: "0.82rem",
              }}
            >
              New profiles are saved as <strong>Pending Verification</strong> and remain hidden from patients until
              credentials are reviewed and approved.
            </div>

            {formError && (
              <div style={{ padding: "0.65rem 0.85rem", borderRadius: "8px", background: "#fef2f2", color: "#991b1b", fontSize: "0.84rem" }}>
                {formError}
              </div>
            )}

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
              <label style={{ display: "grid", gap: "0.3rem", fontSize: "0.84rem", fontWeight: 600 }}>
                Full Name *
                <input
                  type="text"
                  required
                  value={form.displayName}
                  onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                  placeholder="Dr. Deepika Rao"
                  style={{ padding: "0.55rem 0.7rem", borderRadius: "8px", border: "1px solid #cfc3b6" }}
                />
              </label>

              <label style={{ display: "grid", gap: "0.3rem", fontSize: "0.84rem", fontWeight: 600 }}>
                Professional Category / Specialization *
                <select
                  required
                  value={form.primaryCategoryId}
                  onChange={(e) => setForm({ ...form, primaryCategoryId: e.target.value })}
                  style={{ padding: "0.55rem 0.7rem", borderRadius: "8px", border: "1px solid #cfc3b6" }}
                >
                  <option value="">Select category...</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
              <label style={{ display: "grid", gap: "0.3rem", fontSize: "0.84rem", fontWeight: 600 }}>
                Qualifications *
                <input
                  type="text"
                  required
                  value={form.qualifications}
                  onChange={(e) => setForm({ ...form, qualifications: e.target.value })}
                  placeholder="MBBS, MD (OBG), Fellowship in Reproductive Medicine"
                  style={{ padding: "0.55rem 0.7rem", borderRadius: "8px", border: "1px solid #cfc3b6" }}
                />
              </label>

              <label style={{ display: "grid", gap: "0.3rem", fontSize: "0.84rem", fontWeight: 600 }}>
                Registration Council *
                <input
                  type="text"
                  required
                  value={form.registrationCouncil}
                  onChange={(e) => setForm({ ...form, registrationCouncil: e.target.value })}
                  placeholder="Karnataka Medical Council"
                  style={{ padding: "0.55rem 0.7rem", borderRadius: "8px", border: "1px solid #cfc3b6" }}
                />
              </label>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
              <label style={{ display: "grid", gap: "0.3rem", fontSize: "0.84rem", fontWeight: 600 }}>
                Medical Registration Number *
                <input
                  type="text"
                  required
                  value={form.registrationNumber}
                  onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })}
                  placeholder="KMC-98421"
                  style={{ padding: "0.55rem 0.7rem", borderRadius: "8px", border: "1px solid #cfc3b6" }}
                />
              </label>

              <label style={{ display: "grid", gap: "0.3rem", fontSize: "0.84rem", fontWeight: 600 }}>
                Registration State *
                <input
                  type="text"
                  required
                  value={form.registrationState}
                  onChange={(e) => setForm({ ...form, registrationState: e.target.value })}
                  placeholder="Karnataka"
                  style={{ padding: "0.55rem 0.7rem", borderRadius: "8px", border: "1px solid #cfc3b6" }}
                />
              </label>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
              <label style={{ display: "grid", gap: "0.3rem", fontSize: "0.84rem", fontWeight: 600 }}>
                Years of Experience (Optional)
                <input
                  type="number"
                  min="0"
                  max="70"
                  value={form.yearsExperience}
                  onChange={(e) => setForm({ ...form, yearsExperience: e.target.value })}
                  placeholder="12"
                  style={{ padding: "0.55rem 0.7rem", borderRadius: "8px", border: "1px solid #cfc3b6" }}
                />
              </label>

              <label style={{ display: "grid", gap: "0.3rem", fontSize: "0.84rem", fontWeight: 600 }}>
                Languages Spoken (Optional)
                <input
                  type="text"
                  value={form.languages}
                  onChange={(e) => setForm({ ...form, languages: e.target.value })}
                  placeholder="English, Hindi, Kannada"
                  style={{ padding: "0.55rem 0.7rem", borderRadius: "8px", border: "1px solid #cfc3b6" }}
                />
              </label>
            </div>

            <div style={{ display: "flex", gap: "1.25rem", fontSize: "0.85rem", fontWeight: 600 }}>
              <span>Consultation Modes *:</span>
              <label style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                <input
                  type="checkbox"
                  checked={form.supportsOnline}
                  onChange={(e) => setForm({ ...form, supportsOnline: e.target.checked })}
                />
                Online
              </label>
              <label style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                <input
                  type="checkbox"
                  checked={form.supportsInPerson}
                  onChange={(e) => setForm({ ...form, supportsInPerson: e.target.checked })}
                />
                In-Person
              </label>
            </div>

            <label style={{ display: "grid", gap: "0.3rem", fontSize: "0.84rem", fontWeight: 600 }}>
              Professional Biography (Optional)
              <textarea
                rows={3}
                value={form.bio}
                onChange={(e) => setForm({ ...form, bio: e.target.value })}
                placeholder="Clinical background and areas of focus..."
                style={{ padding: "0.55rem 0.7rem", borderRadius: "8px", border: "1px solid #cfc3b6" }}
              />
            </label>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.65rem" }}>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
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
                disabled={creating}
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
                {creating ? "Creating..." : "Create Clinician Profile"}
              </button>
            </div>
          </form>
        </FormDialog>
      )}

      {/* Clinician Details, Verification & Clinic Association Modal */}
      {detailTarget && (
        <FormDialog
          open
          title={`${detailTarget.displayName} — Profile & Verification`}
          onClose={() => setDetailId(null)}
        >
          <div style={{ display: "grid", gap: "1rem", fontSize: "0.88rem" }}>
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

            <div style={{ padding: "0.85rem", borderRadius: "10px", background: "#faf7f2", border: "1px solid #e6ddd3", display: "grid", gap: "0.35rem" }}>
              <div><strong>Specialization:</strong> {detailTarget.specialization}</div>
              <div><strong>Qualifications:</strong> {detailTarget.qualifications || "—"}</div>
              <div><strong>Registration Council:</strong> {detailTarget.registrationCouncil || "—"}</div>
              <div><strong>Registration Number:</strong> {detailTarget.registrationNumber || "—"}</div>
              <div><strong>Registration State:</strong> {detailTarget.registrationState || "—"}</div>
              <div><strong>Experience:</strong> {detailTarget.yearsExperience} years • <strong>Languages:</strong> {detailTarget.languages.join(", ")}</div>
              <div><strong>Account Access:</strong> {detailTarget.accountStatus.replace(/_/g, " ")} (provisioned separately)</div>
              {detailTarget.bio && <div><strong>Bio:</strong> {detailTarget.bio}</div>}
            </div>

            {/* Verification Documents */}
            <div>
              <h4 style={{ margin: "0 0 0.5rem 0", display: "flex", alignItems: "center", gap: "0.4rem" }}>
                <FileText size={15} /> Verification Records ({detailTarget.verificationDocuments.length})
              </h4>
              {detailTarget.verificationDocuments.length === 0 ? (
                <p style={{ margin: 0, color: "#5c5658" }}>No verification records submitted yet.</p>
              ) : (
                <div style={{ display: "grid", gap: "0.45rem" }}>
                  {detailTarget.verificationDocuments.map((doc) => (
                    <div
                      key={doc.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "0.6rem 0.75rem",
                        borderRadius: "8px",
                        border: "1px solid #e6ddd3",
                      }}
                    >
                      <div>
                        <strong>{doc.documentType.replace(/_/g, " ")}</strong> — {doc.registrationNumber || "Record"}
                        <div style={{ fontSize: "0.78rem", color: "#5c5658" }}>
                          Status: {doc.reviewStatus} {doc.reviewNotes ? `• ${doc.reviewNotes}` : ""}
                        </div>
                      </div>
                      {doc.hasUploadedFile && (
                        <button
                          type="button"
                          onClick={() => handleOpenDocument(doc.id)}
                          style={{
                            padding: "0.35rem 0.65rem",
                            borderRadius: "6px",
                            border: "1px solid #d5cbc0",
                            background: "#faf7f2",
                            fontSize: "0.78rem",
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          View Document
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Verification Decision */}
            <div style={{ padding: "0.85rem", borderRadius: "10px", background: "#faf7f2", border: "1px solid #e6ddd3", display: "grid", gap: "0.65rem" }}>
              <h4 style={{ margin: 0, display: "flex", alignItems: "center", gap: "0.4rem" }}>
                <ShieldCheck size={15} /> Credential Review Decision
              </h4>
              <input
                type="text"
                value={verifyNotes}
                onChange={(e) => setVerifyNotes(e.target.value)}
                placeholder="Review notes or rejection reason (required when rejecting)"
                style={{ padding: "0.5rem 0.7rem", borderRadius: "8px", border: "1px solid #cfc3b6" }}
              />
              <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
                <button
                  type="button"
                  disabled={mutatingModal}
                  onClick={() => handleVerificationDecision("approve")}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.35rem",
                    padding: "0.45rem 0.85rem",
                    borderRadius: "8px",
                    border: "none",
                    background: "#2d4c3b",
                    color: "#ffffff",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <CheckCircle2 size={15} /> Approve Verification
                </button>
                <button
                  type="button"
                  disabled={mutatingModal}
                  onClick={() => handleVerificationDecision("reject")}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.35rem",
                    padding: "0.45rem 0.85rem",
                    borderRadius: "8px",
                    border: "1px solid #fecaca",
                    background: "#fef2f2",
                    color: "#991b1b",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <XCircle size={15} /> Reject Verification
                </button>
              </div>
            </div>

            {/* Associated Clinics */}
            <div>
              <h4 style={{ margin: "0 0 0.5rem 0", display: "flex", alignItems: "center", gap: "0.4rem" }}>
                <Building2 size={15} /> Associated Clinics ({detailTarget.associatedClinicCount})
              </h4>
              {detailTarget.associatedClinics.length > 0 && (
                <div style={{ display: "grid", gap: "0.4rem", marginBottom: "0.65rem" }}>
                  {detailTarget.associatedClinics.map((c) => (
                    <div
                      key={c.associationId}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "0.55rem 0.75rem",
                        borderRadius: "8px",
                        border: "1px solid #e6ddd3",
                      }}
                    >
                      <span>
                        <strong>{c.name}</strong> ({c.city}) — {c.roleLabel}{!c.isActive ? " • Inactive" : ""}
                      </span>
                      <button
                        type="button"
                        disabled={mutatingModal}
                        onClick={() => handleToggleClinicAssociation(c.careClinicId, c.associationId, !c.isActive)}
                        style={{
                          padding: "0.3rem 0.65rem",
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
                  ))}
                </div>
              )}

              {detailTarget.verificationStatus === "verified" ? (
                <form onSubmit={handleAssociateClinic} style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                  <select
                    required
                    value={assocClinicId}
                    onChange={(e) => setAssocClinicId(e.target.value)}
                    style={{ flex: 1, minWidth: "200px", padding: "0.5rem", borderRadius: "8px", border: "1px solid #cfc3b6" }}
                  >
                    <option value="">Associate with Care Network clinic...</option>
                    {careClinics.map((cc) => (
                      <option key={cc.id} value={cc.id}>
                        {cc.name} ({cc.city})
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={assocRoleLabel}
                    onChange={(e) => setAssocRoleLabel(e.target.value)}
                    placeholder="Role"
                    style={{ width: "130px", padding: "0.5rem", borderRadius: "8px", border: "1px solid #cfc3b6" }}
                  />
                  <button
                    type="submit"
                    disabled={mutatingModal || !assocClinicId}
                    style={{
                      padding: "0.5rem 0.9rem",
                      borderRadius: "8px",
                      border: "none",
                      background: "#b85d6f",
                      color: "#ffffff",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Associate
                  </button>
                </form>
              ) : (
                <p style={{ margin: 0, fontSize: "0.82rem", color: "#5c5658" }}>
                  Clinician must be verified before associating with Care Network clinics.
                </p>
              )}
            </div>
          </div>
        </FormDialog>
      )}
    </SuperadminShell>
  );
}
