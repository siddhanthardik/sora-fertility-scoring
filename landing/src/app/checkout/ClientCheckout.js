"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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
import { DEFAULT_PRODUCT_COVER, resolveProductCover } from "@/lib/commerce/cover";
import {
  CHECKOUT_STATES,
  cleanupRazorpayOverlays,
  isCheckoutBusy,
  isRazorpayModalOrigin,
} from "@/lib/commerce/checkout-state";
import styles from "./checkout.module.css";

const CHECKOUT_FETCH_TIMEOUT_MS = 20000;
const RAZORPAY_SCRIPT_TIMEOUT_MS = 12000;
const RAZORPAY_MODAL_WATCHDOG_MS = 12000;
const RAZORPAY_SCRIPT_SRC = "https://checkout.razorpay.com/v1/checkout.js";
const CHECKOUT_DRAFT_KEY = "sora_checkout_draft_v1";

function logClientCheckoutStage(stage, meta = {}) {
  if (typeof console === "undefined") return;
  console.info("[SORA Checkout UI]", JSON.stringify({ stage, ...meta }));
}

let razorpayScriptPromise = null;

function ensureRazorpayScriptLoaded(timeoutMs = RAZORPAY_SCRIPT_TIMEOUT_MS) {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Browser environment is required for checkout."));
  }
  if (typeof window.Razorpay === "function") {
    return Promise.resolve(true);
  }
  if (razorpayScriptPromise) {
    return razorpayScriptPromise;
  }

  razorpayScriptPromise = new Promise((resolve, reject) => {
    let settled = false;
    let targetScript = null;
    const finish = (ok, err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (targetScript) {
        targetScript.removeEventListener("load", onLoad);
        targetScript.removeEventListener("error", onError);
      }
      if (ok) {
        resolve(true);
      } else {
        razorpayScriptPromise = null;
        reject(err);
      }
    };

    const onLoad = () => {
      if (typeof window.Razorpay === "function") {
        finish(true);
      } else {
        finish(
          false,
          new Error("Razorpay payment script loaded but did not initialize. Please click Retry Payment.")
        );
      }
    };

    const onError = () => {
      if (targetScript) {
        targetScript.dataset.rzpFailed = "1";
      }
      finish(
        false,
        new Error(
          "Unable to load Razorpay checkout script. Please disable any ad-blocker or check your network and retry."
        )
      );
    };

    const timer = setTimeout(() => {
      finish(
        false,
        new Error(
          "Razorpay checkout script took too long to load. Please check your connection and click Retry Payment."
        )
      );
    }, timeoutMs);

    const existing = document.querySelector(`script[src="${RAZORPAY_SCRIPT_SRC}"]`);
    if (existing && existing.dataset.rzpFailed !== "1") {
      // Reuse the in-flight <Script> tag instead of removing it and double-initializing Razorpay
      targetScript = existing;
      targetScript.addEventListener("load", onLoad);
      targetScript.addEventListener("error", onError);
      return;
    }

    if (existing && existing.dataset.rzpFailed === "1") {
      existing.remove();
    }

    const script = document.createElement("script");
    script.src = RAZORPAY_SCRIPT_SRC;
    script.async = true;
    targetScript = script;
    script.addEventListener("load", onLoad);
    script.addEventListener("error", onError);
    document.head.appendChild(script);
  });

  return razorpayScriptPromise;
}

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
  recoverToken = "",
  catalogProducts = [],
  initialEmail = "",
}) {
  const router = useRouter();
  const cart = useDigitalCart();
  const isRecoveryMode = Boolean(recoverToken);
  const [customerEmail, setCustomerEmail] = useState(initialEmail);
  const [customerName, setCustomerName] = useState("");
  const [recoveryState, setRecoveryState] = useState({
    loading: Boolean(recoverToken),
    error: "",
    order: null,
    notice: "",
  });
  const [paymentState, setPaymentState] = useState(CHECKOUT_STATES.IDLE);
  const [gatewayUnavailable, setGatewayUnavailable] = useState(false);
  const [error, setError] = useState("");
  const modalWatchdogRef = useRef(null);
  const messageListenerRef = useRef(null);
  const activeRzpRef = useRef(null);
  const busyRef = useRef(false);
  const submitting = isCheckoutBusy(paymentState);

  // Restore saved checkout email/name across page refreshes
  useEffect(() => {
    if (typeof window === "undefined") return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const saved = JSON.parse(window.sessionStorage.getItem(CHECKOUT_DRAFT_KEY) || "null");
        if (saved && typeof saved === "object") {
          if (!initialEmail && typeof saved.email === "string" && saved.email) {
            setCustomerEmail(saved.email);
          }
          if (typeof saved.name === "string" && saved.name) {
            setCustomerName(saved.name);
          }
        }
      } catch {
        // Ignore storage errors
      }
    });
    return () => {
      active = false;
    };
  }, [initialEmail]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.sessionStorage.setItem(
        CHECKOUT_DRAFT_KEY,
        JSON.stringify({ email: customerEmail, name: customerName })
      );
    } catch {
      // Ignore storage errors
    }
  }, [customerEmail, customerName]);

  useEffect(() => {
    return () => {
      if (modalWatchdogRef.current) {
        clearTimeout(modalWatchdogRef.current);
        modalWatchdogRef.current = null;
      }
      if (messageListenerRef.current && typeof window !== "undefined") {
        window.removeEventListener("message", messageListenerRef.current);
        messageListenerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!recoverToken) return undefined;
    let active = true;
    fetch(`/api/commerce/recover?token=${encodeURIComponent(recoverToken)}`, {
      cache: "no-store",
      credentials: "include",
    })
      .then((res) => res.json().catch(() => ({})).then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!active) return;
        if (!ok || !data?.success || !data?.order) {
          setRecoveryState({
            loading: false,
            error: data?.message || "This recovery link is invalid or expired.",
            order: null,
            notice: "",
          });
          return;
        }
        setRecoveryState({
          loading: false,
          error: "",
          order: data.order,
          notice: "",
        });
        if (data.order.customerEmail) setCustomerEmail(data.order.customerEmail);
        if (data.order.customerName) setCustomerName(data.order.customerName);
      })
      .catch(() => {
        if (!active) return;
        setRecoveryState({
          loading: false,
          error: "Unable to load your saved order right now. Please try again.",
          order: null,
          notice: "",
        });
      });
    return () => {
      active = false;
    };
  }, [recoverToken]);

  // Heal stale localStorage cart items (e.g. legacy ₹0 entries) against authoritative published catalog
  const { syncWithCatalog } = cart;
  useEffect(() => {
    if (!cartMode || isRecoveryMode || !cart.hydrated || catalogProducts.length === 0) return;
    syncWithCatalog(catalogProducts);
  }, [cartMode, isRecoveryMode, cart.hydrated, catalogProducts, syncWithCatalog]);

  const { checkoutItems, unavailableItems } = useMemo(() => {
    if (isRecoveryMode && recoveryState.order) {
      return {
        checkoutItems: (recoveryState.order.items || []).map((item) => ({
          id: item.productId,
          slug: item.slug,
          title: item.title,
          quantity: item.quantity || 1,
          priceAmount: item.unitPricePaise,
          price_paise: item.unitPricePaise,
          currency: String(item.currency || recoveryState.order.currency || "INR").toUpperCase(),
          productType: item.productType || "digital_guide",
          coverImageUrl: item.coverImageUrl || "",
          category: "",
        })),
        unavailableItems: [],
      };
    }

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
  }, [isRecoveryMode, recoveryState.order, product, cartMode, catalogProducts, cart.items]);

  const totalPaise = checkoutItems.reduce(
    (sum, item) => sum + (resolveUnitPricePaise(item) || 0) * Math.max(1, Number(item.quantity) || 1),
    0
  );
  const primaryCurrency = checkoutItems[0]?.currency || "INR";

  if ((cartMode && !cart.hydrated) || (isRecoveryMode && recoveryState.loading)) {
    return (
      <div className={styles.container}>
        <Navbar />
        <main className={styles.main}>
          <div className={styles.card}>
            <p className={styles.subtitle} style={{ marginBottom: 0 }}>
              {isRecoveryMode ? "Restoring your order..." : "Loading your cart items..."}
            </p>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (isRecoveryMode && recoveryState.error) {
    return (
      <div className={styles.container}>
        <Navbar />
        <main className={styles.main}>
          <div className={styles.card}>
            <h1 className={styles.title}>Unable to resume this order</h1>
            <p className={styles.subtitle}>{recoveryState.error}</p>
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

  const clearModalMonitors = () => {
    if (modalWatchdogRef.current) {
      clearTimeout(modalWatchdogRef.current);
      modalWatchdogRef.current = null;
    }
    if (messageListenerRef.current && typeof window !== "undefined") {
      window.removeEventListener("message", messageListenerRef.current);
      messageListenerRef.current = null;
    }
  };

  const startCheckout = async () => {
    if (busyRef.current || submitting) return;
    setError("");
    setGatewayUnavailable(false);

    const trimmedEmail = customerEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      setError("Please enter a valid email address for order confirmation.");
      return;
    }

    busyRef.current = true;
    setPaymentState(CHECKOUT_STATES.PREPARING);
    logClientCheckoutStage("preparing", { slug: primarySlug, itemCount: checkoutItems.length });

    try {
      // Remove any stale overlay left over from a prior interrupted attempt
      cleanupRazorpayOverlays({ rzpInstance: activeRzpRef.current });
      activeRzpRef.current = null;

      if (typeof window === "undefined" || typeof window.Razorpay !== "function") {
        logClientCheckoutStage("loading_razorpay_script");
        await ensureRazorpayScriptLoaded();
      }

      const { res, data } = isRecoveryMode
        ? await fetchJsonWithTimeout("/api/commerce/recover", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token: recoverToken }),
          })
        : await fetchJsonWithTimeout("/api/commerce/checkout", {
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
        if (res.status === 503 || res.status === 504) {
          setGatewayUnavailable(true);
        }
        throw new Error(data.message || "Unable to initiate Razorpay checkout. Please try again.");
      }

      const { orderRef, razorpayOrderId, amountPaise, currency, publicKeyId, productTitle } =
        data.checkout;

      if (!Number.isInteger(amountPaise) || amountPaise <= 0 || !razorpayOrderId || !publicKeyId) {
        setGatewayUnavailable(true);
        throw new Error("Payment gateway returned an incomplete order. Please retry.");
      }

      if (typeof window === "undefined" || typeof window.Razorpay !== "function") {
        setGatewayUnavailable(true);
        throw new Error("Razorpay payment script is not ready. Please click Retry Secure Payment.");
      }

      setPaymentState(CHECKOUT_STATES.OPENING);
      logClientCheckoutStage("api_order_created", {
        orderRef,
        amountPaise,
        currency,
        keyMode: publicKeyId.startsWith("rzp_test_")
          ? "test"
          : publicKeyId.startsWith("rzp_live_")
          ? "live"
          : "unknown",
      });
      logClientCheckoutStage("opening_razorpay_modal", { orderRef, amountPaise });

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
          clearModalMonitors();
          activeRzpRef.current = null;
          setPaymentState(CHECKOUT_STATES.VERIFYING);
          logClientCheckoutStage("verifying_payment", { orderRef });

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
              busyRef.current = false;
              setPaymentState(CHECKOUT_STATES.FAILED);
              setError(
                verifyData?.message ||
                  "Payment could not be verified. No access was granted. Please retry or contact support."
              );
              return;
            }

            setPaymentState(CHECKOUT_STATES.SUCCESS);
            if (cartMode) {
              cart.clearCart();
            }
            try {
              window.sessionStorage.removeItem(CHECKOUT_DRAFT_KEY);
            } catch {
              // Ignore storage errors
            }

            router.push(
              `/order/success?order=${encodeURIComponent(verifyData.orderRef)}&token=${encodeURIComponent(verifyData.accessToken)}`
            );
          } catch (verifyErr) {
            busyRef.current = false;
            setPaymentState(CHECKOUT_STATES.FAILED);
            setError(
              verifyErr?.message ||
                "Payment verification encountered a network error. If you were charged, your order will be reconciled automatically."
            );
          }
        },
        modal: {
          escape: true,
          backdropclose: false,
          ondismiss: function () {
            clearModalMonitors();
            activeRzpRef.current = null;
            busyRef.current = false;
            setPaymentState(CHECKOUT_STATES.CANCELLED);
            logClientCheckoutStage("modal_dismissed", { orderRef });
            setError(
              "Payment was cancelled before completion. Your cart is preserved — you can retry whenever you are ready."
            );
          },
        },
      });

      activeRzpRef.current = rzp;

      rzp.on("payment.failed", function (failResp) {
        clearModalMonitors();
        activeRzpRef.current = null;
        cleanupRazorpayOverlays({ rzpInstance: rzp });
        busyRef.current = false;
        setPaymentState(CHECKOUT_STATES.FAILED);
        logClientCheckoutStage("payment_failed", {
          orderRef,
          code: failResp?.error?.code || null,
        });
        const reason = failResp?.error?.description || "Payment was declined or failed.";
        setError(`${reason} Your cart is preserved — please click Retry Secure Payment to try again.`);
      });

      // Only transition to payment_pending & clear the watchdog when Razorpay's iframe actually boots
      // and sends a genuine postMessage from https://api.razorpay.com or https://checkout.razorpay.com.
      // Never clear on iframe.load because browsers fire 'load' on about:blank and network error pages.
      clearModalMonitors();
      const onRazorpayMessage = (event) => {
        if (!isRazorpayModalOrigin(event?.origin)) return;
        clearModalMonitors();
        setPaymentState(CHECKOUT_STATES.PAYMENT_PENDING);
        logClientCheckoutStage("modal_ready_payment_pending", { orderRef, origin: event.origin });
      };
      messageListenerRef.current = onRazorpayMessage;
      window.addEventListener("message", onRazorpayMessage);

      modalWatchdogRef.current = setTimeout(() => {
        clearModalMonitors();
        const frameEl =
          typeof document !== "undefined"
            ? document.querySelector("iframe.razorpay-checkout-frame")
            : null;
        let iframeHost = null;
        if (frameEl?.src) {
          try {
            iframeHost = frameEl.src.startsWith("about:")
              ? frameEl.src
              : new URL(frameEl.src).host;
          } catch {
            iframeHost = "invalid_url";
          }
        }
        const hidden = cleanupRazorpayOverlays({ rzpInstance: rzp });
        activeRzpRef.current = null;
        busyRef.current = false;
        setPaymentState(CHECKOUT_STATES.FAILED);
        setGatewayUnavailable(true);
        logClientCheckoutStage("modal_open_timeout_recovered", {
          orderRef,
          hiddenOverlays: hidden,
          iframeFound: Boolean(frameEl),
          iframeHost,
        });
        setError(
          "Razorpay's payment window could not connect from your network. Your card was not charged. Please try again or switch to another network (e.g., mobile data)."
        );
      }, RAZORPAY_MODAL_WATCHDOG_MS);

      rzp.open();
    } catch (err) {
      clearModalMonitors();
      cleanupRazorpayOverlays({ rzpInstance: activeRzpRef.current });
      activeRzpRef.current = null;
      busyRef.current = false;
      setPaymentState(CHECKOUT_STATES.FAILED);
      if (err?.isTimeout || /script|network|gateway|reach|load/i.test(String(err?.message || ""))) {
        setGatewayUnavailable(true);
      }
      logClientCheckoutStage("checkout_init_error", { message: err?.message || "unknown" });
      setError(err?.message || "Checkout failed. Please try again.");
    }
  };

  const handleCheckout = async (e) => {
    e.preventDefault();
    await startCheckout();
  };

  return (
    <div className={styles.container}>
      <Script
        src={RAZORPAY_SCRIPT_SRC}
        strategy="afterInteractive"
        onLoad={() => logClientCheckoutStage("script_preloaded")}
        onError={(err) => {
          const el = document.querySelector(`script[src="${RAZORPAY_SCRIPT_SRC}"]`);
          if (el) el.dataset.rzpFailed = "1";
          logClientCheckoutStage("script_preload_failed", { hasError: Boolean(err) });
        }}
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

            {gatewayUnavailable && (
              <div
                role="alert"
                style={{
                  background: "#FDF6F0",
                  border: "1px solid #E8C9B5",
                  borderRadius: "12px",
                  padding: "16px 18px",
                  marginBottom: "16px",
                  display: "grid",
                  gap: "8px",
                }}
              >
                <strong style={{ color: "#3C1628", fontSize: "1rem" }}>
                  Secure payment is temporarily unavailable
                </strong>
                <p style={{ margin: 0, fontSize: "0.88rem", color: "#5C5658", lineHeight: 1.55 }}>
                  Your order details are safe. Please try again. If this persists, try switching to another network (such as mobile data) as your current connection may be blocking Razorpay.
                </p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", marginTop: "4px" }}>
                  <button
                    type="button"
                    onClick={startCheckout}
                    disabled={submitting}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "8px 14px",
                      borderRadius: "8px",
                      border: "none",
                      background: "#B85D6F",
                      color: "#FFFFFF",
                      fontSize: "0.86rem",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    <RefreshCw size={14} aria-hidden="true" /> Retry Secure Payment
                  </button>
                  <Link
                    href={product ? `/products/${product.slug}` : "/products"}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      padding: "8px 14px",
                      borderRadius: "8px",
                      border: "1px solid #D6CCC0",
                      background: "#FFFFFF",
                      color: "#3C1628",
                      fontSize: "0.86rem",
                      fontWeight: 600,
                      textDecoration: "none",
                    }}
                  >
                    Return to Cart
                  </Link>
                </div>
              </div>
            )}

            {error && !gatewayUnavailable && (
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
                  <RefreshCw size={14} aria-hidden="true" /> Retry Secure Payment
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
                {paymentState === CHECKOUT_STATES.VERIFYING
                  ? "Verifying payment..."
                  : submitting
                  ? "Preparing secure payment..."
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
                    src={resolveProductCover(item)}
                    alt={item.title}
                    style={{
                      width: "56px",
                      height: "70px",
                      borderRadius: "8px",
                      objectFit: "contain",
                      background: "#FAF7F2",
                      padding: "3px",
                      boxSizing: "border-box",
                      border: "1px solid #E9E2D9",
                      flexShrink: 0,
                    }}
                    onError={(e) => {
                      if (e.currentTarget.dataset.fallbackApplied) return;
                      e.currentTarget.dataset.fallbackApplied = "1";
                      e.currentTarget.src = DEFAULT_PRODUCT_COVER;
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
