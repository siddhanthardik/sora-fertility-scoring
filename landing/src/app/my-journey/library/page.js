"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, Download, Search, ShoppingBag, CheckCircle2, Clock } from "lucide-react";
import { formatPriceMinorUnits, PRODUCT_TYPE_LABELS } from "@/lib/commerce/format";
import { DEFAULT_PRODUCT_COVER, resolveProductCover } from "@/lib/commerce/cover";
import {
  AlertBanner,
  EmptyState,
  JourneyPageHeader,
  JourneyStatCard,
  LoadingSkeleton,
} from "@/components/journey/JourneyPrimitives";
import styles from "../journey.module.css";

export default function MyLibraryPage() {
  const [items, setItems] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [downloadingId, setDownloadingId] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");

  useEffect(() => {
    let active = true;
    fetch("/api/my-journey/library")
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!active) return;
        if (!ok) {
          setError(data?.error || "Unable to load your library.");
          setLoading(false);
          return;
        }
        setItems(data.items || []);
        setOrders(data.orders || []);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError("Network error while loading your library.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleDownload(entitlementId) {
    setError("");
    setDownloadingId(entitlementId);
    try {
      const res = await fetch(`/api/my-journey/library/${entitlementId}/download`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to generate secure download link.");
        setDownloadingId("");
        return;
      }
      if (data.downloadUrl) {
        window.open(data.downloadUrl, "_blank", "noopener,noreferrer");
      }
    } catch {
      setError("Network error while preparing download.");
    } finally {
      setDownloadingId("");
    }
  }

  const categories = useMemo(() => {
    const set = new Set(items.map((item) => item.category).filter(Boolean));
    return Array.from(set);
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== "all" && item.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        String(item.productTitle || "").toLowerCase().includes(q) ||
        String(item.shortDescription || "").toLowerCase().includes(q) ||
        String(item.category || "").toLowerCase().includes(q)
      );
    });
  }, [items, searchQuery, categoryFilter]);

  const activeCount = items.filter((i) => i.accessStatus === "active").length;
  const downloadableCount = items.filter((i) => i.canDownload).length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      <JourneyPageHeader
        title="My Library"
        subtitle="Access your purchased SORA digital guides, fertility workbooks, and order receipts."
        breadcrumbs={[{ label: "Overview", href: "/my-journey" }, { label: "My Library" }]}
        actions={
          <Link href="/products" className={styles.btnSecondary}>
            <ShoppingBag size={15} /> Browse SORA Shop
          </Link>
        }
      />

      {error && <AlertBanner type="error" message={error} />}

      {!loading && items.length > 0 && (
        <section className={styles.statsGrid}>
          <JourneyStatCard
            label="Library Items"
            value={items.length}
            hint={`${activeCount} active entitlement${activeCount === 1 ? "" : "s"}`}
            tone="rose"
            icon={<BookOpen size={15} />}
          />
          <JourneyStatCard
            label="Ready to Download"
            value={downloadableCount}
            hint="Signed private download links"
            tone="sage"
            icon={<CheckCircle2 size={15} />}
          />
          <JourneyStatCard
            label="Total Orders"
            value={orders.length}
            hint="Recorded purchase history"
            tone="amber"
            icon={<Clock size={15} />}
          />
        </section>
      )}

      {!loading && items.length > 0 && (
        <section className={styles.card} style={{ padding: "14px 18px" }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ position: "relative", flex: "1 1 240px", maxWidth: "360px" }}>
              <Search
                size={15}
                style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", color: "#7D7075" }}
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search guides or topics..."
                className={styles.input}
                style={{ paddingLeft: "36px" }}
                aria-label="Search library items"
              />
            </div>

            {categories.length > 1 && (
              <div className={styles.tabGroup}>
                <button
                  type="button"
                  className={`${styles.tabBtn} ${categoryFilter === "all" ? styles.tabBtnActive : ""}`}
                  onClick={() => setCategoryFilter("all")}
                >
                  All ({items.length})
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`${styles.tabBtn} ${categoryFilter === cat ? styles.tabBtnActive : ""}`}
                    onClick={() => setCategoryFilter(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<BookOpen size={22} />}
          title="Your Digital Library is Empty"
          description="Any fertility workbooks, nutrition guides, or digital products you purchase from SORA Shop will appear here with instant secure downloads."
          action={
            <Link href="/products" className={styles.btnPrimary}>
              <ShoppingBag size={15} /> Explore Digital Guides
            </Link>
          }
        />
      ) : filteredItems.length === 0 ? (
        <EmptyState
          icon={<Search size={22} />}
          title="No Matching Guides Found"
          description="Try clearing your search or switching the category filter."
          action={
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={() => {
                setSearchQuery("");
                setCategoryFilter("all");
              }}
            >
              Reset Filters
            </button>
          }
        />
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "18px" }}>
          {filteredItems.map((item) => (
            <article
              key={item.entitlementId}
              className={styles.card}
              style={{ padding: 0, overflow: "hidden", display: "flex", flexDirection: "column" }}
            >
              <img
                src={resolveProductCover(item)}
                alt={item.productTitle}
                style={{
                  width: "100%",
                  height: "190px",
                  objectFit: "contain",
                  background: "#FAF7F2",
                  padding: "10px",
                  boxSizing: "border-box",
                  borderBottom: "1px solid #F1EAE4",
                }}
                onError={(e) => {
                  if (e.currentTarget.dataset.fallbackApplied) return;
                  e.currentTarget.dataset.fallbackApplied = "1";
                  e.currentTarget.src = DEFAULT_PRODUCT_COVER;
                }}
              />
              <div style={{ padding: "18px", display: "flex", flexDirection: "column", gap: "10px", flex: 1 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                  <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "#7C4D5B", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                    {PRODUCT_TYPE_LABELS[item.productType] || item.category || "Digital Guide"}
                  </span>
                  <span
                    className={styles.pill}
                    style={{
                      background: item.accessStatus === "active" ? "#EDF5F0" : "#FCE8E6",
                      color: item.accessStatus === "active" ? "#2E6045" : "#9E2A2B",
                      borderColor: item.accessStatus === "active" ? "#CBE0D3" : "#F3C3BF",
                    }}
                  >
                    {item.accessStatus === "active" ? "Active" : item.accessStatus}
                  </span>
                </div>

                <h2 style={{ margin: 0, fontFamily: "var(--font-display, sans-serif)", fontSize: "1.14rem", color: "#3C1628" }}>
                  {item.productTitle}
                </h2>
                <p style={{ margin: 0, fontSize: "0.86rem", color: "#6E5D63", lineHeight: 1.5 }}>
                  {item.shortDescription}
                </p>

                <div
                  style={{
                    marginTop: "auto",
                    paddingTop: "12px",
                    borderTop: "1px solid #F1EAE4",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "10px",
                  }}
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "0.78rem", color: "#7C6D73" }}>
                      Purchased {new Date(item.purchasedAt).toLocaleDateString("en-IN")}
                    </span>
                    {item.orderRef && (
                      <span style={{ fontSize: "0.74rem", color: "#5C4D52", fontWeight: 600 }}>
                        Order {item.orderRef}
                      </span>
                    )}
                  </div>
                  {item.canDownload ? (
                    <button
                      type="button"
                      disabled={downloadingId === item.entitlementId}
                      onClick={() => handleDownload(item.entitlementId)}
                      className={styles.btnPrimary}
                      style={{ padding: "8px 14px", fontSize: "0.82rem" }}
                    >
                      <Download size={14} />
                      {downloadingId === item.entitlementId ? "Preparing..." : `Download ${item.fileType || ""}`}
                    </button>
                  ) : (
                    <span style={{ fontSize: "0.78rem", color: "#8B7D82" }}>
                      {item.accessStatus === "active" ? "File pending" : "Access unavailable"}
                    </span>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {!loading && orders.length > 0 && (
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Order History &amp; Purchase Details</h2>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.86rem" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid #E5D7CE", textAlign: "left", color: "#5C4D52" }}>
                  <th style={{ padding: "10px 8px" }}>Order Ref</th>
                  <th style={{ padding: "10px 8px" }}>Product</th>
                  <th style={{ padding: "10px 8px" }}>Date</th>
                  <th style={{ padding: "10px 8px" }}>Amount</th>
                  <th style={{ padding: "10px 8px" }}>Status</th>
                  <th style={{ padding: "10px 8px" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((ord) => (
                  <tr key={ord.id} style={{ borderBottom: "1px solid #F4EDE7" }}>
                    <td style={{ padding: "10px 8px", fontWeight: 600, color: "#3C1628" }}>{ord.orderRef}</td>
                    <td style={{ padding: "10px 8px" }}>{ord.productTitle}</td>
                    <td style={{ padding: "10px 8px", color: "#6E5D63" }}>
                      {new Date(ord.createdAt).toLocaleDateString("en-IN")}
                    </td>
                    <td style={{ padding: "10px 8px", fontWeight: 600 }}>
                      {formatPriceMinorUnits(ord.totalPaise, ord.currency)}
                    </td>
                    <td style={{ padding: "10px 8px", textTransform: "capitalize" }}>{ord.status}</td>
                    <td style={{ padding: "10px 8px" }}>
                      {(ord.status === "pending" || ord.status === "failed") && ord.productSlug ? (
                        <Link
                          href={`/checkout?product=${encodeURIComponent(ord.productSlug)}`}
                          style={{ color: "#B85D6F", fontWeight: 600, textDecoration: "underline" }}
                        >
                          Retry Checkout
                        </Link>
                      ) : (
                        <span style={{ color: "#7C6D73" }}>—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
