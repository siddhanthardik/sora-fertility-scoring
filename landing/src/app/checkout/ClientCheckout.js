"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Script from "next/script";
import { ArrowLeft, Lock, ShieldCheck, Trash2 } from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { formatPriceMinorUnits, PRODUCT_TYPE_LABELS } from "@/lib/commerce/format";
import { useDigitalCart } from "@/lib/commerce/cart";
import styles from "./checkout.module.css";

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

  const checkoutItems = useMemo(() => {
    if (product) {
      return [
        {
          id: product.id,
          slug: product.slug,
          title: product.title,
          priceAmount: product.priceAmount,
          currency: product.currency,
          productType: product.productType,
          category: product.category,
        },
      ];
    }

    if (!cartMode) return [];
    const bySlug = new Map(catalogProducts.map((p) => [p.slug, p]));
    return cart.items
      .map((item) => bySlug.get(item.slug) || item)
      .filter((item) => Number(item.priceAmount) > 0);
  }, [product, cartMode, catalogProducts, cart.items]);

  const totalPaise = checkoutItems.reduce(
    (sum, item) => sum + Number(item.priceAmount || 0),
    0
  );
  const primaryCurrency = checkoutItems[0]?.currency || "INR";

  if (cartMode && !cart.hydrated) {
    return (
      <div className={styles.container}>
        <Navbar />
        <main className={styles.main}>
          <div className={styles.card}>
            <p className={styles.subtitle}>Loading your cart items...</p>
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
            <h1 className={styles.title}>Select a digital product</h1>
            <p className={styles.subtitle}>
              {cartMode
                ? "Your cart is currently empty. Add guides or workbooks from the SORA Digital Store to begin checkout."
                : "No active product was specified for checkout. Browse our published digital guides to begin."}
            </p>
            <Link
              href="/products"
              className={styles.submitBtn}
              style={{ textDecoration: "none", width: "auto" }}
            >
              Browse Digital Store
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const primarySlug = checkoutItems[0].slug;

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError("");

    const trimmedEmail = customerEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      setError("Please enter a valid email address for order confirmation.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/commerce/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productSlug: primarySlug,
          productIdentifiers: checkoutItems.map((item) => item.slug),
          customerEmail: trimmedEmail,
          customerName: customerName.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success || !data.checkout) {
        throw new Error(data.message || "Unable to start checkout.");
      }

      const { orderRef, razorpayOrderId, amountPaise, currency, publicKeyId, productTitle } =
        data.checkout;

      if (typeof window === "undefined" || typeof window.Razorpay !== "function") {
        throw new Error("Payment script is still loading. Please try again in a moment.");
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
            const verifyRes = await fetch("/api/commerce/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                orderRef,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });

            const verifyData = await verifyRes.json();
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
            setError("Checkout was closed before payment was completed. You can retry whenever you are ready.");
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
      setError(err.message || "Checkout failed. Please try again.");
      setSubmitting(false);
    }
  };

  return (
    <div className={styles.container}>
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />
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

            {error && (
              <div className={styles.errorBanner} role="alert">
                {error}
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
                  ? "Preparing Checkout..."
                  : `Pay ${formatPriceMinorUnits(totalPaise, primaryCurrency)} with Razorpay`}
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
            <h2 className={styles.title} style={{ fontSize: "1.25rem" }}>
              Order Summary ({checkoutItems.length})
            </h2>

            {checkoutItems.map((item) => (
              <div key={item.slug} className={styles.summaryRow} style={{ alignItems: "flex-start" }}>
                <div style={{ flex: 1, paddingRight: "8px" }}>
                  <strong style={{ display: "block", color: "#242124" }}>{item.title}</strong>
                  <span style={{ fontSize: "0.78rem", color: "#5c5658" }}>
                    {PRODUCT_TYPE_LABELS[item.productType] || "Digital Guide"} • {item.category}
                  </span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ fontWeight: 600 }}>
                    {formatPriceMinorUnits(item.priceAmount, item.currency)}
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
              <span>Currency</span>
              <span>{primaryCurrency}</span>
            </div>
            <div className={styles.summaryTotal}>
              <span>Total</span>
              <span>{formatPriceMinorUnits(totalPaise, primaryCurrency)}</span>
            </div>
          </aside>
        </div>
      </main>

      <Footer />
    </div>
  );
}
