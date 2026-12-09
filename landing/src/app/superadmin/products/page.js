"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, FileCheck2, Pencil, Plus, Search, Trash2 } from "lucide-react";
import SuperadminShell from "@/components/SuperadminShell";
import { PRODUCT_CATEGORIES, formatPriceMinorUnits } from "@/lib/commerce/format";
import { PRODUCT_STATUSES } from "@/lib/commerce/admin";

const STATUS_BADGES = {
  published: { bg: "#E7F4EC", color: "#1B6E3D", label: "Published" },
  draft: { bg: "#F3EFEA", color: "#5C4D52", label: "Draft" },
  unpublished: { bg: "#FEF9C3", color: "#854D0E", label: "Unpublished" },
  archived: { bg: "#FCE8E6", color: "#9E2A2B", label: "Archived" },
};

function ProductsListContent() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sessionExpired, setSessionExpired] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });

  async function fetchProducts(targetPage = page) {
    setLoading(true);
    setError("");
    setSessionExpired(false);
    try {
      const qs = new URLSearchParams({
        search,
        category,
        status,
        page: String(targetPage),
        limit: "15",
      });
      const res = await fetch(`/api/superadmin/commerce/products?${qs.toString()}`, {
        credentials: "include",
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setSessionExpired(true);
        setError("Your Superadmin session has expired. Please sign in again to manage digital products.");
      } else if (res.status === 403) {
        setError(data.message || "Access denied (403): insufficient permissions.");
      } else if (!res.ok || !data.success) {
        setError(data.message || "Failed to load digital products.");
      } else {
        setProducts(data.products || []);
        setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
      }
    } catch {
      setError("Network error while loading products.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) fetchProducts(1);
    });
    return () => {
      cancelled = true;
    };
  }, [category, status]);

  async function toggleStatus(product) {
    const nextStatus = product.status === "published" ? "unpublished" : "published";
    const res = await fetch(`/api/superadmin/commerce/products/${product.id}`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {
      setSessionExpired(true);
      setError("Your Superadmin session has expired. Please sign in again.");
      return;
    }
    if (res.ok && data.success) {
      fetchProducts(page);
    } else {
      setError(data.message || "Failed to update product status.");
    }
  }

  async function handleRemoveProduct(product) {
    const confirmed = window.confirm(
      `Remove "${product.title}"? If it has existing customer orders, it will be safely archived.`
    );
    if (!confirmed) return;
    const res = await fetch(`/api/superadmin/commerce/products/${product.id}`, {
      method: "DELETE",
      credentials: "include",
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {
      setSessionExpired(true);
      setError("Your Superadmin session has expired. Please sign in again.");
      return;
    }
    if (res.ok && data.success) {
      fetchProducts(page);
    } else {
      setError(data.message || "Failed to remove product.");
    }
  }

  return (
    <>
      <div style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "16px", marginBottom: "18px", display: "flex", flexWrap: "wrap", gap: "12px", alignItems: "center" }}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            fetchProducts(1);
          }}
          style={{ display: "flex", gap: "8px", flex: "1 1 260px" }}
        >
          <div style={{ position: "relative", flex: 1 }}>
            <Search size={16} style={{ position: "absolute", left: "11px", top: "50%", transform: "translateY(-50%)", color: "#7C6D73" }} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title or slug..."
              style={{ width: "100%", padding: "9px 12px 9px 34px", borderRadius: "8px", border: "1px solid #D8C7BE", boxSizing: "border-box" }}
            />
          </div>
          <button type="submit" style={{ padding: "9px 14px", borderRadius: "8px", border: "1px solid #D8C7BE", background: "#FAF6F2", color: "#3C1628", fontWeight: 600, cursor: "pointer" }}>
            Search
          </button>
        </form>

        <select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(1);
          }}
          style={{ padding: "9px 12px", borderRadius: "8px", border: "1px solid #D8C7BE", background: "#fff" }}
        >
          <option value="all">All Categories</option>
          {PRODUCT_CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>

        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          style={{ padding: "9px 12px", borderRadius: "8px", border: "1px solid #D8C7BE", background: "#fff" }}
        >
          <option value="all">All Statuses</option>
          {PRODUCT_STATUSES.map((s) => (
            <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
          ))}
        </select>
      </div>

      {error && (
        <div style={{ background: "#FCE8E6", color: "#9E2A2B", padding: "14px 16px", borderRadius: "10px", marginBottom: "16px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
          <span>{error}</span>
          {sessionExpired && (
            <Link
              href="/superadmin/login?next=%2Fsuperadmin%2Fproducts"
              style={{ padding: "6px 12px", borderRadius: "8px", background: "#9E2A2B", color: "#fff", textDecoration: "none", fontWeight: 600, fontSize: "0.84rem" }}
            >
              Sign In Again
            </Link>
          )}
        </div>
      )}

      {loading ? (
        <div style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "40px", textAlign: "center", color: "#6E5D63" }}>
          Loading digital products...
        </div>
      ) : products.length === 0 ? (
        <div style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "48px 24px", textAlign: "center" }}>
          <h2 style={{ margin: "0 0 8px", color: "#3C1628", fontSize: "1.1rem" }}>No digital products found</h2>
          <p style={{ margin: "0 0 18px", color: "#6E5D63", fontSize: "0.92rem" }}>
            Create your first digital guide, toolkit, or educational programme for the SORA storefront.
          </p>
          <Link href="/superadmin/products/new" style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "10px 16px", borderRadius: "10px", background: "#3C1628", color: "#fff", textDecoration: "none", fontWeight: 600 }}>
            <Plus size={16} /> Create Digital Product
          </Link>
        </div>
      ) : (
        <div style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.88rem" }}>
            <thead>
              <tr style={{ background: "#FAF6F2", borderBottom: "1px solid #E5D7CE", textAlign: "left", color: "#5C4D52" }}>
                <th style={{ padding: "12px 14px" }}>Product</th>
                <th style={{ padding: "12px 14px" }}>Category</th>
                <th style={{ padding: "12px 14px" }}>Price</th>
                <th style={{ padding: "12px 14px" }}>Status</th>
                <th style={{ padding: "12px 14px" }}>File</th>
                <th style={{ padding: "12px 14px" }}>Sales</th>
                <th style={{ padding: "12px 14px" }}>Revenue</th>
                <th style={{ padding: "12px 14px" }}>Updated</th>
                <th style={{ padding: "12px 14px" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const badge = STATUS_BADGES[p.status] || STATUS_BADGES.draft;
                return (
                  <tr key={p.id} style={{ borderBottom: "1px solid #F1EAE4" }}>
                    <td style={{ padding: "12px 14px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <img
                          src={p.cover_image_url || "/hero-fertility.jpg"}
                          alt={p.title}
                          style={{ width: "44px", height: "44px", borderRadius: "8px", objectFit: "cover", border: "1px solid #EAE0D8", flexShrink: 0 }}
                        />
                        <div>
                          <div style={{ fontWeight: 600, color: "#3C1628" }}>{p.title}</div>
                          <div style={{ fontSize: "0.78rem", color: "#7C6D73" }}>/{p.slug}</div>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: "12px 14px" }}>{p.category}</td>
                    <td style={{ padding: "12px 14px", fontWeight: 600 }}>
                      {formatPriceMinorUnits(p.price_paise, p.currency)}
                    </td>
                    <td style={{ padding: "12px 14px" }}>
                      <span style={{ padding: "4px 9px", borderRadius: "999px", fontSize: "0.76rem", fontWeight: 600, background: badge.bg, color: badge.color }}>
                        {badge.label}
                      </span>
                    </td>
                    <td style={{ padding: "12px 14px" }}>
                      {p.has_file ? (
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", color: "#1B6E3D", fontSize: "0.8rem", fontWeight: 600 }}>
                          <FileCheck2 size={14} /> {p.file_info?.extension?.toUpperCase() || "Attached"}
                        </span>
                      ) : (
                        <span style={{ color: "#9E2A2B", fontSize: "0.8rem" }}>Missing</span>
                      )}
                    </td>
                    <td style={{ padding: "12px 14px" }}>{p.sales_count}</td>
                    <td style={{ padding: "12px 14px", fontWeight: 600 }}>
                      {formatPriceMinorUnits(p.revenue_paise, "INR")}
                    </td>
                    <td style={{ padding: "12px 14px", color: "#6E5D63", fontSize: "0.8rem" }}>
                      {p.updated_at ? new Date(p.updated_at).toLocaleDateString("en-IN") : "-"}
                    </td>
                    <td style={{ padding: "12px 14px" }}>
                      <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                        <Link
                          href={`/superadmin/products/${p.id}/edit`}
                          style={{ display: "inline-flex", alignItems: "center", gap: "4px", padding: "5px 9px", borderRadius: "7px", border: "1px solid #D8C7BE", color: "#3C1628", textDecoration: "none", fontSize: "0.8rem", fontWeight: 600 }}
                        >
                          <Pencil size={13} /> Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() => toggleStatus(p)}
                          style={{ padding: "5px 9px", borderRadius: "7px", border: "1px solid #D8C7BE", background: "#FAF6F2", color: "#3C1628", fontSize: "0.8rem", fontWeight: 600, cursor: "pointer" }}
                        >
                          {p.status === "published" ? "Unpublish" : "Publish"}
                        </button>
                        <Link
                          href={p.status === "published" ? `/products/${p.slug}` : `/superadmin/products/${p.id}/preview`}
                          target="_blank"
                          style={{ display: "inline-flex", alignItems: "center", gap: "4px", padding: "5px 9px", borderRadius: "7px", border: "1px solid #D8C7BE", color: "#3C1628", textDecoration: "none", fontSize: "0.8rem" }}
                        >
                          <ExternalLink size={13} /> Preview
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleRemoveProduct(p)}
                          title="Archive or delete product"
                          style={{ display: "inline-flex", alignItems: "center", gap: "4px", padding: "5px 9px", borderRadius: "7px", border: "1px solid #E5B9B7", background: "#FDF4F4", color: "#9E2A2B", fontSize: "0.8rem", fontWeight: 600, cursor: "pointer" }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {pagination.totalPages > 1 && (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 16px", borderTop: "1px solid #EAE0D8" }}>
              <span style={{ fontSize: "0.84rem", color: "#6E5D63" }}>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} products)
              </span>
              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => {
                    const prev = pagination.page - 1;
                    setPage(prev);
                    fetchProducts(prev);
                  }}
                  style={{ padding: "6px 12px", borderRadius: "7px", border: "1px solid #D8C7BE", background: "#fff", cursor: "pointer" }}
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => {
                    const next = pagination.page + 1;
                    setPage(next);
                    fetchProducts(next);
                  }}
                  style={{ padding: "6px 12px", borderRadius: "7px", border: "1px solid #D8C7BE", background: "#fff", cursor: "pointer" }}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}

export default function SuperadminProductsPage() {
  return (
    <SuperadminShell
      title="Digital Products"
      subtitle="Create, price, attach private PDF/ZIP files, and publish consumer digital products."
      actions={
        <Link
          href="/superadmin/products/new"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "7px",
            padding: "10px 16px",
            borderRadius: "10px",
            background: "#3C1628",
            color: "#fff",
            textDecoration: "none",
            fontWeight: 600,
            fontSize: "0.9rem",
          }}
        >
          <Plus size={16} /> New Digital Product
        </Link>
      }
    >
      <ProductsListContent />
    </SuperadminShell>
  );
}
