export const CHECKOUT_STATES = Object.freeze({
  IDLE: "idle",
  PREPARING: "preparing",
  OPENING: "opening",
  PAYMENT_PENDING: "payment_pending",
  VERIFYING: "verifying",
  SUCCESS: "success",
  FAILED: "failed",
  CANCELLED: "cancelled",
});

const ALLOWED_RAZORPAY_ORIGINS = new Set([
  "https://api.razorpay.com",
  "https://checkout.razorpay.com",
]);

export function isRazorpayModalOrigin(origin) {
  return typeof origin === "string" && ALLOWED_RAZORPAY_ORIGINS.has(origin.trim().toLowerCase());
}

export function isCheckoutBusy(state) {
  return (
    state === CHECKOUT_STATES.PREPARING ||
    state === CHECKOUT_STATES.OPENING ||
    state === CHECKOUT_STATES.PAYMENT_PENDING ||
    state === CHECKOUT_STATES.VERIFYING
  );
}

/**
 * Safely hides any stuck/stale Razorpay fullscreen backdrop overlays and restores body scrolling.
 *
 * CRITICAL: Never call `.remove()` on `.razorpay-container`, `.razorpay-backdrop`, or
 * `iframe.razorpay-checkout-frame`. Razorpay's `checkout.js` pre-creates and caches those DOM
 * nodes as module-scoped singletons on script load (`_t` and `ht`). Detaching them from
 * `document.body` makes `iframe.contentWindow === null` on `rzp.open()`, which causes Razorpay
 * to alert: "This browser is not supported. Please try payment in another browser."
 *
 * Must NEVER be called while state === 'payment_pending' (real payment in progress).
 */
export function cleanupRazorpayOverlays({ rzpInstance = null, doc = typeof document !== "undefined" ? document : null } = {}) {
  try {
    rzpInstance?.close?.();
  } catch {
    // Ignore close errors if modal never finished initializing
  }
  if (!doc) return 0;
  let hidden = 0;
  try {
    const containers = doc.querySelectorAll?.(".razorpay-container") || [];
    for (const node of containers) {
      if (node?.style && node.style.display !== "none") {
        node.style.display = "none";
        hidden += 1;
      }
    }
    if (doc.body?.style) {
      doc.body.style.overflow = "";
    }
    if (doc.documentElement?.style) {
      doc.documentElement.style.overflow = "";
    }
  } catch {
    // Ignore DOM cleanup errors
  }
  return hidden;
}
