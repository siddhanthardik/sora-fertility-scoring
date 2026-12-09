"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Script from "next/script";
import { ArrowLeft, Lock, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { formatPriceMinorUnits, PRODUCT_TYPE_LABELS } from "@/lib/commerce/format";
import {
  reconcileCartItemsWithCatalog,
  resolveUnitPricePaise,
  useDigitalCart,
} from "@/lib/commerce/cart";
import { resolveProductCover } from "@/lib/commerce/cover";
import styles from "./checkout.module.css";

const CHECKOUT_FETCH_TIMEOUT_MS = 20000;

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = CHECKOUT_FETCH_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      credentials: "include",
      cache: "no-store",
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    return { res, data };
  } catch (err) {
    if (err?.name === "AbortError") {
      const timeoutErr = new Error(
        "Payment initialization took too long to respond. Please click Retry to try again."
      );
      timeoutErr.isTimeout = true;
      throw timeoutErr;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export default function ClientCheckout({
  product = null,
  cartMode = false,
  catalogProducts = [],
  initialEmail = "",
}) {
  const router = useRouter();
  const cart = useDigitalCart();
  const [customerEmail, setCustomerEmail] = useState(initialEmail);
  const [customerName, setCustomerName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [razorpayScriptState, setRazorpayScriptState] = useState(() =>
    typeof window !== "undefined" && typeof window.Razorpay === "function" ? "ready" : "loading"
  );

  // Heal stale localStorage cart items (e.g. legacy ₹0 entries) against authoritative published catalog
  useEffect(() => {
    if (!cartMode || !cart.hydrated || catalogProducts.length === 0) return;
    cart.syncWithCatalog(catalogProducts);
  }, [cartMode, cart.hydrated, catalogProducts, cart.syncWithCatalog]);

  const { checkoutItems, unavailableItems } = useMemo(() => {
    if (product) {
      const unitPrice = resolveUnitPricePaise(product);
      if (unitPrice === null) {
        return { checkoutItems: [], unavailableItems: [product] };
      }
      return {
        checkoutItems: [
          {
            id: product.id,
            slug: product.slug,
            title: product.title,
            quantity: 1,
            priceAmount: unitPrice,
            price_paise: unitPrice,
            currency: String(product.currency || "INR").toUpperCase(),
            productType: product.productType || product.product_type || "digital_guide",
            coverImageUrl: product.coverImageUrl || product.cover_image_url || "",
            category: product.category || "",
          },
        ],
        unavailableItems: [],
      };
    }

    if (!cartMode) return { checkoutItems: [], unavailableItems: [] };

    const { items: reconciled, unavailableItems: removed } = reconcileCartItemsWithCatalog(
      cart.items,
      catalogProducts
    );
    const valid = reconciled.filter((item) => resolveUnitPricePaise(item) !== null);
    const invalidPrice = reconciled.filter((item) => resolveUnitPricePaise(item) === null);
    return {
      checkoutItems: valid,
      unavailableItems: [...removed, ...invalidPrice],
    };
  }, [product, cartMode, catalogProducts, cart.items]);

  const totalPaise = checkoutItems.reduce(
    (sum, item) => sum + (resolveUnitPricePaise(item) || 0) * Math.max(1, Number(item.quantity) || 1),
    0
  );
  const primaryCurrency = checkoutItems[0]?.currency || "INR";

  if (cartMode && !cart.hydrated) {
    return (
      <div className={styles.container}>
        <Navbar />
        <main className={styles.main}>
          <div className={styles.card}>
            <p className={styles.subtitle} style={{ marginBottom: 0 }}>
              Loading your cart items...
            </p>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (checkoutItems.length === 0) {
    return (
      <div className={styles.container}>
        <Navbar />
        <main className={styles.main}>
          <div className={styles.card}>
            <h1 className={styles.title}>
              {cartMode ? "Your cart is empty." : "Product unavailable for checkout"}
            </h1>
            <p className={styles.subtitle}>
              {cartMode
                ? unavailableItems.length > 0
                  ? "The items previously in your cart are currently unavailable or unpublished. Return to the Digital Store to choose an active guide."
                  : "Add guides or workbooks from the SORA Digital Store to begin checkout."
                : "No active published product was found for checkout. Browse our Digital Store to select a guide."}
            </p>
            <Link
              href="/products"
              className={styles.submitBtn}
              style={{ textDecoration: "none", width: "auto" }}
            >
              Return to Digital Store
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const primarySlug = checkoutItems[0].slug;

  const startCheckout = async () => {
    if (submitting) return;
    setError("");

    const trimmedEmail = customerEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      setError("Please enter a valid email address for order confirmation.");
      return;
    }

    if (razorpayScriptState === "error") {
      setError(
        "Razorpay checkout script could not be loaded (network or ad-blocker). Please disable blockers or click Retry."
      );
      return;
    }

    setSubmitting(true);
    try {
      const { res, data } = await fetchJsonWithTimeout("/api/commerce/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productSlug: primarySlug,
          productIdentifiers: checkoutItems.map((item) => item.slug),
          customerEmail: trimmedEmail,
          customerName: customerName.trim(),
        }),
      });

      if (!res.ok || !data.success || !data.checkout) {
        throw new Error(data.message || "Unable to initiate Razorpay checkout. Please try again.");
      }

      const { orderRef, razorpayOrderId, amountPaise, currency, publicKeyId, productTitle } =
        data.checkout;

      if (!Number.isInteger(amountPaise) || amountPaise <= 0 || !razorpayOrderId || !publicKeyId) {
        throw new Error("Payment gateway returned an incomplete order. Please retry.");
      }

      if (typeof window === "undefined" || typeof window.Razorpay !== "function") {
        throw new Error("Razorpay payment script is still loading. Please click Retry in a moment.");
      }

      const rzp = new window.Razorpay({
        key: publicKeyId,
        amount: amountPaise,
        currency,
        name: "SORA Fertility",
        description: productTitle,
        order_id: razorpayOrderId,
        prefill: {
          name: customerName.trim() || undefined,
          email: trimmedEmail,
        },
        theme: {
          color: "#b85d6f",
        },
        handler: async function (response) {
          try {
            const { res: verifyRes, data: verifyData } = await fetchJsonWithTimeout(
              "/api/commerce/verify",
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  orderRef,
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                }),
              }
            );

            if (!verifyRes.ok || !verifyData.success) {
              router.push(
                `/order/failed?order=${encodeURIComponent(orderRef)}&product=${encodeURIComponent(primarySlug)}&reason=verification_failed`
              );
              return;
            }

            if (cartMode) {
              cart.clearCart();
            }

            router.push(
              `/order/success?order=${encodeURIComponent(verifyData.orderRef)}&token=${encodeURIComponent(verifyData.accessToken)}`
            );
          } catch {
            router.push(
              `/order/failed?order=${encodeURIComponent(orderRef)}&product=${encodeURIComponent(primarySlug)}&reason=verification_error`
            );
          }
        },
        modal: {
          ondismiss: function () {
            setSubmitting(false);
            setError(
              "Checkout was closed before payment was completed. You can retry whenever you are ready."
            );
          },
        },
      });

      rzp.on("payment.failed", function () {
        setSubmitting(false);
        router.push(
          `/order/failed?order=${encodeURIComponent(orderRef)}&product=${encodeURIComponent(primarySlug)}&reason=payment_failed`
        );
      });

      rzp.open();
    } catch (err) {
      setError(err?.message || "Checkout failed. Please try again.");
      setSubmitting(false);
    }
  };

  const handleCheckout = async (e) => {
    e.preventDefault();
    await startCheckout();
  };

  return (
    <div className={styles.container}>
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        strategy="afterInteractive"
        onLoad={() => setRazorpayScriptState("ready")}
        onError={() => setRazorpayScriptState("error")}
      />
      <Navbar />

      <main className={styles.main}>
        <Link
          href={product ? `/products/${product.slug}` : "/products"}
          className={styles.backLink}
        >
          <ArrowLeft size={16} aria-hidden="true" />{" "}
          {product ? "Back to product details" : "Back to Digital Store"}
        </Link>

        <div className={styles.grid}>
          <section className={styles.card} aria-label="Checkout details">
            <h1 className={styles.title}>Secure Checkout</h1>
            <p className={styles.subtitle}>
              Enter your email address to receive your order confirmation and private digital access link.
            </p>

            {unavailableItems.length > 0 && (
              <div className={styles.errorBanner} role="status">
                {unavailableItems.length} item{unavailableItems.length === 1 ? "" : "s"} in your saved cart{" "}
                {unavailableItems.length === 1 ? "is" : "are"} no longer available and{" "}
                {unavailableItems.length === 1 ? "was" : "were"} excluded from this checkout.
              </div>
            )}

            {error && (
              <div className={styles.errorBanner} role="alert" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <span>{error}</span>
                <button
                  type="button"
                  onClick={startCheckout}
                  disabled={submitting}
                  style={{
                    alignSelf: "flex-start",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "7px 14px",
                    borderRadius: "8px",
                    border: "1px solid #913443",
                    background: "#FFFFFF",
                    color: "#913443",
                    fontSize: "0.84rem",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <RefreshCw size={14} aria-hidden="true" /> Retry Payment
                </button>
              </div>
            )}

            <form onSubmit={handleCheckout} noValidate>
              <div className={styles.formGroup}>
                <label htmlFor="customerEmail" className={styles.label}>
                  Email Address *
                </label>
                <input
                  id="customerEmail"
                  name="customerEmail"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className={styles.input}
                />
              </div>

              <div className={styles.formGroup}>
                <label htmlFor="customerName" className={styles.label}>
                  Full Name (optional)
                </label>
                <input
                  id="customerName"
                  name="customerName"
                  type="text"
                  autoComplete="name"
                  placeholder="Your name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className={styles.input}
                />
              </div>

              <button type="submit" disabled={submitting} className={styles.submitBtn}>
                <Lock size={17} aria-hidden="true" />
                {submitting
                  ? "Connecting to Razorpay..."
                  : `Proceed to Secure Payment (${formatPriceMinorUnits(totalPaise, primaryCurrency)})`}
              </button>
            </form>

            <div className={styles.securityNote}>
              <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: "2px" }} aria-hidden="true" />
              <span>
                Pricing is verified server-side in INR. Access is granted only after payment signature verification.
              </span>
            </div>
          </section>

          <aside className={styles.card} aria-label="Order summary">
            <h2 className={styles.title} style={{ fontSize: "1.25rem", marginBottom: "12px" }}>
              SORA Fertility — Order Summary
            </h2>

            {checkoutItems.map((item, idx) => (
              <div key={item.slug} className={styles.summaryRow} style={{ alignItems: "center" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px", flex: 1, minWidth: 0 }}>
                  <img
                    src={resolveProductCover(item, idx)}
                    alt={item.title}
                    style={{
                      width: "54px",
                      height: "64px",
                      borderRadius: "8px",
                      objectFit: "cover",
                      border: "1px solid #E9E2D9",
                      flexShrink: 0,
                    }}
                  />
                  <div style={{ minWidth: 0 }}>
                    <strong style={{ display: "block", color: "#242124", lineHeight: 1.35 }}>
                      {item.title}
                    </strong>
                    <span style={{ fontSize: "0.8rem", color: "#5c5658" }}>
                      {PRODUCT_TYPE_LABELS[item.productType] || "Digital Guide"} &bull; Quantity{" "}
                      {Math.max(1, Number(item.quantity) || 1)}
                    </span>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
                  <span style={{ fontWeight: 700, color: "#242124" }}>
                    {formatPriceMinorUnits(resolveUnitPricePaise(item), item.currency)}
                  </span>
                  {cartMode && !product && (
                    <button
                      type="button"
                      onClick={() => cart.removeItem(item.slug)}
                      aria-label={`Remove ${item.title}`}
                      style={{
                        border: "none",
                        background: "transparent",
                        color: "#7C6D73",
                        cursor: "pointer",
                        padding: "2px",
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            ))}

            <div className={styles.summaryRow}>
              <span>Subtotal</span>
              <span style={{ fontWeight: 600 }}>
                {formatPriceMinorUnits(totalPaise, primaryCurrency)}
              </span>
            </div>
            <div className={styles.summaryTotal}>
              <span>Total</span>
              <span style={{ color: "#1f6a47" }}>
                {formatPriceMinorUnits(totalPaise, primaryCurrency)}
              </span>
            </div>
          </aside>
        </div>
      </main>

      <Footer />
    </div>
  );
}
