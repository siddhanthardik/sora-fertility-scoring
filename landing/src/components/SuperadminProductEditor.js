"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  ImagePlus,
  Loader2,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { PRODUCT_CATEGORIES, PRODUCT_TYPE_LABELS, formatPriceMinorUnits } from "@/lib/commerce/format";
import { PRODUCT_STATUSES, normalizeSlug } from "@/lib/commerce/admin";

function formatBytes(bytes) {
  if (!bytes) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function SuperadminProductEditor({ initialProduct = null }) {
  const router = useRouter();
  const isEdit = Boolean(initialProduct?.id);

  const [title, setTitle] = useState(initialProduct?.title || "");
  const [slug, setSlug] = useState(initialProduct?.slug || "");
  const [slugTouched, setSlugTouched] = useState(isEdit);
  const [subtitle, setSubtitle] = useState(initialProduct?.subtitle || "");
  const [shortDescription, setShortDescription] = useState(initialProduct?.short_description || "");
  const [description, setDescription] = useState(initialProduct?.description || "");
  const [category, setCategory] = useState(initialProduct?.category || PRODUCT_CATEGORIES[0]);
  const [productType, setProductType] = useState(initialProduct?.product_type || "digital_guide");
  const [priceInr, setPriceInr] = useState(
    initialProduct?.price_paise !== undefined ? String(initialProduct.price_paise / 100) : ""
  );
  const [compareAtInr, setCompareAtInr] = useState(
    initialProduct?.compare_at_paise ? String(initialProduct.compare_at_paise / 100) : ""
  );
  const [status, setStatus] = useState(initialProduct?.status || "draft");
  const [coverImageUrl, setCoverImageUrl] = useState(initialProduct?.cover_image_url || "");
  const [whatYouReceiveText, setWhatYouReceiveText] = useState(
    (initialProduct?.what_you_receive || []).join("\n")
  );
  const [benefitsText, setBenefitsText] = useState(
    (initialProduct?.benefits || []).join("\n")
  );
  const [previewContent, setPreviewContent] = useState(initialProduct?.preview_content || "");
  const [intendedAudience, setIntendedAudience] = useState(initialProduct?.intended_audience || "");
  const [seoTitle, setSeoTitle] = useState(initialProduct?.seo_title || "");
  const [seoDescription, setSeoDescription] = useState(initialProduct?.seo_description || "");
  const [tagsText, setTagsText] = useState((initialProduct?.tags || []).join(", "));
  const [displayOrder, setDisplayOrder] = useState(
    initialProduct?.display_order !== undefined ? String(initialProduct.display_order) : "0"
  );
  const [isAvailable, setIsAvailable] = useState(initialProduct?.is_available !== false);
  const [faqs, setFaqs] = useState(
    Array.isArray(initialProduct?.faqs) && initialProduct.faqs.length > 0
      ? initialProduct.faqs.map((f) => ({
          question: String(f.question || ""),
          answer: String(f.answer || ""),
        }))
      : []
  );
  const [productOrders, setProductOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(Boolean(isEdit && initialProduct?.id));

  const [fileInfo, setFileInfo] = useState(initialProduct?.file_info || null);
  const [fileVersions, setFileVersions] = useState(initialProduct?.file_versions || []);

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    if (!isEdit || !initialProduct?.id) return;
    let cancelled = false;
    fetch(`/api/superadmin/commerce/orders?productId=${encodeURIComponent(initialProduct.id)}&limit=10`)
      .then((res) => res.json().catch(() => ({})))
      .then((data) => {
        if (!cancelled && data.success) {
          setProductOrders(data.orders || []);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setOrdersLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isEdit, initialProduct?.id]);

  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadNotice, setUploadNotice] = useState("");
  const [uploadError, setUploadError] = useState("");

  function handleTitleChange(val) {
    setTitle(val);
    if (!slugTouched) {
      setSlug(normalizeSlug(val));
    }
  }

  async function handleSave(e, overrideStatus = null) {
    e?.preventDefault?.();
    setSaving(true);
    setSaveMessage("");
    setSaveError("");

    const payload = {
      title,
      slug,
      subtitle,
      short_description: shortDescription,
      description,
      category,
      product_type: productType,
      price_inr: priceInr,
      compare_at_inr: compareAtInr,
      status: overrideStatus || status,
      cover_image_url: coverImageUrl,
      what_you_receive: whatYouReceiveText,
      benefits: benefitsText,
      preview_content: previewContent,
      intended_audience: intendedAudience,
      seo_title: seoTitle,
      seo_description: seoDescription,
      tags: tagsText,
      display_order: Number(displayOrder) || 0,
      is_available: Boolean(isAvailable),
      faqs: faqs
        .map((f) => ({ question: f.question.trim(), answer: f.answer.trim() }))
        .filter((f) => f.question && f.answer),
    };

    try {
      const endpoint = isEdit
        ? `/api/superadmin/commerce/products/${initialProduct.id}`
        : "/api/superadmin/commerce/products";
      const method = isEdit ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setSaveError(data.message || "Failed to save product.");
        setSaving(false);
        return;
      }

      if (overrideStatus) setStatus(overrideStatus);
      setSaveMessage(
        isEdit
          ? "Product saved successfully."
          : "Product created! Redirecting to editor so you can upload cover & digital files..."
      );

      if (!isEdit && data.product?.id) {
        router.push(`/superadmin/products/${data.product.id}/edit`);
        router.refresh();
      }
    } catch {
      setSaveError("Network error while saving product.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCoverUpload(e) {
    const file = e.target.files?.[0];
    if (!file || !isEdit) return;
    setUploadingCover(true);
    setUploadError("");
    setUploadNotice("");

    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`/api/superadmin/commerce/products/${initialProduct.id}/cover`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setUploadError(data.message || "Cover upload failed.");
      } else {
        setCoverImageUrl(data.coverUrl || "");
        setUploadNotice("Cover image uploaded and linked.");
      }
    } catch {
      setUploadError("Network error during cover upload.");
    } finally {
      setUploadingCover(false);
      e.target.value = "";
    }
  }

  function handleProductFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file || !isEdit) return;
    setUploadingFile(true);
    setUploadProgress(0);
    setUploadError("");
    setUploadNotice("");

    const formData = new FormData();
    formData.append("file", file);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/superadmin/commerce/products/${initialProduct.id}/file`);
    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable) {
        setUploadProgress(Math.round((evt.loaded / evt.total) * 100));
      }
    };
    xhr.onload = () => {
      setUploadingFile(false);
      e.target.value = "";
      try {
        const data = JSON.parse(xhr.responseText || "{}");
        if (xhr.status >= 200 && xhr.status < 300 && data.success) {
          setFileInfo(data.fileInfo || null);
          setFileVersions(data.product?.file_versions || []);
          setUploadProgress(100);
          setUploadNotice(`Uploaded ${data.fileInfo?.fileName || "product file"} securely to private bucket.`);
        } else {
          setUploadError(data.message || "Product file upload failed.");
        }
      } catch {
        setUploadError("Invalid server response during file upload.");
      }
    };
    xhr.onerror = () => {
      setUploadingFile(false);
      e.target.value = "";
      setUploadError("Network error during file upload.");
    };
    xhr.send(formData);
  }

  async function handleAdminFilePreview() {
    if (!isEdit) return;
    const res = await fetch(`/api/superadmin/commerce/products/${initialProduct.id}/file`);
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.signedUrl) {
      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    } else {
      setUploadError(data.message || "Could not generate preview link.");
    }
  }

  async function handleDeleteOrArchive() {
    if (!isEdit || deleting) return;
    const confirmed = window.confirm(
      "Archive or delete this product? Products with existing customer orders are safely archived rather than permanently deleted."
    );
    if (!confirmed) return;
    setDeleting(true);
    setSaveError("");
    setSaveMessage("");
    try {
      const res = await fetch(`/api/superadmin/commerce/products/${initialProduct.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setSaveError(data.message || "Unable to remove product.");
      } else if (data.mode === "archived") {
        setStatus("archived");
        setIsAvailable(false);
        setSaveMessage(data.message || "Product safely archived.");
      } else {
        router.push("/superadmin/products");
        router.refresh();
      }
    } catch {
      setSaveError("Network error while removing product.");
    } finally {
      setDeleting(false);
    }
  }

  const fieldStyle = {
    width: "100%",
    padding: "10px 12px",
    borderRadius: "8px",
    border: "1px solid #D8C7BE",
    fontSize: "0.92rem",
    boxSizing: "border-box",
    background: "#fff",
  };
  const labelStyle = {
    display: "block",
    fontSize: "0.84rem",
    fontWeight: 600,
    color: "#3C1628",
    marginBottom: "6px",
  };

  return (
    <form onSubmit={(e) => handleSave(e)} style={{ display: "grid", gap: "22px" }}>
      {saveError && (
        <div style={{ background: "#FCE8E6", color: "#9E2A2B", padding: "12px 16px", borderRadius: "10px", fontSize: "0.9rem" }}>
          {saveError}
        </div>
      )}
      {saveMessage && (
        <div style={{ background: "#E7F4EC", color: "#1B6E3D", padding: "12px 16px", borderRadius: "10px", fontSize: "0.9rem" }}>
          {saveMessage}
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 2fr) minmax(0, 1fr)", gap: "22px", alignItems: "start" }} className="editor-grid">
        <div style={{ display: "grid", gap: "18px" }}>
          <section style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "22px", display: "grid", gap: "14px" }}>
            <h2 style={{ margin: 0, fontSize: "1.08rem", color: "#3C1628" }}>Core Product Details</h2>
            <div>
              <label style={labelStyle}>Product Name *</label>
              <input type="text" required value={title} onChange={(e) => handleTitleChange(e.target.value)} style={fieldStyle} placeholder="e.g. Complete IVF Preparation Companion" />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
              <div>
                <label style={labelStyle}>Unique Slug *</label>
                <input
                  type="text"
                  required
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(normalizeSlug(e.target.value));
                  }}
                  style={fieldStyle}
                  placeholder="ivf-preparation-companion"
                />
              </div>
              <div>
                <label style={labelStyle}>Subtitle</label>
                <input type="text" value={subtitle} onChange={(e) => setSubtitle(e.target.value)} style={fieldStyle} placeholder="Evidence-aligned cycle guide" />
              </div>
            </div>
            <div>
              <label style={labelStyle}>Short Description *</label>
              <textarea required rows={2} value={shortDescription} onChange={(e) => setShortDescription(e.target.value)} style={fieldStyle} />
            </div>
            <div>
              <label style={labelStyle}>Full Description *</label>
              <textarea required rows={6} value={description} onChange={(e) => setDescription(e.target.value)} style={fieldStyle} />
            </div>
          </section>

          <section style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "22px", display: "grid", gap: "14px" }}>
            <h2 style={{ margin: 0, fontSize: "1.08rem", color: "#3C1628" }}>Customer Value & Preview</h2>
            <div>
              <label style={labelStyle}>What&apos;s Included (one item per line)</label>
              <textarea rows={4} value={whatYouReceiveText} onChange={(e) => setWhatYouReceiveText(e.target.value)} style={fieldStyle} />
            </div>
            <div>
              <label style={labelStyle}>Product Benefits (one item per line)</label>
              <textarea rows={3} value={benefitsText} onChange={(e) => setBenefitsText(e.target.value)} style={fieldStyle} />
            </div>
            <div>
              <label style={labelStyle}>Intended Audience</label>
              <input type="text" value={intendedAudience} onChange={(e) => setIntendedAudience(e.target.value)} style={fieldStyle} />
            </div>
            <div>
              <label style={labelStyle}>Preview Content (shown on storefront detail page)</label>
              <textarea rows={4} value={previewContent} onChange={(e) => setPreviewContent(e.target.value)} style={fieldStyle} />
            </div>
          </section>

          <section style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "22px", display: "grid", gap: "14px" }}>
            <h2 style={{ margin: 0, fontSize: "1.08rem", color: "#3C1628" }}>SEO & Discovery</h2>
            <div>
              <label style={labelStyle}>SEO Title</label>
              <input type="text" value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} style={fieldStyle} />
            </div>
            <div>
              <label style={labelStyle}>SEO Description</label>
              <textarea rows={2} value={seoDescription} onChange={(e) => setSeoDescription(e.target.value)} style={fieldStyle} />
            </div>
            <div>
              <label style={labelStyle}>Tags (comma-separated)</label>
              <input type="text" value={tagsText} onChange={(e) => setTagsText(e.target.value)} style={fieldStyle} placeholder="ivf, cycle tracking, checklist" />
            </div>
          </section>

          <section style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "22px", display: "grid", gap: "14px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
              <h2 style={{ margin: 0, fontSize: "1.08rem", color: "#3C1628" }}>Product FAQs (Storefront Detail Page)</h2>
              <button
                type="button"
                onClick={() => setFaqs((prev) => [...prev, { question: "", answer: "" }])}
                style={{ display: "inline-flex", alignItems: "center", gap: "5px", padding: "6px 12px", borderRadius: "8px", border: "1px solid #D8C7BE", background: "#FAF6F2", color: "#3C1628", fontSize: "0.82rem", fontWeight: 600, cursor: "pointer" }}
              >
                <Plus size={14} /> Add FAQ
              </button>
            </div>
            {faqs.length === 0 ? (
              <p style={{ margin: 0, fontSize: "0.84rem", color: "#7C6D73" }}>
                No custom FAQs added yet. Storefront shows standard digital delivery FAQs by default.
              </p>
            ) : (
              <div style={{ display: "grid", gap: "12px" }}>
                {faqs.map((faq, idx) => (
                  <div key={idx} style={{ background: "#FAF6F2", border: "1px solid #EAE0D8", borderRadius: "10px", padding: "12px", display: "grid", gap: "8px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: "0.78rem", fontWeight: 600, color: "#6E5D63" }}>FAQ #{idx + 1}</span>
                      <button
                        type="button"
                        onClick={() => setFaqs((prev) => prev.filter((_, i) => i !== idx))}
                        style={{ display: "inline-flex", alignItems: "center", gap: "4px", border: "none", background: "transparent", color: "#9E2A2B", fontSize: "0.78rem", fontWeight: 600, cursor: "pointer" }}
                      >
                        <Trash2 size={13} /> Remove
                      </button>
                    </div>
                    <input
                      type="text"
                      value={faq.question}
                      onChange={(e) =>
                        setFaqs((prev) => prev.map((row, i) => (i === idx ? { ...row, question: e.target.value } : row)))
                      }
                      placeholder="Question (e.g. How do I download this guide?)"
                      style={fieldStyle}
                    />
                    <textarea
                      rows={2}
                      value={faq.answer}
                      onChange={(e) =>
                        setFaqs((prev) => prev.map((row, i) => (i === idx ? { ...row, answer: e.target.value } : row)))
                      }
                      placeholder="Answer..."
                      style={fieldStyle}
                    />
                  </div>
                ))}
              </div>
            )}
          </section>

          {isEdit && (
            <section style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "22px", display: "grid", gap: "12px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h2 style={{ margin: 0, fontSize: "1.08rem", color: "#3C1628" }}>Product Purchase History</h2>
                <Link href="/superadmin/orders" style={{ fontSize: "0.82rem", color: "#B85D6F", fontWeight: 600, textDecoration: "none" }}>
                  View all orders →
                </Link>
              </div>
              {ordersLoading ? (
                <p style={{ margin: 0, fontSize: "0.85rem", color: "#7C6D73" }}>Loading purchase history...</p>
              ) : productOrders.length === 0 ? (
                <p style={{ margin: 0, fontSize: "0.85rem", color: "#7C6D73" }}>No purchases recorded for this product yet.</p>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.82rem" }}>
                    <thead>
                      <tr style={{ textAlign: "left", borderBottom: "1px solid #EAE0D8", color: "#6E5D63" }}>
                        <th style={{ padding: "8px 6px" }}>Order #</th>
                        <th style={{ padding: "8px 6px" }}>Customer</th>
                        <th style={{ padding: "8px 6px" }}>Amount</th>
                        <th style={{ padding: "8px 6px" }}>Status</th>
                        <th style={{ padding: "8px 6px" }}>Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {productOrders.map((o) => (
                        <tr key={o.id} style={{ borderBottom: "1px solid #F5EFEA" }}>
                          <td style={{ padding: "8px 6px", fontWeight: 600, color: "#3C1628" }}>{o.orderRef}</td>
                          <td style={{ padding: "8px 6px" }}>{o.customerEmail}</td>
                          <td style={{ padding: "8px 6px" }}>{formatPriceMinorUnits(o.amountPaise, o.currency)}</td>
                          <td style={{ padding: "8px 6px", textTransform: "capitalize" }}>{o.orderStatus}</td>
                          <td style={{ padding: "8px 6px", color: "#6E5D63" }}>{new Date(o.createdAt).toLocaleDateString("en-IN")}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </div>

        <div style={{ display: "grid", gap: "18px" }}>
          <section style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "20px", display: "grid", gap: "14px" }}>
            <h2 style={{ margin: 0, fontSize: "1.05rem", color: "#3C1628" }}>Pricing & Publication</h2>
            <div>
              <label style={labelStyle}>Category *</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} style={fieldStyle}>
                {PRODUCT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={labelStyle}>Product Type *</label>
              <select value={productType} onChange={(e) => setProductType(e.target.value)} style={fieldStyle}>
                {Object.entries(PRODUCT_TYPE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>{label}</option>
                ))}
              </select>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <div>
                <label style={labelStyle}>Price (INR) *</label>
                <input type="number" min="0" step="1" required value={priceInr} onChange={(e) => setPriceInr(e.target.value)} style={fieldStyle} placeholder="499" />
              </div>
              <div>
                <label style={labelStyle}>Compare-at (INR)</label>
                <input type="number" min="0" step="1" value={compareAtInr} onChange={(e) => setCompareAtInr(e.target.value)} style={fieldStyle} placeholder="799" />
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <div>
                <label style={labelStyle}>Status *</label>
                <select value={status} onChange={(e) => setStatus(e.target.value)} style={fieldStyle}>
                  {PRODUCT_STATUSES.map((s) => (
                    <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={labelStyle}>Display Order</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={displayOrder}
                  onChange={(e) => setDisplayOrder(e.target.value)}
                  style={fieldStyle}
                  placeholder="0"
                />
              </div>
            </div>

            <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "0.86rem", color: "#3C1628", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={isAvailable}
                onChange={(e) => setIsAvailable(e.target.checked)}
              />
              Available for purchase on public storefront
            </label>

            <div style={{ display: "flex", flexDirection: "column", gap: "8px", paddingTop: "6px" }}>
              <button type="submit" disabled={saving} style={{ padding: "11px 16px", borderRadius: "10px", border: "none", background: "#3C1628", color: "#fff", fontWeight: 600, cursor: "pointer" }}>
                {saving ? "Saving..." : isEdit ? "Save Changes" : "Create Draft Product"}
              </button>
              {isEdit && status !== "published" && (
                <button type="button" disabled={saving} onClick={() => handleSave(null, "published")} style={{ padding: "10px 16px", borderRadius: "10px", border: "1px solid #1B6E3D", background: "#E7F4EC", color: "#1B6E3D", fontWeight: 600, cursor: "pointer" }}>
                  Publish Product
                </button>
              )}
              {isEdit && status === "published" && (
                <button type="button" disabled={saving} onClick={() => handleSave(null, "unpublished")} style={{ padding: "10px 16px", borderRadius: "10px", border: "1px solid #A16207", background: "#FEF9C3", color: "#854D0E", fontWeight: 600, cursor: "pointer" }}>
                  Unpublish Product
                </button>
              )}
              {isEdit && (
                <Link
                  href={status === "published" ? `/products/${slug}` : `/superadmin/products/${initialProduct.id}/preview`}
                  target="_blank"
                  style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "6px", padding: "10px 16px", borderRadius: "10px", border: "1px solid #D8C7BE", color: "#3C1628", textDecoration: "none", fontWeight: 600, fontSize: "0.9rem" }}
                >
                  Preview Product Page <ExternalLink size={15} />
                </Link>
              )}
              {isEdit && (
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDeleteOrArchive}
                  style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "6px", padding: "9px 16px", borderRadius: "10px", border: "1px solid #E5B9B7", background: "#FDF4F4", color: "#9E2A2B", fontWeight: 600, fontSize: "0.86rem", cursor: "pointer" }}
                >
                  <Trash2 size={14} /> {deleting ? "Removing..." : "Archive / Delete Product"}
                </button>
              )}
            </div>
          </section>

          <section style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "20px", display: "grid", gap: "12px" }}>
            <h2 style={{ margin: 0, fontSize: "1.05rem", color: "#3C1628" }}>Cover Image</h2>
            {coverImageUrl && (
              <img
                src={coverImageUrl}
                alt="Product cover preview"
                style={{ width: "100%", height: "160px", objectFit: "cover", borderRadius: "10px", border: "1px solid #EAE0D8" }}
              />
            )}
            <input type="text" value={coverImageUrl} onChange={(e) => setCoverImageUrl(e.target.value)} style={fieldStyle} placeholder="https://... or /hero-fertility.jpg" />
            {isEdit ? (
              <label style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", padding: "9px 14px", borderRadius: "10px", border: "1px dashed #B89F94", background: "#FAF6F2", color: "#3C1628", fontWeight: 600, fontSize: "0.86rem", cursor: "pointer" }}>
                {uploadingCover ? <Loader2 size={16} /> : <ImagePlus size={16} />}
                {uploadingCover ? "Uploading Cover..." : "Upload Cover Image (PNG/JPG/WEBP)"}
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleCoverUpload} hidden disabled={uploadingCover} />
              </label>
            ) : (
              <p style={{ margin: 0, fontSize: "0.8rem", color: "#7C6D73" }}>Save the draft first to upload a cover image directly.</p>
            )}
          </section>

          <section style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "20px", display: "grid", gap: "12px" }}>
            <h2 style={{ margin: 0, fontSize: "1.05rem", color: "#3C1628" }}>Product File Manager (Private)</h2>
            <p style={{ margin: 0, fontSize: "0.82rem", color: "#6E5D63" }}>
              Stored in the private <code>consumer-products</code> bucket. Only verified paying customers receive expiring signed download links.
            </p>
            {uploadError && (
              <div style={{ background: "#FCE8E6", color: "#9E2A2B", padding: "8px 10px", borderRadius: "8px", fontSize: "0.82rem" }}>{uploadError}</div>
            )}
            {uploadNotice && (
              <div style={{ background: "#E7F4EC", color: "#1B6E3D", padding: "8px 10px", borderRadius: "8px", fontSize: "0.82rem", display: "flex", alignItems: "center", gap: "6px" }}>
                <CheckCircle2 size={15} /> {uploadNotice}
              </div>
            )}

            {fileInfo && (
              <div style={{ background: "#FAF6F2", border: "1px solid #EAE0D8", borderRadius: "10px", padding: "12px", fontSize: "0.84rem", display: "grid", gap: "4px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 600, color: "#3C1628" }}>
                  <FileText size={15} /> {fileInfo.fileName}
                </div>
                <div style={{ color: "#6E5D63" }}>
                  {fileInfo.extension?.toUpperCase()} • {formatBytes(fileInfo.sizeBytes)} • v{fileInfo.version || 1}
                </div>
                <button type="button" onClick={handleAdminFilePreview} style={{ marginTop: "6px", width: "fit-content", padding: "6px 10px", borderRadius: "8px", border: "1px solid #D8C7BE", background: "#fff", color: "#3C1628", fontSize: "0.8rem", fontWeight: 600, cursor: "pointer" }}>
                  Test Signed Download (120s)
                </button>
              </div>
            )}

            {uploadingFile && (
              <div style={{ width: "100%", background: "#EFE7DF", borderRadius: "999px", height: "8px", overflow: "hidden" }}>
                <div style={{ width: `${uploadProgress}%`, background: "#3C1628", height: "100%", transition: "width 0.2s" }} />
              </div>
            )}

            {isEdit ? (
              <label style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", padding: "10px 14px", borderRadius: "10px", border: "1px dashed #3C1628", background: "#FAF6F2", color: "#3C1628", fontWeight: 600, fontSize: "0.86rem", cursor: "pointer" }}>
                <Upload size={16} />
                {uploadingFile ? `Uploading (${uploadProgress}%)...` : fileInfo ? "Replace Product File (PDF / ZIP)" : "Upload Product File (PDF / ZIP)"}
                <input type="file" accept=".pdf,.zip,application/pdf,application/zip" onChange={handleProductFileUpload} hidden disabled={uploadingFile} />
              </label>
            ) : (
              <p style={{ margin: 0, fontSize: "0.8rem", color: "#7C6D73" }}>Save the draft first to attach PDF or ZIP product files.</p>
            )}

            {fileVersions.length > 1 && (
              <div style={{ borderTop: "1px solid #EFE7DF", paddingTop: "10px" }}>
                <div style={{ fontSize: "0.78rem", fontWeight: 600, color: "#6E5D63", marginBottom: "6px" }}>Version History</div>
                {fileVersions.slice(0, 5).map((v, idx) => (
                  <div key={idx} style={{ fontSize: "0.76rem", color: "#7C6D73", padding: "2px 0" }}>
                    v{v.version || "?"} — {v.fileName} ({formatBytes(v.sizeBytes)})
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      <style jsx>{`
        @media (max-width: 960px) {
          .editor-grid {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </form>
  );
}
