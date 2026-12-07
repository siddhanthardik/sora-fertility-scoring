"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Download, ShoppingBag } from "lucide-react";
import { formatPriceMinorUnits } from "@/lib/commerce/format";

export default function CustomerLibraryPage() {
  const [items, setItems] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [downloadingId, setDownloadingId] = useState(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch("/api/my-journey/library");
        const data = await res.json().catch(() => ({}));
        if (!active) return;
        if (!res.ok || !data.success) {
          setError(data.message || "Unable to load your purchased products.");
        } else {
          setItems(data.items || []);
          setOrders(data.orders || []);
        }
      } catch {
        if (active) setError("Network error while loading your library.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  async function handleDownload(entitlementId) {
    setDownloadingId(entitlementId);
    setError("");
    try {
      const res = await fetch(`/api/my-journey/library/${entitlementId}/download`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success || !data.downloadUrl) {
        setError(data.message || "Unable to start download.");
      } else {
        window.open(data.downloadUrl, "_blank", "noopener,noreferrer");
      }
    } catch {
      setError("Network error while preparing your download.");
    } finally {
      setDownloadingId(null);
    }
  }

  return (
    <div style={{ display: "grid", gap: "20px" }}>
      <div>
        <h1 style={{ margin: "0 0 6px", color: "#3C1628", fontSize: "1.6rem" }}>My Digital Library</h1>
        <p style={{ margin: 0, color: "#6E5D63", fontSize: "0.95rem" }}>
          Access and download the SORA digital guides and toolkits you have purchased.
        </p>
      </div>

      {error && (
        <div style={{ background: "#FCE8E6", color: "#9E2A2B", padding: "12px 16px", borderRadius: "10px", fontSize: "0.9rem" }}>
          {error}
        </div>
      )}

      {loading ? (
        <div style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "14px", padding: "36px", textAlign: "center", color: "#6E5D63" }}>
          Loading your purchased products...
        </div>
      ) : items.length === 0 ? (
        <div style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "16px", padding: "40px 24px", textAlign: "center" }}>
          <ShoppingBag size={30} style={{ color: "#C48374", marginBottom: "10px" }} />
          <h2 style={{ margin: "0 0 8px", color: "#3C1628", fontSize: "1.12rem" }}>No purchased guides yet</h2>
          <p style={{ margin: "0 0 18px", color: "#6E5D63", fontSize: "0.92rem" }}>
            When you purchase a SORA digital guide or preparation toolkit, it will appear here for secure download.
          </p>
          <Link
            href="/products"
            style={{ display: "inline-block", padding: "10px 18px", borderRadius: "10px", background: "#3C1628", color: "#fff", textDecoration: "none", fontWeight: 600 }}
          >
            Browse Digital Guides
          </Link>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "18px" }}>
          {items.map((item) => (
            <div
              key={item.entitlementId}
              style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "16px", overflow: "hidden", display: "flex", flexDirection: "column" }}
            >
              <img
                src={item.coverImageUrl || "/hero-fertility.jpg"}
                alt={item.productTitle}
                style={{ width: "100%", height: "160px", objectFit: "cover" }}
              />
              <div style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "8px", flex: 1 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                  <span style={{ fontSize: "0.75rem", fontWeight: 600, color: "#7C4D5B" }}>{item.category}</span>
                  <span
                    style={{
                      fontSize: "0.74rem",
                      fontWeight: 600,
                      padding: "3px 8px",
                      borderRadius: "999px",
                      background: item.accessStatus === "active" ? "#E7F4EC" : "#FCE8E6",
                      color: item.accessStatus === "active" ? "#1B6E3D" : "#9E2A2B",
                    }}
                  >
                    {item.accessStatus === "active" ? "Active" : item.accessStatus}
                  </span>
                </div>

                <h2 style={{ margin: 0, fontSize: "1.04rem", color: "#3C1628" }}>{item.productTitle}</h2>
                <p style={{ margin: 0, fontSize: "0.84rem", color: "#6E5D63", lineHeight: 1.45 }}>
                  {item.shortDescription}
                </p>

                <div style={{ marginTop: "auto", paddingTop: "10px", borderTop: "1px solid #F1EAE4", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                  <span style={{ fontSize: "0.78rem", color: "#7C6D73" }}>
                    Purchased {new Date(item.purchasedAt).toLocaleDateString("en-IN")}
                  </span>
                  {item.canDownload ? (
                    <button
                      type="button"
                      disabled={downloadingId === item.entitlementId}
                      onClick={() => handleDownload(item.entitlementId)}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        padding: "8px 12px",
                        borderRadius: "9px",
                        border: "none",
                        background: "#3C1628",
                        color: "#fff",
                        fontSize: "0.82rem",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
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
            </div>
          ))}
        </div>
      )}

      {!loading && orders.length > 0 && (
        <section style={{ background: "#fff", border: "1px solid #E5D7CE", borderRadius: "16px", padding: "20px", marginTop: "8px" }}>
          <h2 style={{ margin: "0 0 14px", color: "#3C1628", fontSize: "1.12rem" }}>
            Order History &amp; Purchase Details
          </h2>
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
                          style={{ color: "#3C1628", fontWeight: 600, textDecoration: "underline" }}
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
