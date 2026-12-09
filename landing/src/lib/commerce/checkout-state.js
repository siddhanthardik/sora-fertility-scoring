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
 * Removes any stuck/stale Razorpay fullscreen backdrop overlays and restores body scrolling.
 * Must NEVER be called while state === 'payment_pending' (real payment in progress).
 */
export function cleanupRazorpayOverlays({ rzpInstance = null, doc = typeof document !== "undefined" ? document : null } = {}) {
  try {
    rzpInstance?.close?.();
  } catch {
    // Ignore close errors if modal never finished initializing
  }
  if (!doc) return 0;
  let removed = 0;
  try {
    const selectors = [
      ".razorpay-container",
      ".razorpay-backdrop",
      "iframe.razorpay-checkout-frame",
    ];
    for (const selector of selectors) {
      const nodes = doc.querySelectorAll?.(selector) || [];
      for (const node of nodes) {
        if (typeof node.remove === "function") {
          node.remove();
          removed += 1;
        }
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
  return removed;
}
