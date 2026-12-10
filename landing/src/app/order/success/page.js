"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BookOpen, CheckCircle2, ChevronDown, Download, ShieldAlert } from "lucide-react";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import MarkdownContent from "@/components/commerce/MarkdownContent";
import { formatPriceMinorUnits, PRODUCT_TYPE_LABELS } from "@/lib/commerce/format";
import { DEFAULT_PRODUCT_COVER, resolveProductCover } from "@/lib/commerce/cover";
import OrderOnboardingCard from "./OrderOnboardingCard";
import styles from "./order-success.module.css";

function OrderSuccessContent() {
  const searchParams = useSearchParams();
  const orderRef = searchParams.get("order") || "";
  const token = searchParams.get("token") || "";

  const [state, setState] = useState({
    loading: true,
    error: "",
    order: null,
    viewer: { authenticated: false, matchesOrderEmail: false },
    fulfillment: null,
  });
  const [downloadingSlug, setDownloadingSlug] = useState("");
  const [downloadError, setDownloadError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadOrder() {
      if (!orderRef || !token) {
        if (active) {
          setState({
            loading: false,
            error: "Missing order reference or verification token. Access cannot be granted from URL parameters alone.",
            order: null,
            viewer: { authenticated: false, matchesOrderEmail: false },
            fulfillment: null,
          });
        }
        return;
      }

      try {
        const orderRes = await fetch(
          `/api/commerce/orders/${encodeURIComponent(orderRef)}?token=${encodeURIComponent(token)}`,
          { cache: "no-store" }
        );
        const orderData = await orderRes.json();

        if (!orderRes.ok || !orderData.success) {
          throw new Error(orderData.message || "Unable to verify order status.");
        }

        let fulfillment = null;
        if (orderData.order.status === "paid" && orderData.order.hasActiveEntitlement) {
          const fulRes = await fetch(
            `/api/commerce/fulfillment/${encodeURIComponent(orderRef)}?token=${encodeURIComponent(token)}`,
            { cache: "no-store" }
          );
          const fulData = await fulRes.json();
          if (fulRes.ok && fulData.success) {
            fulfillment = fulData.fulfillment;
          }
        }

        if (active) {
          setState({
            loading: false,
            error: "",
            order: orderData.order,
            viewer: orderData.viewer || { authenticated: false, matchesOrderEmail: false },
            fulfillment,
          });
        }
      } catch (err) {
        if (active) {
          setState({
            loading: false,
            error: err.message || "Unable to verify order.",
            order: null,
            viewer: { authenticated: false, matchesOrderEmail: false },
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

  // Regenerate a fresh expiring signed URL on demand so expired links recover cleanly
  async function handleSecureDownload(targetSlug) {
    setDownloadError("");
    setDownloadingSlug(targetSlug || "__primary__");
    try {
      const fulRes = await fetch(
        `/api/commerce/fulfillment/${encodeURIComponent(orderRef)}?token=${encodeURIComponent(token)}`,
        { cache: "no-store" }
      );
      const fulData = await fulRes.json().catch(() => ({}));
      if (!fulRes.ok || !fulData.success || !fulData.fulfillment) {
        throw new Error(fulData.message || "Unable to generate secure download link.");
      }

      const itemsList = Array.isArray(fulData.fulfillment.items) ? fulData.fulfillment.items : [];
      const matched =
        (targetSlug && itemsList.find((entry) => entry.slug === targetSlug)) ||
        itemsList[0] ||
        fulData.fulfillment;

      if (!matched?.downloadUrl) {
        throw new Error("Download file is not yet available for this product.");
      }

      setState((prev) => ({ ...prev, fulfillment: fulData.fulfillment }));
      window.open(matched.downloadUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      setDownloadError(err.message || "Unable to prepare your download right now.");
    } finally {
      setDownloadingSlug("");
    }
  }

  const items = state.fulfillment
    ? Array.isArray(state.fulfillment.items) && state.fulfillment.items.length > 0
      ? state.fulfillment.items
      : [
          {
            title: state.fulfillment.productTitle,
            slug: state.fulfillment.items?.[0]?.slug || "guide",
            productType: state.fulfillment.productType || "digital_guide",
            coverImageUrl: state.fulfillment.coverImageUrl || DEFAULT_PRODUCT_COVER,
            shortDescription: state.fulfillment.shortDescription || "",
            description: state.fulfillment.description || "",
            whatYouReceive: state.fulfillment.whatYouReceive || [],
            downloadUrl: state.fulfillment.downloadUrl || null,
          },
        ]
    : [];

  const primaryItem = items[0] || null;

  return (
    <main className={styles.main}>
      {state.loading && (
        <div className={styles.card}>
          <p style={{ margin: 0, color: "#5c5658" }}>Verifying your order status...</p>
        </div>
      )}

      {!state.loading && state.error && (
        <div className={styles.card}>
          <div className={styles.errorBanner} role="alert">
            <ShieldAlert size={18} style={{ verticalAlign: "middle", marginRight: "8px" }} />
            {state.error}
          </div>
          <Link href="/products" className={styles.textLink}>
            Return to Digital Guides
          </Link>
        </div>
      )}

      {!state.loading && state.order && (
        <div className={styles.stack}>
          {/* Section A: Order Confirmation */}
          <section className={styles.card} aria-label="Order confirmation">
            <div className={styles.headerRow}>
              <span className={styles.successIcon} aria-hidden="true">
                <CheckCircle2 size={24} />
              </span>
              <div>
                <h1 className={styles.title}>
                  {state.order.status === "paid"
                    ? "Order Confirmed"
                    : `Order Status: ${state.order.status}`}
                </h1>
                <p className={styles.subtitle}>
                  Thank you for your purchase. Your digital access details are ready below.
                </p>
              </div>
            </div>

            <div className={styles.metaGrid}>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>Order Reference</span>
                <span className={styles.metaValue}>{state.order.orderRef}</span>
              </div>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>Payment Status</span>
                <span className={styles.metaValue} style={{ textTransform: "capitalize" }}>
                  {state.order.status}
                </span>
              </div>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>Total Paid</span>
                <span className={styles.metaValue}>
                  {formatPriceMinorUnits(state.order.totalPaise, state.order.currency)}
                </span>
              </div>
            </div>

            {/* Section B: Purchased Product(s) */}
            {state.fulfillment && items.length > 0 ? (
              <>
                {items.map((item, idx) => (
                  <div key={item.slug || idx} className={styles.productCard}>
                    <img
                      src={resolveProductCover(item)}
                      alt={item.title}
                      className={styles.coverThumb}
                      onError={(e) => {
                        if (e.currentTarget.dataset.fallbackApplied) return;
                        e.currentTarget.dataset.fallbackApplied = "1";
                        e.currentTarget.src = DEFAULT_PRODUCT_COVER;
                      }}
                    />
                    <div className={styles.productMeta}>
                      <div className={styles.badgeRow}>
                        <span className={styles.typeBadge}>
                          {PRODUCT_TYPE_LABELS[item.productType] || "Digital Guide"}
                        </span>
                        <span className={styles.statusBadge}>Active Access</span>
                      </div>
                      <h2 className={styles.productTitle}>{item.title}</h2>
                      {item.shortDescription && (
                        <p className={styles.shortSummary}>{item.shortDescription}</p>
                      )}
                    </div>
                  </div>
                ))}

                {/* Section C: Customer Action Buttons (immediately after confirmation & product) */}
                {downloadError && (
                  <div className={styles.errorBanner} role="alert" style={{ marginTop: "14px", marginBottom: 0 }}>
                    {downloadError}
                  </div>
                )}

                <div className={styles.actionBar}>
                  {items.length === 1 ? (
                    <button
                      type="button"
                      disabled={!primaryItem?.downloadUrl || downloadingSlug === (primaryItem?.slug || "__primary__")}
                      onClick={() => handleSecureDownload(primaryItem?.slug)}
                      className={styles.primaryBtn}
                    >
                      <Download size={17} aria-hidden="true" />
                      {downloadingSlug === (primaryItem?.slug || "__primary__")
                        ? "Preparing Secure Link..."
                        : "Download Your Handbook"}
                    </button>
                  ) : (
                    items.map((item, idx) => (
                      <button
                        key={item.slug || idx}
                        type="button"
                        disabled={!item.downloadUrl || downloadingSlug === item.slug}
                        onClick={() => handleSecureDownload(item.slug)}
                        className={styles.primaryBtn}
                      >
                        <Download size={17} aria-hidden="true" />
                        {downloadingSlug === item.slug
                          ? "Preparing..."
                          : `Download ${item.title}`}
                      </button>
                    ))
                  )}

                  <Link href="/my-journey/library" className={styles.secondaryBtn}>
                    <BookOpen size={16} aria-hidden="true" />
                    Open in My Library
                  </Link>

                  <Link href="/products" className={styles.textLink}>
                    Browse More Guides
                  </Link>
                </div>

                {/* Section E: Concise What You Receive + Expandable Formatted Description */}
                {items.map((item, idx) => {
                  const hasBullets = Array.isArray(item.whatYouReceive) && item.whatYouReceive.length > 0;
                  const hasDescription = Boolean(String(item.description || "").trim());
                  if (!hasBullets && !hasDescription) return null;

                  return (
                    <div key={`details-${item.slug || idx}`} className={styles.detailsBox}>
                      {hasBullets && (
                        <>
                          <p style={{ margin: "0 0 6px 0", fontSize: "0.9rem", fontWeight: 700, color: "#3c1628" }}>
                            What&apos;s Included{items.length > 1 ? ` in ${item.title}` : ""}
                          </p>
                          <ul className={styles.receiveList}>
                            {item.whatYouReceive.map((line, lineIdx) => (
                              <li key={lineIdx}>{line}</li>
                            ))}
                          </ul>
                        </>
                      )}

                      {hasDescription && (
                        <details style={{ marginTop: hasBullets ? "12px" : 0 }}>
                          <summary className={styles.detailsSummary}>
                            <ChevronDown size={16} aria-hidden="true" />
                            View Full Guide Overview{items.length > 1 ? ` (${item.title})` : ""}
                          </summary>
                          <div className={styles.detailsBody}>
                            <MarkdownContent content={item.description} compact />
                          </div>
                        </details>
                      )}
                    </div>
                  );
                })}
              </>
            ) : (
              <div className={styles.errorBanner} style={{ marginTop: "20px", marginBottom: 0 }}>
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
                    style={{
                      marginLeft: "12px",
                      padding: "6px 12px",
                      borderRadius: "8px",
                      border: "1px solid #3C1628",
                      background: "#fff",
                      cursor: "pointer",
                      fontWeight: 600,
                    }}
                  >
                    Refresh Payment Status
                  </button>
                )}
              </div>
            )}
          </section>

          {/* Section D: Post-Purchase Account Onboarding (only for verified paid orders) */}
          {state.order.status === "paid" && state.order.hasActiveEntitlement && (
            <OrderOnboardingCard
              orderRef={state.order.orderRef}
              customerEmail={state.order.customerEmail}
              hasAccount={state.order.hasAccount}
              isClaimed={state.order.isClaimed}
              viewer={state.viewer}
            />
          )}
        </div>
      )}
    </main>
  );
}

export default function OrderSuccessPage() {
  return (
    <div className={styles.pageWrap}>
      <Navbar />
      <Suspense
        fallback={
          <main className={styles.main}>
            <div className={styles.card}>Loading order confirmation...</div>
          </main>
        }
      >
        <OrderSuccessContent />
      </Suspense>
      <Footer />
    </div>
  );
}
