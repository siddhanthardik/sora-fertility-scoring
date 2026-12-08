"use client";

import { useCallback, useEffect, useState } from "react";
import { FileText, Plus, Settings, Trash2 } from "lucide-react";
import RichTextEditor from "@/app/components/RichTextEditor";
import {
  EmptyState,
  ErrorState,
  FormDialog,
  LoadingState,
  SuperadminShell,
} from "@/components/superadmin";

const EMPTY_BLOG = {
  slug: "",
  title: "",
  excerpt: "",
  content: "",
  author_name: "SORA Team",
  cover_image: "",
  published: false,
  category: "Fertility",
  meta_title: "",
  meta_description: "",
  meta_keywords: "",
  related_tool: "",
  published_at: null,
  faqs: [],
};

export default function SuperadminBlogsPage() {
  const [blogs, setBlogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editingBlog, setEditingBlog] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadBlogs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/superadmin/blogs");
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setError(data.message || "Failed to load blog posts.");
      } else {
        setBlogs(data.blogs || []);
      }
    } catch {
      setError("Network error while loading blog posts.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) loadBlogs();
    });
    return () => {
      active = false;
    };
  }, [loadBlogs]);

  async function saveBlog(e) {
    e.preventDefault();
    if (!editingBlog) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/superadmin/blogs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingBlog),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setError(data.message || "Failed to save blog post.");
        return;
      }
      setEditingBlog(null);
      setNotice("Blog post saved.");
      await loadBlogs();
    } finally {
      setSaving(false);
    }
  }

  async function handleCoverUpload(e) {
    const file = e.target.files?.[0];
    if (!file || !editingBlog) return;
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch("/api/superadmin/upload", { method: "POST", body: formData });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      setEditingBlog((prev) => ({ ...prev, cover_image: data.url }));
    } else {
      setError(data.message || "Image upload failed.");
    }
    e.target.value = "";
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
      title="Blog Management"
      subtitle="Author, schedule, optimize SEO metadata, and publish educational articles."
      actions={
        <button
          type="button"
          onClick={() => setEditingBlog({ ...EMPTY_BLOG })}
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
          <Plus size={16} /> New Blog Post
        </button>
      }
    >
      {error && <ErrorState message={error} onRetry={loadBlogs} />}
      {notice && (
        <div style={{ background: "#EDF2EE", border: "1px solid #C5D5CA", color: "#395745", padding: "10px 14px", borderRadius: "10px", marginBottom: "16px", fontSize: "0.88rem", fontWeight: 600 }}>
          {notice}
        </div>
      )}

      {loading ? (
        <LoadingState message="Loading blog posts..." />
      ) : blogs.length === 0 ? (
        <EmptyState title="No blog posts yet" description="Create your first educational article for /blog." />
      ) : (
        <div style={{ background: "#FFFFFF", border: "1px solid #E9E2D9", borderRadius: "14px", overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.87rem" }}>
            <thead>
              <tr style={{ background: "#FAF7F2", borderBottom: "1px solid #E9E2D9", textAlign: "left", color: "#5C5658" }}>
                <th style={{ padding: "12px 14px" }}>Article</th>
                <th style={{ padding: "12px 14px" }}>Category</th>
                <th style={{ padding: "12px 14px" }}>Status</th>
                <th style={{ padding: "12px 14px" }}>Created</th>
                <th style={{ padding: "12px 14px", textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {blogs.map((blog) => (
                <tr key={blog.id || blog.slug} style={{ borderBottom: "1px solid #F4EFE8" }}>
                  <td style={{ padding: "12px 14px" }}>
                    <div style={{ fontWeight: 700, color: "#3C1628" }}>{blog.title}</div>
                    <div style={{ fontSize: "0.78rem", color: "#7C6D73" }}>/{blog.slug}</div>
                  </td>
                  <td style={{ padding: "12px 14px" }}>{blog.category || "Fertility"}</td>
                  <td style={{ padding: "12px 14px" }}>
                    <span
                      style={{
                        padding: "3px 9px",
                        borderRadius: "999px",
                        fontSize: "0.76rem",
                        fontWeight: 600,
                        background: blog.published ? "#EDF2EE" : "#FEF9C3",
                        color: blog.published ? "#395745" : "#854D0E",
                      }}
                    >
                      {blog.published ? "Published" : "Draft"}
                    </span>
                  </td>
                  <td style={{ padding: "12px 14px", color: "#5C5658", fontSize: "0.82rem" }}>
                    {blog.created_at ? new Date(blog.created_at).toLocaleDateString("en-IN") : "-"}
                  </td>
                  <td style={{ padding: "12px 14px", textAlign: "right" }}>
                    <button
                      type="button"
                      onClick={() => setEditingBlog({ ...EMPTY_BLOG, ...blog })}
                      style={{ display: "inline-flex", alignItems: "center", gap: "5px", padding: "6px 10px", borderRadius: "8px", border: "1px solid #D6CCC0", background: "#FAF7F2", color: "#3C1628", fontWeight: 600, cursor: "pointer" }}
                    >
                      <Settings size={14} /> Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <FormDialog
        open={Boolean(editingBlog)}
        title={editingBlog?.id ? "Edit Blog Post" : "Create Blog Post"}
        onClose={() => setEditingBlog(null)}
        maxWidth="880px"
      >
        {editingBlog && (
          <form onSubmit={saveBlog} style={{ display: "grid", gap: "14px" }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
              <div>
                <label style={labelStyle}>Title *</label>
                <input
                  required
                  style={inputStyle}
                  value={editingBlog.title}
                  onChange={(e) => {
                    const nextTitle = e.target.value;
                    if (!editingBlog.id) {
                      const nextSlug = nextTitle
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, "-")
                        .replace(/(^-|-$)+/g, "");
                      setEditingBlog({ ...editingBlog, title: nextTitle, slug: nextSlug });
                    } else {
                      setEditingBlog({ ...editingBlog, title: nextTitle });
                    }
                  }}
                />
              </div>
              <div>
                <label style={labelStyle}>Slug *</label>
                <input
                  required
                  style={inputStyle}
                  value={editingBlog.slug}
                  onChange={(e) => setEditingBlog({ ...editingBlog, slug: e.target.value })}
                />
              </div>
            </div>

            <div>
              <label style={labelStyle}>Excerpt</label>
              <textarea
                rows={2}
                style={inputStyle}
                value={editingBlog.excerpt || ""}
                onChange={(e) => setEditingBlog({ ...editingBlog, excerpt: e.target.value })}
              />
            </div>

            <div>
              <label style={labelStyle}>Article Content</label>
              <RichTextEditor
                value={editingBlog.content || ""}
                onChange={(content) => setEditingBlog({ ...editingBlog, content })}
              />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
              <div>
                <label style={labelStyle}>Author Name</label>
                <input
                  style={inputStyle}
                  value={editingBlog.author_name || ""}
                  onChange={(e) => setEditingBlog({ ...editingBlog, author_name: e.target.value })}
                />
              </div>
              <div>
                <label style={labelStyle}>Cover Image URL</label>
                <div style={{ display: "flex", gap: "8px" }}>
                  <input
                    style={{ ...inputStyle, flex: 1 }}
                    value={editingBlog.cover_image || ""}
                    onChange={(e) => setEditingBlog({ ...editingBlog, cover_image: e.target.value })}
                  />
                  <label style={{ padding: "8px 12px", borderRadius: "8px", border: "1px solid #D6CCC0", background: "#FAF7F2", fontSize: "0.82rem", fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap" }}>
                    Upload
                    <input type="file" accept="image/*" hidden onChange={handleCoverUpload} />
                  </label>
                </div>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
              <div>
                <label style={labelStyle}>Category</label>
                <select
                  style={inputStyle}
                  value={editingBlog.category || "Fertility"}
                  onChange={(e) => setEditingBlog({ ...editingBlog, category: e.target.value })}
                >
                  <option value="Fertility">Fertility</option>
                  <option value="PCOS">PCOS</option>
                  <option value="Pregnancy">Pregnancy</option>
                  <option value="Egg Freezing">Egg Freezing</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Related Tool CTA</label>
                <select
                  style={inputStyle}
                  value={editingBlog.related_tool || ""}
                  onChange={(e) => setEditingBlog({ ...editingBlog, related_tool: e.target.value })}
                >
                  <option value="">None</option>
                  <option value="egg-freezing-planner">Egg Freezing Planner</option>
                  <option value="fertility-assessment">Fertility Assessment</option>
                  <option value="pcos-assessment">PCOS Assessment</option>
                  <option value="due-date-calculator">Due Date Calculator</option>
                  <option value="ovulation-calculator">Ovulation Calculator</option>
                </select>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
              <div>
                <label style={labelStyle}>SEO Meta Title</label>
                <input
                  style={inputStyle}
                  value={editingBlog.meta_title || ""}
                  onChange={(e) => setEditingBlog({ ...editingBlog, meta_title: e.target.value })}
                />
              </div>
              <div>
                <label style={labelStyle}>SEO Meta Keywords</label>
                <input
                  style={inputStyle}
                  value={editingBlog.meta_keywords || ""}
                  onChange={(e) => setEditingBlog({ ...editingBlog, meta_keywords: e.target.value })}
                />
              </div>
            </div>

            <div>
              <label style={labelStyle}>SEO Meta Description</label>
              <textarea
                rows={2}
                style={inputStyle}
                value={editingBlog.meta_description || ""}
                onChange={(e) => setEditingBlog({ ...editingBlog, meta_description: e.target.value })}
              />
            </div>

            <div style={{ borderTop: "1px solid #E9E2D9", paddingTop: "12px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                <span style={{ fontSize: "0.86rem", fontWeight: 700, color: "#3C1628" }}>FAQs</span>
                <button
                  type="button"
                  onClick={() =>
                    setEditingBlog({
                      ...editingBlog,
                      faqs: [...(editingBlog.faqs || []), { question: "", answer: "" }],
                    })
                  }
                  style={{ padding: "5px 10px", borderRadius: "7px", border: "1px solid #D6CCC0", background: "#FAF7F2", fontSize: "0.8rem", fontWeight: 600, cursor: "pointer" }}
                >
                  + Add FAQ
                </button>
              </div>
              {(editingBlog.faqs || []).map((faq, idx) => (
                <div key={idx} style={{ background: "#FAF7F2", padding: "10px", borderRadius: "8px", marginBottom: "8px", display: "grid", gap: "6px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: "0.76rem", fontWeight: 600 }}>FAQ #{idx + 1}</span>
                    <button
                      type="button"
                      onClick={() => {
                        const next = [...editingBlog.faqs];
                        next.splice(idx, 1);
                        setEditingBlog({ ...editingBlog, faqs: next });
                      }}
                      style={{ border: "none", background: "transparent", color: "#9E2A2B", cursor: "pointer" }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <input
                    style={inputStyle}
                    placeholder="Question"
                    value={faq.question || ""}
                    onChange={(e) => {
                      const next = [...editingBlog.faqs];
                      next[idx] = { ...next[idx], question: e.target.value };
                      setEditingBlog({ ...editingBlog, faqs: next });
                    }}
                  />
                  <textarea
                    rows={2}
                    style={inputStyle}
                    placeholder="Answer"
                    value={faq.answer || ""}
                    onChange={(e) => {
                      const next = [...editingBlog.faqs];
                      next[idx] = { ...next[idx], answer: e.target.value };
                      setEditingBlog({ ...editingBlog, faqs: next });
                    }}
                  />
                </div>
              ))}
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: "16px", alignItems: "center" }}>
              <label style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 600, fontSize: "0.9rem" }}>
                <input
                  type="checkbox"
                  checked={Boolean(editingBlog.published)}
                  onChange={(e) => setEditingBlog({ ...editingBlog, published: e.target.checked })}
                />
                Publish publicly
              </label>
              {editingBlog.published && (
                <input
                  type="datetime-local"
                  style={{ ...inputStyle, width: "auto" }}
                  value={
                    editingBlog.published_at
                      ? new Date(new Date(editingBlog.published_at).getTime() - new Date().getTimezoneOffset() * 60000)
                          .toISOString()
                          .slice(0, 16)
                      : ""
                  }
                  onChange={(e) =>
                    setEditingBlog({
                      ...editingBlog,
                      published_at: e.target.value ? new Date(e.target.value).toISOString() : null,
                    })
                  }
                />
              )}
            </div>

            <button
              type="submit"
              disabled={saving}
              style={{ padding: "11px 16px", borderRadius: "10px", border: "none", background: "#B85D6F", color: "#FFFFFF", fontWeight: 600, cursor: "pointer" }}
            >
              <FileText size={15} style={{ verticalAlign: "middle", marginRight: "6px" }} />
              {saving ? "Saving..." : "Save Blog Post"}
            </button>
          </form>
        )}
      </FormDialog>
    </SuperadminShell>
  );
}
