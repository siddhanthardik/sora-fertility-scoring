import { detectInAppBrowser } from "./browser.js";

export const CHECKOUT_FUNNEL_EVENTS = [
  "product_page_viewed",
  "checkout_started",
  "razorpay_order_created",
  "razorpay_checkout_opened",
  "payment_attempted",
  "payment_failed",
  "payment_captured",
  "purchase_completed",
];

export const CHECKOUT_FUNNEL_EVENT_SET = new Set(CHECKOUT_FUNNEL_EVENTS);
export const ATTRIBUTION_STORAGE_KEY = "sora_checkout_attribution_v1";
const PURCHASE_FIRED_PREFIX = "sora_purchase_tracked_";

const PII_KEY_REGEX =
  /email|phone|mobile|contact|payment_id|razorpay_payment_id|token|secret|password|customer_name/i;

export function categorizeReferrer(referrer = "") {
  const ref = String(referrer || "").trim().toLowerCase();
  if (!ref) return "direct";
  if (ref.includes("instagram.com") || ref.includes("l.instagram.com")) return "instagram";
  if (ref.includes("facebook.com") || ref.includes("fb.com") || ref.includes("l.facebook.com") || ref.includes("lm.facebook.com")) return "facebook";
  if (ref.includes("google.")) return "google";
  if (ref.includes("sorafertility.com")) return "internal";
  return "other";
}

function cleanText(val, maxLen = 120) {
  if (val === undefined || val === null) return null;
  const s = String(val).trim();
  return s ? s.slice(0, maxLen) : null;
}

/**
 * Extract non-sensitive UTM attribution, landing page, referrer category,
 * and browser/device classification.
 */
export function extractUtmAttribution({ url = "", referrer = "", userAgent = "" } = {}) {
  const browserInfo = detectInAppBrowser(userAgent);
  let utmSource = null;
  let utmMedium = null;
  let utmCampaign = null;
  let utmContent = null;
  let landingPage = null;

  if (url) {
    try {
      const parsed = new URL(url, "https://www.sorafertility.com");
      utmSource = cleanText(parsed.searchParams.get("utm_source"), 100);
      utmMedium = cleanText(parsed.searchParams.get("utm_medium"), 100);
      utmCampaign = cleanText(parsed.searchParams.get("utm_campaign"), 120);
      utmContent = cleanText(parsed.searchParams.get("utm_content"), 120);
      landingPage = cleanText(parsed.pathname, 200);
    } catch {
      landingPage = null;
    }
  }

  return {
    utm_source: utmSource,
    utm_medium: utmMedium,
    utm_campaign: utmCampaign,
    utm_content: utmContent,
    landing_page: landingPage,
    referrer_category: categorizeReferrer(referrer),
    device_category: browserInfo.deviceCategory,
    browser_category: browserInfo.browserCategory,
    is_in_app_browser: browserInfo.isInAppBrowser,
    in_app_browser_name: browserInfo.inAppName,
  };
}

/**
 * Strip any sensitive PII fields from an analytics event payload.
 */
export function sanitizeCheckoutAnalyticsPayload(raw = {}) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const clean = {};
  for (const [key, val] of Object.entries(raw)) {
    if (PII_KEY_REGEX.test(key)) continue;
    clean[key] = val;
  }
  return clean;
}

export function getOrCreateAnalyticsSessionId() {
  if (typeof window === "undefined") return "server_session";
  try {
    const key = "sora_commerce_session_id";
    let id = window.sessionStorage.getItem(key);
    if (!id || !/^[A-Za-z0-9_-]{4,64}$/.test(id)) {
      id = `sc_${Math.random().toString(36).slice(2, 12)}_${Date.now().toString(36)}`;
      window.sessionStorage.setItem(key, id);
    }
    return id;
  } catch {
    return `sc_${Date.now().toString(36)}`;
  }
}

export function captureAndPersistAttribution() {
  if (typeof window === "undefined") return {};
  const current = extractUtmAttribution({
    url: window.location.href,
    referrer: document.referrer || "",
    userAgent: navigator.userAgent || "",
  });

  try {
    const existing = JSON.parse(window.sessionStorage.getItem(ATTRIBUTION_STORAGE_KEY) || "null") || {};
    const merged = {
      utm_source: current.utm_source || existing.utm_source || null,
      utm_medium: current.utm_medium || existing.utm_medium || null,
      utm_campaign: current.utm_campaign || existing.utm_campaign || null,
      utm_content: current.utm_content || existing.utm_content || null,
      landing_page: existing.landing_page || current.landing_page || null,
      referrer_category:
        existing.referrer_category && existing.referrer_category !== "direct" && existing.referrer_category !== "internal"
          ? existing.referrer_category
          : current.referrer_category,
      device_category: current.device_category,
      browser_category: current.browser_category,
      is_in_app_browser: current.is_in_app_browser,
      in_app_browser_name: current.in_app_browser_name,
    };
    window.sessionStorage.setItem(ATTRIBUTION_STORAGE_KEY, JSON.stringify(merged));
    return merged;
  } catch {
    return current;
  }
}

export function readPersistedAttribution() {
  if (typeof window === "undefined") return {};
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(ATTRIBUTION_STORAGE_KEY) || "null");
    if (saved && typeof saved === "object") return saved;
  } catch {
    // ignore storage errors
  }
  return captureAndPersistAttribution();
}

/**
 * Emit non-sensitive checkout funnel event to SORA analytics API, GTM dataLayer, and Meta Pixel.
 */
