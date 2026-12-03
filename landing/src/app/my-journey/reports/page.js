"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Trash2, Upload } from "lucide-react";
import styles from "../journey.module.css";

export default function DocumentVaultPage() {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const [file, setFile] = useState(null);
  const [docType, setDocType] = useState("lab_report");
  const [docDate, setDocDate] = useState("");
  const [notes, setNotes] = useState("");

  const loadDocuments = useCallback(async () => {
    try {
      const res = await fetch("/api/my-journey/documents");
      const data = await res.json();
      if (res.ok && data.success) setDocuments(data.documents || []);
    } catch {
      setError("Unable to load documents.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/my-journey/documents")
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (active && ok && data.success) setDocuments(data.documents || []);
      })
      .catch(() => {
        if (active) setError("Unable to load documents.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (uploading || !file) return;
    setError("");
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
      await loadDocuments();
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (id) => {
    setError("");
    const res = await fetch(`/api/my-journey/documents/${encodeURIComponent(id)}/download`);
    const data = await res.json();
    if (!res.ok || !data.success || !data.signedUrl) {
      setError(data.message || "Unable to open document.");
      return;
    }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  };

  const handleDelete = async (id) => {
    await fetch(`/api/my-journey/documents?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadDocuments();
  };

  return (
    <div>
      <header className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Private Document Vault</h1>
        <p className={styles.pageSubtitle}>
          Store lab reports, ultrasound summaries, and prescriptions in your private encrypted vault (PDF, JPEG, PNG, WebP up to 10 MB).
        </p>
      </header>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Upload Document</h2>
        {error && <div className={styles.errorBanner} role="alert">{error}</div>}
        <form onSubmit={handleUpload}>
          <div className={styles.formRow}>
            <div>
              <label htmlFor="docFile" className={styles.label}>Select File (PDF or Image) *</label>
              <input
                id="docFile"
                type="file"
                required
                accept="application/pdf,image/jpeg,image/png,image/webp"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className={styles.input}
              />
            </div>
            <div>
              <label htmlFor="docType" className={styles.label}>Document Type</label>
              <select id="docType" value={docType} onChange={(e) => setDocType(e.target.value)} className={styles.select}>
                <option value="lab_report">Lab Report</option>
                <option value="ultrasound">Ultrasound</option>
                <option value="prescription">Prescription</option>
                <option value="consultation_note">Consultation Note</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>

          <div className={styles.formRow}>
            <div>
              <label htmlFor="docDate" className={styles.label}>Document Date (optional)</label>
              <input id="docDate" type="date" value={docDate} onChange={(e) => setDocDate(e.target.value)} className={styles.input} />
            </div>
            <div>
              <label htmlFor="docNotes" className={styles.label}>Notes</label>
              <input id="docNotes" type="text" value={notes} onChange={(e) => setNotes(e.target.value)} className={styles.input} placeholder="Optional notes" />
            </div>
          </div>

          <button type="submit" disabled={uploading || !file} className={styles.btnPrimary}>
            <Upload size={16} aria-hidden="true" />
            {uploading ? "Uploading..." : "Upload to Private Vault"}
          </button>
        </form>
      </section>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Your Stored Documents</h2>
        {loading ? (
          <p className={styles.emptyText}>Loading documents...</p>
        ) : documents.length === 0 ? (
          <p className={styles.emptyText}>No documents uploaded yet.</p>
        ) : (
          documents.map((doc) => (
            <div key={doc.id} className={styles.listItem}>
              <div>
                <strong>{doc.file_name}</strong>
                <div style={{ fontSize: "0.84rem", color: "#5c5658" }}>
                  {doc.document_type.replace(/_/g, " ")} • {(doc.file_size_bytes / 1024).toFixed(0)} KB
                  {doc.document_date ? ` • ${doc.document_date}` : ""}
                </div>
              </div>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <button type="button" onClick={() => handleDownload(doc.id)} className={styles.btnSecondary}>
                  <Download size={14} aria-hidden="true" /> View / Download
                </button>
                <button type="button" onClick={() => handleDelete(doc.id)} className={styles.btnDanger}>
                  <Trash2 size={14} aria-hidden="true" /> Delete
                </button>
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
