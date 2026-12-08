"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, Eye, Lock, Search, Trash2, Upload } from "lucide-react";
import {
  AlertBanner,
  ConfirmDialog,
  EmptyState,
  JourneyPageHeader,
  LoadingSkeleton,
  ModalDialog,
} from "@/components/journey/JourneyPrimitives";
import styles from "../journey.module.css";

const DOC_CATEGORIES = [
  { id: "all", label: "All Documents" },
  { id: "lab_report", label: "Lab Reports" },
  { id: "ultrasound", label: "Ultrasound" },
  { id: "prescription", label: "Prescriptions" },
  { id: "discharge_summary", label: "Discharge Summaries" },
  { id: "other", label: "Other" },
];

export default function DocumentVaultPage() {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [categoryFilter, setCategoryFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [previewDoc, setPreviewDoc] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [file, setFile] = useState(null);
  const [docType, setDocType] = useState("lab_report");
  const [docDate, setDocDate] = useState("");
  const [notes, setNotes] = useState("");

  const loadDocuments = useCallback(async () => {
    try {
      const res = await fetch("/api/my-journey/documents");
      const data = await res.json();
      if (res.ok && data.success) setDocuments(data.documents || []);
      else setError(data.message || "Unable to load documents.");
    } catch {
      setError("Unable to load documents.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) loadDocuments();
    });
    return () => {
      active = false;
    };
  }, [loadDocuments]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return documents.filter((doc) => {
      if (categoryFilter !== "all" && doc.document_type !== categoryFilter) return false;
      if (!q) return true;
      return `${doc.file_name} ${doc.document_type} ${doc.notes || ""}`.toLowerCase().includes(q);
    });
  }, [documents, categoryFilter, searchQuery]);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (uploading || !file) return;
    setError("");
    setNotice("");
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("document_type", docType);
      if (docDate) fd.append("document_date", docDate);
      if (notes) fd.append("notes", notes);

      const res = await fetch("/api/my-journey/documents", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Upload failed.");
      setFile(null);
      setDocDate("");
      setNotes("");
      setNotice("Document uploaded securely to your private vault.");
      await loadDocuments();
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const fetchSignedUrl = async (id) => {
    setError("");
    const res = await fetch(`/api/my-journey/documents/${encodeURIComponent(id)}/download`);
    const data = await res.json();
    if (!res.ok || !data.success || !data.signedUrl) {
      setError(data.message || "Unable to open document.");
      return null;
    }
    return data.signedUrl;
  };

  const handleDownload = async (id) => {
    const url = await fetchSignedUrl(id);
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  };

  const handlePreview = async (doc) => {
    const url = await fetchSignedUrl(doc.id);
    if (url) {
      setPreviewDoc({ ...doc, signedUrl: url });
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await fetch(`/api/my-journey/documents?id=${encodeURIComponent(deleteTarget.id)}`, {
      method: "DELETE",
    });
    setDeleteTarget(null);
    setNotice("Document deleted from vault.");
    await loadDocuments();
  };

  return (
    <div style={{ display: "grid", gap: "20px" }}>
      <JourneyPageHeader
        title="Document Vault"
        subtitle="Store lab reports, ultrasounds, and prescriptions in encrypted private storage accessible only to your account."
        breadcrumbs={[
          { label: "Overview", href: "/my-journey" },
          { label: "Document Vault" },
        ]}
      />

      <AlertBanner type="error" message={error} />
      <AlertBanner type="success" message={notice} />

      <section className={styles.card} style={{ marginBottom: 0 }}>
        <h2 className={styles.cardTitle}>Upload Private Document</h2>
        <form onSubmit={handleUpload}>
          <div className={styles.formGrid}>
            <div className={styles.formGroup}>
              <label htmlFor="vault-file" className={styles.label}>
                File (PDF, PNG, JPG, WEBP — max 10 MB) *
              </label>
              <input
                id="vault-file"
                type="file"
                required
                accept=".pdf,.png,.jpg,.jpeg,.webp"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className={styles.input}
              />
            </div>
            <div className={styles.formGroup}>
              <label htmlFor="vault-category" className={styles.label}>
                Category
              </label>
              <select
                id="vault-category"
                value={docType}
                onChange={(e) => setDocType(e.target.value)}
                className={styles.select}
              >
                {DOC_CATEGORIES.filter((c) => c.id !== "all").map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className={styles.formGroup}>
              <label htmlFor="vault-date" className={styles.label}>
                Document Date
              </label>
              <input
                id="vault-date"
                type="date"
                value={docDate}
                onChange={(e) => setDocDate(e.target.value)}
                className={styles.input}
              />
            </div>
          </div>

          <div className={styles.formGroup} style={{ marginTop: "10px" }}>
            <label htmlFor="vault-notes" className={styles.label}>
              Notes
            </label>
            <input
              id="vault-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional lab or doctor reference..."
              className={styles.input}
            />
          </div>

          <button type="submit" disabled={uploading || !file} className={styles.btnPrimary} style={{ marginTop: "12px" }}>
            <Upload size={15} aria-hidden="true" /> {uploading ? "Uploading..." : "Upload Privately"}
          </button>
        </form>
      </section>

      <section className={styles.card} style={{ marginBottom: 0 }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px", marginBottom: "14px" }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
            {DOC_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                style={{
                  padding: "6px 12px",
                  borderRadius: "999px",
                  border: `1px solid ${categoryFilter === cat.id ? "#B85D6F" : "#D6CCC0"}`,
                  background: categoryFilter === cat.id ? "#B85D6F" : "#FFFFFF",
                  color: categoryFilter === cat.id ? "#FFFFFF" : "#3C1628",
                  fontSize: "0.8rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div style={{ position: "relative" }}>
            <Search size={14} style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)", color: "#7C6D73" }} />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search documents..."
              aria-label="Search documents"
              className={styles.input}
              style={{ paddingLeft: "30px", width: "210px" }}
            />
          </div>
        </div>

        {loading ? (
          <LoadingSkeleton rows={3} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No documents in this category"
            description="Upload a lab report, ultrasound, or prescription above to store it privately."
          />
        ) : (
          <ul className={styles.list}>
            {filtered.map((doc) => {
              const isImage = /\.(png|jpe?g|webp)$/i.test(doc.file_name || "");
              const isPdf = /\.pdf$/i.test(doc.file_name || "");
              return (
                <li key={doc.id} className={styles.listItem}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                    <div>
                      <div className={styles.listTitle}>{doc.file_name}</div>
                      <div className={styles.listMeta}>
                        {doc.document_type}
                        {doc.document_date ? ` • ${doc.document_date}` : ""}
                        {doc.notes ? ` • ${doc.notes}` : ""}
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                      {(isImage || isPdf) && (
                        <button type="button" onClick={() => handlePreview(doc)} className={styles.btnSecondary}>
                          <Eye size={14} /> Preview
                        </button>
                      )}
                      <button type="button" onClick={() => handleDownload(doc.id)} className={styles.btnSecondary}>
                        <Download size={14} /> Download
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(doc)}
                        className={styles.btnDanger}
                        aria-label={`Delete ${doc.file_name}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className={styles.privacyBanner}>
        <Lock size={15} style={{ flexShrink: 0, marginTop: "2px", color: "#5e7c6b" }} aria-hidden="true" />
        <span>
          Files are stored in private user-scoped storage (`health-documents`) and accessed exclusively via temporary signed URLs.
        </span>
      </div>

      <ModalDialog
        open={Boolean(previewDoc)}
        title={previewDoc?.file_name || "Document Preview"}
        onClose={() => setPreviewDoc(null)}
        maxWidth="760px"
      >
        {previewDoc && (
          <div style={{ display: "grid", gap: "12px" }}>
            {/\.(png|jpe?g|webp)$/i.test(previewDoc.file_name || "") ? (
              <img
                src={previewDoc.signedUrl}
                alt={previewDoc.file_name}
                style={{ width: "100%", maxHeight: "70vh", objectFit: "contain", borderRadius: "10px" }}
              />
            ) : (
              <iframe
                src={previewDoc.signedUrl}
                title={previewDoc.file_name}
                style={{ width: "100%", height: "65vh", border: "1px solid #E9E2D9", borderRadius: "10px" }}
              />
            )}
          </div>
        )}
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Document"
        message={`Permanently delete "${deleteTarget?.file_name || ""}" from your private vault?`}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