export function trackClientFunnelEvent({
  eventName,
  productSlug = null,
  orderRef = null,
  amountPaise = null,
  currency = "INR",
  attribution = null,
} = {}) {
  if (typeof window === "undefined" || !CHECKOUT_FUNNEL_EVENT_SET.has(eventName)) return;

  // Deduplicate client-side purchase_completed notifications per orderRef
  if (eventName === "purchase_completed" && orderRef) {
    try {
      const firedKey = `${PURCHASE_FIRED_PREFIX}${orderRef}`;
      if (window.sessionStorage.getItem(firedKey)) return;
      window.sessionStorage.setItem(firedKey, "1");
    } catch {
      // ignore
    }
  }

  const attr = sanitizeCheckoutAnalyticsPayload(attribution || readPersistedAttribution());
  const payload = sanitizeCheckoutAnalyticsPayload({
    session_id: getOrCreateAnalyticsSessionId(),
    event_name: eventName,
    order_ref: orderRef || null,
    product_slug: productSlug || null,
    amount_paise: Number.isInteger(amountPaise) ? amountPaise : null,
    currency: currency || "INR",
    ...attr,
    event_timestamp: new Date().toISOString(),
  });

  // Push non-sensitive event to GTM/GA4 dataLayer if configured
  if (Array.isArray(window.dataLayer)) {
    window.dataLayer.push({
      event: `sora_${eventName}`,
      product_slug: payload.product_slug,
      order_ref: payload.order_ref,
      value: Number.isInteger(payload.amount_paise) ? payload.amount_paise / 100 : undefined,
      currency: payload.currency,
      utm_source: payload.utm_source,
      utm_medium: payload.utm_medium,
      utm_campaign: payload.utm_campaign,
      is_in_app_browser: Boolean(payload.is_in_app_browser),
    });
  }

  // Push non-sensitive event to Meta Pixel if configured
  if (typeof window.fbq === "function") {
    const valueMajor = Number.isInteger(payload.amount_paise) ? payload.amount_paise / 100 : undefined;
    if (eventName === "product_page_viewed") {
      window.fbq("track", "ViewContent", {
        content_ids: payload.product_slug ? [payload.product_slug] : undefined,
        content_type: "product",
        currency: payload.currency,
        value: valueMajor,
      });
    } else if (eventName === "checkout_started") {
      window.fbq("track", "InitiateCheckout", {
        content_ids: payload.product_slug ? [payload.product_slug] : undefined,
        currency: payload.currency,
        value: valueMajor,
      });
    } else if (eventName === "purchase_completed") {
      window.fbq("track", "Purchase", {
        content_ids: payload.product_slug ? [payload.product_slug] : undefined,
        content_type: "product",
        currency: payload.currency,
        value: valueMajor,
      });
    }
  }

  // Only post non-purchase client funnel events; payment_captured & purchase_completed are recorded server-side
  if (eventName !== "payment_captured" && eventName !== "purchase_completed") {
    fetch("/api/commerce/analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      keepalive: true,
      body: JSON.stringify(payload),
    }).catch(() => {});
  }
}

function pct(numerator, denominator) {
  if (!denominator || denominator <= 0) return 0;
  return Number(((numerator / denominator) * 100).toFixed(1));
}

/**
 * Compute Superadmin checkout funnel metrics and in-app browser performance.
 */
export function computeCheckoutFunnelMetrics(events = [], env = process.env) {
  const counts = {};
  for (const name of CHECKOUT_FUNNEL_EVENTS) {
    counts[name] = 0;
  }

  const inApp = {
    checkout_started: 0,
    payment_attempted: 0,
    payment_failed: 0,
    purchase_completed: 0,
  };
  const standardBrowser = {
    checkout_started: 0,
    payment_attempted: 0,
    payment_failed: 0,
    purchase_completed: 0,
  };

  for (const evt of events || []) {
    if (!evt || !CHECKOUT_FUNNEL_EVENT_SET.has(evt.event_name)) continue;
    counts[evt.event_name] += 1;

    if (Object.prototype.hasOwnProperty.call(inApp, evt.event_name)) {
      if (evt.is_in_app_browser) {
        inApp[evt.event_name] += 1;
      } else {
        standardBrowser[evt.event_name] += 1;
      }
    }
  }

  return {
    counts,
    conversionRates: {
      visitToCheckoutPct: pct(counts.checkout_started, counts.product_page_viewed),
      checkoutToOrderPct: pct(counts.razorpay_order_created, counts.checkout_started),
      orderToAttemptPct: pct(counts.payment_attempted, counts.razorpay_order_created),
      attemptToPurchasePct: pct(counts.purchase_completed, counts.payment_attempted),
      checkoutToPurchasePct: pct(counts.purchase_completed, counts.checkout_started),
    },
    inAppPerformance: {
      inApp: {
        ...inApp,
        completionRatePct: pct(inApp.purchase_completed, inApp.checkout_started),
      },
      standardBrowser: {
        ...standardBrowser,
        completionRatePct: pct(standardBrowser.purchase_completed, standardBrowser.checkout_started),
      },
    },
    integrations: {
      gtmConfigured: Boolean(String(env?.NEXT_PUBLIC_GTM_ID || "").trim()),
      metaPixelConfigured: Boolean(String(env?.NEXT_PUBLIC_META_PIXEL_ID || "").trim()),
    },
  };
}
