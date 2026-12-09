"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Edit3, Power, AlertCircle } from "lucide-react";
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
  { id: "active", label: "Active" },
  { id: "inactive", label: "Inactive" },
];

const EMPTY_SERVICE_FORM = {
  name: "",
  categoryId: "",
  description: "",
  durationMinutes: "30",
  supportsOnline: true,
  supportsInPerson: true,
  status: "active",
};

function getStatusBadge(status) {
  if (status === "active") {
    return { label: "Active", background: "#eef5f1", color: "#2d4c3b" };
  }
  if (status === "draft") {
    return { label: "Draft", background: "#fffbeb", color: "#b45309" };
  }
  return { label: "Inactive", background: "#f3f4f6", color: "#4b5563" };
}

export default function SuperadminCareNetworkServicesPage() {
  const [services, setServices] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [form, setForm] = useState(EMPTY_SERVICE_FORM);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const loadServices = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/superadmin/care-network/services");
      const json = await res.json().catch(() => ({}));
      if (res.status === 503 || json.unavailable) {
        setUnavailable(true);
        setServices([]);
        return;
      }
      if (!res.ok || !json.success) {
        setError(json.message || "Unable to load consultation services.");
        setServices([]);
        return;
      }
      setUnavailable(false);
      setServices(json.services || []);
      setCategories(json.categories || []);
    } catch {
      setError("Network error while loading consultation services.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      loadServices();
    });
  }, [loadServices]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return services.filter((item) => {
      if (filter === "active" && item.status !== "active") return false;
      if (filter === "inactive" && item.status === "active") return false;
      if (!q) return true;
      return [item.name, item.categoryName, item.description, item.status]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [services, filter, searchQuery]);

  const openCreateModal = () => {
    setEditTarget(null);
    setForm(EMPTY_SERVICE_FORM);
    setFormError("");
    setModalOpen(true);
  };

  const openEditModal = (svc) => {
    setEditTarget(svc);
    setForm({
      name: svc.name || "",
      categoryId: svc.categoryId || "",
      description: svc.description || "",
      durationMinutes: String(svc.durationMinutes || 30),
      supportsOnline: Boolean(svc.supportsOnline),
      supportsInPerson: Boolean(svc.supportsInPerson),
      status: svc.status === "archived" ? "draft" : svc.status || "draft",
    });
    setFormError("");
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    if (!form.supportsOnline && !form.supportsInPerson) {
      setFormError("Select at least one supported consultation mode (Online or In-Person).");
      return;
    }
    setSaving(true);
    try {
      const isEdit = Boolean(editTarget);
      const url = isEdit
        ? `/api/superadmin/care-network/services/${editTarget.id}`
        : "/api/superadmin/care-network/services";
      const method = isEdit ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          durationMinutes: Number(form.durationMinutes),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setFormError(json.message || "Unable to save consultation service.");
        return;
      }
      setNotice(
        isEdit
          ? `Updated consultation service "${form.name}".`
          : `Created consultation service "${form.name}".`
      );
      setModalOpen(false);
      setEditTarget(null);
      await loadServices();
    } catch {
      setFormError("Network error while saving consultation service.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (svc) => {
    setError("");
    setNotice("");
    const nextStatus = svc.status === "active" ? "archived" : "active";
    try {
      const res = await fetch(`/api/superadmin/care-network/services/${svc.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setError(json.message || "Unable to update service status.");
        return;
      }
      setNotice(
        nextStatus === "active"
          ? `Activated "${svc.name}".`
          : `Deactivated "${svc.name}" (existing assignments & booking history preserved).`
      );
      await loadServices();
    } catch {
      setError("Network error while updating service status.");
    }
  };

  return (
    <SuperadminShell
      title="Care Network — Consultation Services"
      subtitle="Manage central consultation service definitions before assigning them to verified clinicians."
      actions={
        <button
          type="button"
          disabled={unavailable}
          onClick={openCreateModal}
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
          <Plus size={16} /> Add Service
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

      {error && <ErrorState message={error} onRetry={loadServices} />}

      <SearchAndFilters
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search services by name, category, or description..."
        filters={FILTERS}
        activeFilter={filter}
        onFilterChange={setFilter}
      />

      {loading ? (
        <LoadingState message="Loading consultation services..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No consultation services yet"
          description="Add a consultation service so verified clinicians can be assigned and discovered by patients."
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
                  <th style={{ padding: "0.9rem 1rem" }}>Service Name</th>
                  <th style={{ padding: "0.9rem 1rem" }}>Professional Category</th>
                  <th style={{ padding: "0.9rem 1rem" }}>Description</th>
                  <th style={{ padding: "0.9rem 1rem" }}>Default Duration</th>
                  <th style={{ padding: "0.9rem 1rem" }}>Supported Modes</th>
                  <th style={{ padding: "0.9rem 1rem" }}>Status</th>
                  <th style={{ padding: "0.9rem 1rem", textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((svc) => {
                  const badge = getStatusBadge(svc.status);
                  return (
                    <tr key={svc.id} style={{ borderBottom: "1px solid #f1ebe3" }}>
                      <td style={{ padding: "0.95rem 1rem", fontWeight: 600, color: "#242124" }}>
                        {svc.name}
                      </td>
                      <td style={{ padding: "0.95rem 1rem" }}>{svc.categoryName}</td>
                      <td style={{ padding: "0.95rem 1rem", color: "#5c5658", maxWidth: "280px" }}>
                        {svc.description || "—"}
                      </td>
                      <td style={{ padding: "0.95rem 1rem" }}>{svc.durationMinutes} mins</td>
                      <td style={{ padding: "0.95rem 1rem" }}>
                        {[svc.supportsOnline && "Online", svc.supportsInPerson && "In-Person"]
                          .filter(Boolean)
                          .join(" / ")}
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
                      <td style={{ padding: "0.95rem 1rem", textAlign: "right" }}>
                        <div style={{ display: "inline-flex", gap: "0.45rem" }}>
                          <button
                            type="button"
                            onClick={() => openEditModal(svc)}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "0.3rem",
                              padding: "0.4rem 0.7rem",
                              borderRadius: "8px",
                              border: "1px solid #d5cbc0",
                              background: "#ffffff",
                              fontSize: "0.8rem",
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            <Edit3 size={13} /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(svc)}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "0.3rem",
                              padding: "0.4rem 0.7rem",
                              borderRadius: "8px",
                              border: "1px solid #e6ddd3",
                              background: svc.status === "active" ? "#fef2f2" : "#eef5f1",
                              color: svc.status === "active" ? "#991b1b" : "#2d4c3b",
                              fontSize: "0.8rem",
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            <Power size={13} /> {svc.status === "active" ? "Deactivate" : "Activate"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modalOpen && (
        <FormDialog
          open
          title={editTarget ? `Edit Service — ${editTarget.name}` : "Add Consultation Service"}
          onClose={() => setModalOpen(false)}
        >
          <form onSubmit={handleSubmit} style={{ display: "grid", gap: "0.85rem" }}>
            {formError && (
              <div style={{ padding: "0.65rem 0.85rem", borderRadius: "8px", background: "#fef2f2", color: "#991b1b", fontSize: "0.84rem" }}>
                {formError}
              </div>
            )}

            <label style={{ display: "grid", gap: "0.3rem", fontSize: "0.84rem", fontWeight: 600 }}>
              Service Name *
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Initial Fertility Consultation"
                style={{ padding: "0.55rem 0.7rem", borderRadius: "8px", border: "1px solid #cfc3b6" }}
              />
            </label>

            <label style={{ display: "grid", gap: "0.3rem", fontSize: "0.84rem", fontWeight: 600 }}>
              Professional Category *
              <select
                required
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                style={{ padding: "0.55rem 0.7rem", borderRadius: "8px", border: "1px solid #cfc3b6" }}
              >
                <option value="">Select category...</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>

            <label style={{ display: "grid", gap: "0.3rem", fontSize: "0.84rem", fontWeight: 600 }}>
              Short Description
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Comprehensive consultation covering reproductive history and next steps."
                style={{ padding: "0.55rem 0.7rem", borderRadius: "8px", border: "1px solid #cfc3b6" }}
              />
            </label>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
              <label style={{ display: "grid", gap: "0.3rem", fontSize: "0.84rem", fontWeight: 600 }}>
                Duration (minutes) *
                <input
                  type="number"
                  min="10"
                  max="180"
                  step="5"
                  required
                  value={form.durationMinutes}
                  onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })}
                  style={{ padding: "0.55rem 0.7rem", borderRadius: "8px", border: "1px solid #cfc3b6" }}
                />
              </label>

              <label style={{ display: "grid", gap: "0.3rem", fontSize: "0.84rem", fontWeight: 600 }}>
                Status *
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  style={{ padding: "0.55rem 0.7rem", borderRadius: "8px", border: "1px solid #cfc3b6" }}
                >
                  <option value="draft">Draft</option>
                  <option value="active">Active</option>
                </select>
              </label>
            </div>

            <div style={{ display: "flex", gap: "1.25rem", fontSize: "0.85rem", fontWeight: 600 }}>
              <span>Supported Modes *:</span>
              <label style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                <input
                  type="checkbox"
                  checked={form.supportsOnline}
                  onChange={(e) => setForm({ ...form, supportsOnline: e.target.checked })}
                />
                Online Supported
              </label>
              <label style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                <input
                  type="checkbox"
                  checked={form.supportsInPerson}
                  onChange={(e) => setForm({ ...form, supportsInPerson: e.target.checked })}
                />
                In-Person Supported
              </label>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.65rem" }}>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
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
                {saving ? "Saving..." : editTarget ? "Save Changes" : "Create Service"}
              </button>
            </div>
          </form>
        </FormDialog>
      )}
    </SuperadminShell>
  );
}
