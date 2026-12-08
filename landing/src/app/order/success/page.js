"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Download, FileText, ShieldAlert } from "lucide-react";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import { formatPriceMinorUnits } from "@/lib/commerce/format";
import styles from "../../checkout/checkout.module.css";

function OrderSuccessContent() {
  const searchParams = useSearchParams();
  const orderRef = searchParams.get("order") || "";
  const token = searchParams.get("token") || "";

  const [state, setState] = useState({ loading: true, error: "", order: null, fulfillment: null });

  useEffect(() => {
    let active = true;
    async function loadOrder() {
      if (!orderRef || !token) {
        if (active) {
          setState({
            loading: false,
            error: "Missing order reference or verification token. Access cannot be granted from URL parameters alone.",
            order: null,
            fulfillment: null,
          });
        }
        return;
      }

      try {
        const orderRes = await fetch(
          `/api/commerce/orders/${encodeURIComponent(orderRef)}?token=${encodeURIComponent(token)}`
        );
        const orderData = await orderRes.json();

        if (!orderRes.ok || !orderData.success) {
          throw new Error(orderData.message || "Unable to verify order status.");
        }

        let fulfillment = null;
        if (orderData.order.status === "paid" && orderData.order.hasActiveEntitlement) {
          const fulRes = await fetch(
            `/api/commerce/fulfillment/${encodeURIComponent(orderRef)}?token=${encodeURIComponent(token)}`
          );
          const fulData = await fulRes.json();
          if (fulRes.ok && fulData.success) {
            fulfillment = fulData.fulfillment;
          }
        }

        if (active) {
          setState({ loading: false, error: "", order: orderData.order, fulfillment });
        }
      } catch (err) {
        if (active) {
          setState({
            loading: false,
            error: err.message || "Unable to verify order.",
            order: null,
            fulfillment: null,
          });
        }
      }
    }
    loadOrder();
    return () => {
      active = false;
    };
  }, [orderRef, token]);

  return (
    <main className={styles.main}>
      <div className={styles.card}>
        {state.loading && <p>Verifying your order status...</p>}

        {!state.loading && state.error && (
          <div>
            <div className={styles.errorBanner} role="alert">
              <ShieldAlert size={18} style={{ verticalAlign: "middle", marginRight: "8px" }} />
              {state.error}
            </div>
            <Link href="/products" className={styles.backLink}>
              Return to Digital Guides
            </Link>
          </div>
        )}

        {!state.loading && state.order && (
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "14px", color: "#395745" }}>
              <CheckCircle2 size={26} aria-hidden="true" />
              <h1 className={styles.title} style={{ margin: 0 }}>
                {state.order.status === "paid" ? "Order Confirmed" : `Order Status: ${state.order.status}`}
              </h1>
            </div>

            <div className={styles.summaryRow}>
              <span>Order Reference</span>
              <strong>{state.order.orderRef}</strong>
            </div>
            <div className={styles.summaryRow}>
              <span>Payment Status</span>
              <strong style={{ textTransform: "capitalize" }}>{state.order.status}</strong>
            </div>
            <div className={styles.summaryRow}>
              <span>Total Paid</span>
              <strong>{formatPriceMinorUnits(state.order.totalPaise, state.order.currency)}</strong>
            </div>

            {state.fulfillment ? (
              <div style={{ marginTop: "24px", display: "grid", gap: "14px" }}>
                {(Array.isArray(state.fulfillment.items) && state.fulfillment.items.length > 0
                  ? state.fulfillment.items
                  : [
                      {
                        title: state.fulfillment.productTitle,
                        description: state.fulfillment.description,
                        whatYouReceive: state.fulfillment.whatYouReceive,
                        downloadUrl: state.fulfillment.downloadUrl,
                      },
                    ]
                ).map((item, itemIdx) => (
                  <div
                    key={item.slug || itemIdx}
                    style={{
                      padding: "20px",
                      background: "#faf7f2",
                      borderRadius: "14px",
                      border: "1px solid #e9e2d9",
                    }}
                  >
                    <h2
                      style={{
                        margin: "0 0 8px 0",
                        fontSize: "1.12rem",
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                      }}
                    >
                      <FileText size={18} aria-hidden="true" />
                      {item.title}
                    </h2>
                    {item.description && (
                      <p
                        style={{
                          margin: "0 0 12px 0",
                          color: "#5c5658",
                          fontSize: "0.92rem",
                          lineHeight: 1.6,
                        }}
                      >
                        {item.description}
                      </p>
                    )}
                    {Array.isArray(item.whatYouReceive) && item.whatYouReceive.length > 0 && (
                      <ul
                        style={{
                          margin: "0 0 14px 0",
                          paddingLeft: "18px",
                          color: "#242124",
                          fontSize: "0.9rem",
                        }}
                      >
                        {item.whatYouReceive.map((line, idx) => (
                          <li key={idx} style={{ marginBottom: "5px" }}>
                            {line}
                          </li>
                        ))}
                      </ul>
                    )}
                    {item.downloadUrl ? (
                      <a
                        href={item.downloadUrl}
                        className={styles.submitBtn}
                        style={{ textDecoration: "none", width: "auto" }}
                      >
                        <Download size={16} aria-hidden="true" /> Download {item.title}
                      </a>
                    ) : (
                      <p
                        style={{
                          margin: 0,
                          fontSize: "0.85rem",
                          color: "#5e7c6b",
                          fontWeight: 600,
                        }}
                      >
                        Entitlement active. Your digital resource is unlocked in My Library.
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className={styles.errorBanner} style={{ marginTop: "20px" }}>
                Active entitlement is not available for this order status.
                {state.order.status === "pending" && (
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch("/api/commerce/reconcile", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ orderRef: state.order.orderRef }),
                      });
                      window.location.reload();
                    }}
                    style={{ marginLeft: "12px", padding: "6px 12px", borderRadius: "8px", border: "1px solid #3C1628", background: "#fff", cursor: "pointer", fontWeight: 600 }}
                  >
                    Refresh Payment Status
                  </button>
                )}
              </div>
            )}

            <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", marginTop: "20px" }}>
              <Link href="/my-journey/library" className={styles.backLink}>
                Open in My Library
              </Link>
              <Link href="/products" className={styles.backLink}>
                Browse More Guides
              </Link>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

export default function OrderSuccessPage() {
  return (
    <div className={styles.container}>
      <Navbar />
      <Suspense fallback={<main className={styles.main}><div className={styles.card}>Loading order...</div></main>}>
        <OrderSuccessContent />
      </Suspense>
      <Footer />
    </div>
  );
}
