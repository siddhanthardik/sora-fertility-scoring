import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createMemoryCommerceStore } from "../src/lib/commerce/store.js";
import {
  createConsumerCheckout,
  processConsumerWebhookEvent,
  verifyConsumerPayment,
} from "../src/lib/commerce/service.js";
import { sendPaymentRecoveryEmail } from "../src/lib/commerce/recovery.js";
import {
  NO_PAYMENT_ATTEMPT_EXPLANATION,
  UNAVAILABLE_FAILURE_REASON,
  buildOrderDiagnosticsSummary,
} from "../src/lib/commerce/diagnostics.js";
import {
  buildExternalBrowserOpenUrl,
  detectInAppBrowser,
  getExternalBrowserInstructions,
} from "../src/lib/commerce/browser.js";
import {
  computeCheckoutFunnelMetrics,
  extractUtmAttribution,
  sanitizeCheckoutAnalyticsPayload,
} from "../src/lib/commerce/analytics.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const landingRoot = path.resolve(__dirname, "..");

function makeProduct(overrides = {}) {
  return {
    id: crypto.randomUUID(),
    slug: "practical-pcos-reversal-handbook",
    title: "Practical PCOS Reversal Handbook",
    short_description: "Evidence-based PCOS guide.",
    description: "Full handbook.",
    category: "PCOS Education",
    product_type: "digital_guide",
    price_paise: 29900,
    compare_at_price_paise: 79900,
    currency: "INR",
    status: "published",
    cover_image_url: "https://example.com/cover.jpg",
    ...overrides,
  };
}

test("7 & 8: Instagram/Facebook in-app browser detection, external open links, and checkout notice", () => {
  const igIos = detectInAppBrowser(
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21E219 Instagram 324.0.0.21.114"
  );
  assert.equal(igIos.isInAppBrowser, true);
  assert.equal(igIos.inAppName, "Instagram");
  assert.equal(igIos.platform, "ios");
  assert.equal(igIos.browserCategory, "instagram");

  const fbAndroid = detectInAppBrowser(
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Mobile Safari/537.36 [FBAN/FB4A;FBAV/450.0.0.40.109;]"
  );
  assert.equal(fbAndroid.isInAppBrowser, true);
  assert.equal(fbAndroid.inAppName, "Facebook");
  assert.equal(fbAndroid.platform, "android");
  assert.equal(fbAndroid.browserCategory, "facebook");

  const chromeDesktop = detectInAppBrowser(
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36"
  );
  assert.equal(chromeDesktop.isInAppBrowser, false);
  assert.equal(chromeDesktop.browserCategory, "chrome");

  assert.equal(
    buildExternalBrowserOpenUrl("https://www.sorafertility.com/checkout?product=pcos", "android"),
    "intent://www.sorafertility.com/checkout?product=pcos#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=https%3A%2F%2Fwww.sorafertility.com%2Fcheckout%3Fproduct%3Dpcos;end"
  );
  assert.equal(
    buildExternalBrowserOpenUrl("https://www.sorafertility.com/checkout?product=pcos", "ios"),
    "x-safari-https://www.sorafertility.com/checkout?product=pcos"
  );
  const messengerUa = detectInAppBrowser(
    "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36 [FBAN/MessengerForiOS;FBAV/440.0.0;]"
  );
  assert.equal(messengerUa.isInAppBrowser, true);
  assert.equal(messengerUa.inAppName, "Messenger");
  assert.match(getExternalBrowserInstructions("ios"), /Open in Safari/i);

  const clientSrc = fs.readFileSync(path.join(landingRoot, "src/app/checkout/ClientCheckout.js"), "utf8");
  assert.match(clientSrc, /Having trouble completing your payment\? Open SORA in your browser for a smoother checkout experience\./);
  assert.match(clientSrc, /Copy Link/);
});

test("5 & 6 & 10: Zero payment attempts, missing Razorpay error fields remain NULL, and Superadmin attempt history", async () => {
  const store = createMemoryCommerceStore();
  const product = makeProduct();
  const created = await store.createPendingOrder({
    order: {
      order_ref: "SORA-20261211-ZERO1",
      customer_email: "zero@example.com",
      status: "pending",
      currency: "INR",
      subtotal_paise: 29900,
      total_paise: 29900,
      provider: "razorpay",
      razorpay_order_id: "order_zero_1",
      created_at: new Date().toISOString(),
    },
    items: [
      { product_id: product.id, product_slug: product.slug, product_title: product.title, unit_price_paise: 29900, quantity: 1, currency: "INR" },
    ],
  });

  const zeroDiag = buildOrderDiagnosticsSummary({
    order: created.order,
    payments: [],
    webhookEvents: [],
    recovery: null,
  });
  assert.equal(zeroDiag.attemptState, "no_attempt");
  assert.equal(zeroDiag.latestFailureReason, NO_PAYMENT_ATTEMPT_EXPLANATION);

  // Missing Razorpay error fields remain NULL
  const rec = await store.recordPayment({
    order_id: created.order.id,
    provider: "razorpay",
    razorpay_order_id: "order_zero_1",
    razorpay_payment_id: "pay_null_err_1",
    amount_paise: 29900,
    currency: "INR",
    status: "failed",
    verified_via: "webhook",
    error_code: null,
    error_description: null,
    error_source: null,
    error_step: null,
    error_reason: null,
  });
  assert.equal(rec.error_code, null);
  assert.equal(rec.error_description, null);
  assert.equal(UNAVAILABLE_FAILURE_REASON, "Not provided by Razorpay");

  // Superadmin orders page renders chronological Payment Attempts and technical details
  const ordersPageSrc = fs.readFileSync(path.join(landingRoot, "src/app/superadmin/orders/page.js"), "utf8");
  assert.match(ordersPageSrc, /Payment Attempts/);
  assert.match(ordersPageSrc, /Technical Diagnostic Details/);
  assert.match(ordersPageSrc, /NO_PAYMENT_ATTEMPT_EXPLANATION/);
});

test("12: Authorized or processing orders cannot receive recovery emails (cron or manual)", async () => {
  const store = createMemoryCommerceStore();
  const product = makeProduct();
  const created = await store.createPendingOrder({
    order: {
      order_ref: "SORA-20261211-AUTH1",
      customer_email: "auth@example.com",
      status: "pending",
      currency: "INR",
      subtotal_paise: 29900,
      total_paise: 29900,
      provider: "razorpay",
      razorpay_order_id: "order_auth_1",
    },
    items: [
      { product_id: product.id, product_slug: product.slug, product_title: product.title, unit_price_paise: 29900, quantity: 1, currency: "INR" },
    ],
  });

  const sent = [];
  const resendClient = { emails: { async send(p) { sent.push(p); return { data: { id: "m1" }, error: null }; } } };
  const rzp = {
    orders: {
      async fetch() { return { id: "order_auth_1", status: "attempted" }; },
      async fetchPayments() {
        return {
          items: [
            { id: "pay_auth_1", order_id: "order_auth_1", amount: 29900, currency: "INR", status: "authorized", method: "card" },
          ],
        };
      },
    },
  };

  // Even manual "Send Recovery Email" must NOT send when payment is authorized/processing
  const res = await sendPaymentRecoveryEmail(created.order.id, {
    store,
    resendClient,
    razorpayClient: rzp,
    forceManual: true,
  });
  assert.equal(res.ok, false);
  assert.equal(res.reason, "payment_in_progress");
  assert.equal(sent.length, 0);
});

test("16 & 17 & 18: Server-verified purchase analytics, deduplication, and UTM attribution survival", async () => {
  const store = createMemoryCommerceStore();
  const product = makeProduct({ price_paise: 29900 });
  const keySecret = "rzp_test_analytics_secret";
  process.env.RAZORPAY_KEY_SECRET = keySecret;

  const rzp = {
    orders: {
      async create(params) {
        return { id: "order_utm_1", amount: params.amount, currency: params.currency };
      },
    },
    payments: {
      async fetch(id) {
        return {
          id,
          order_id: "order_utm_1",
          amount: 29900,
          currency: "INR",
          status: "captured",
          method: "upi",
          acquirer_data: { rrn: "612345678901" },
        };
      },
    },
  };

  const attribution = extractUtmAttribution({
    url: "https://www.sorafertility.com/products/practical-pcos-reversal-handbook?utm_source=instagram&utm_medium=paid_social&utm_campaign=pcos_launch&utm_content=reel_1",
    referrer: "https://l.instagram.com/",
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) Mobile/21E219 Instagram 324.0",
  });
  assert.equal(attribution.utm_source, "instagram");
  assert.equal(attribution.utm_campaign, "pcos_launch");
  assert.equal(attribution.is_in_app_browser, true);
  assert.equal(attribution.in_app_browser_name, "Instagram");

  // Ensure PII is stripped
  const sanitized = sanitizeCheckoutAnalyticsPayload({
    ...attribution,
    email: "secret@example.com",
    customer_phone: "+919876543210",
    razorpay_payment_id: "pay_secret",
  });
  assert.equal("email" in sanitized, false);
  assert.equal("customer_phone" in sanitized, false);
  assert.equal("razorpay_payment_id" in sanitized, false);

  const checkout = await createConsumerCheckout({
    productIdentifier: product.slug,
    customerEmail: "utm@example.com",
    customerPhone: "9876543210",
    customerPhoneCountryCode: "+91",
    attribution,
    store,
    razorpayClient: rzp,
    productsOverride: [product],
  });
  assert.equal(checkout.ok, true);

  // Before payment verification: 0 purchase_completed events
  let events = await store.listCheckoutFunnelEvents();
  assert.equal(events.filter((e) => e.event_name === "purchase_completed").length, 0);

  // 16 & 17. Verify payment + fire duplicate payment.captured webhook -> purchase_completed fires ONCE with UTM attribution
  const sig = crypto.createHmac("sha256", keySecret).update("order_utm_1|pay_utm_1").digest("hex");
  const ver = await verifyConsumerPayment({
    orderRef: checkout.checkout.orderRef,
    razorpayOrderId: "order_utm_1",
    razorpayPaymentId: "pay_utm_1",
    razorpaySignature: sig,
    keySecret,
    store,
    razorpayClient: rzp,
    emailSender: async () => {},
  });
  assert.equal(ver.ok, true);

  await processConsumerWebhookEvent({
    eventId: "evt_utm_cap_1",
    eventType: "payment.captured",
    paymentEntity: {
      id: "pay_utm_1",
      order_id: "order_utm_1",
      amount: 29900,
      currency: "INR",
      method: "upi",
      acquirer_data: { rrn: "612345678901" },
    },
    store,
  });

  events = await store.listCheckoutFunnelEvents();
  const purchases = events.filter((e) => e.event_name === "purchase_completed");
  const captures = events.filter((e) => e.event_name === "payment_captured");
  assert.equal(purchases.length, 1);
  assert.equal(captures.length, 1);
  assert.equal(purchases[0].utm_source, "instagram");
  assert.equal(purchases[0].utm_campaign, "pcos_launch");
  assert.equal(purchases[0].is_in_app_browser, true);
  assert.equal(purchases[0].order_ref, checkout.checkout.orderRef);

  // Funnel metrics computation
  const funnel = computeCheckoutFunnelMetrics(events, {});
  assert.equal(funnel.counts.purchase_completed, 1);
  assert.equal(funnel.integrations.gtmConfigured, false);
  assert.equal(funnel.integrations.metaPixelConfigured, false);

  // Client analytics API rejects purchase_completed from browser
  const apiSrc = fs.readFileSync(path.join(landingRoot, "src/app/api/commerce/analytics/route.js"), "utf8");
  const setMatch = apiSrc.match(/CLIENT_ALLOWED_EVENTS\s*=\s*new Set\(\[([\s\S]*?)\]\)/);
  assert.ok(setMatch);
  assert.equal(setMatch[1].includes("purchase_completed"), false);
  assert.equal(setMatch[1].includes("payment_captured"), false);
});

test("Regression: Stale created payment (>15m) does not block recovery, fresh created (<15m) blocks, refunded/cancelled blocked, and phone consent respected", async () => {
  const store = createMemoryCommerceStore();
  const product = makeProduct();
  const now = new Date("2026-12-11T12:00:00Z");

  // 1. Order with a stale 20-minute-old `created` payment + an earlier failed attempt -> MUST be eligible for recovery
  const staleOrd = await store.createPendingOrder({
    order: {
      order_ref: "SORA-20261211-STALE1",
      customer_email: "stale@example.com",
      status: "pending",
      currency: "INR",
      subtotal_paise: 29900,
      total_paise: 29900,
      provider: "razorpay",
      razorpay_order_id: "order_stale_1",
      created_at: new Date(now.getTime() - 25 * 60_000).toISOString(),
    },
    items: [
      { product_id: product.id, product_slug: product.slug, product_title: product.title, unit_price_paise: 29900, quantity: 1, currency: "INR" },
    ],
  });
  await store.recordPayment({
    order_id: staleOrd.order.id,
    provider: "razorpay",
    razorpay_order_id: "order_stale_1",
    razorpay_payment_id: "pay_fail_first",
    amount_paise: 29900,
    currency: "INR",
    status: "failed",
    verified_via: "webhook",
    error_code: "BAD_REQUEST_ERROR",
  });
  await store.recordPayment({
    order_id: staleOrd.order.id,
    provider: "razorpay",
    razorpay_order_id: "order_stale_1",
    razorpay_payment_id: "pay_created_old",
    amount_paise: 29900,
    currency: "INR",
    status: "created",
    verified_via: "api",
    attempt_timestamp: new Date(now.getTime() - 20 * 60_000).toISOString(),
  });

  const sent = [];
  const resendClient = { emails: { async send(p) { sent.push(p); return { data: { id: `m_${sent.length}` }, error: null }; } } };
  const rzpStale = {
    orders: {
      async fetch() { return { id: "order_stale_1", status: "attempted" }; },
      async fetchPayments() {
        return {
          items: [
            { id: "pay_fail_first", order_id: "order_stale_1", amount: 29900, currency: "INR", status: "failed", error_code: "BAD_REQUEST_ERROR" },
            { id: "pay_created_old", order_id: "order_stale_1", amount: 29900, currency: "INR", status: "created", created_at: Math.floor((now.getTime() - 20 * 60_000) / 1000) },
          ],
        };
      },
    },
  };

  const staleRes = await sendPaymentRecoveryEmail(staleOrd.order.id, {
    store,
    resendClient,
    razorpayClient: rzpStale,
    env: { RESEND_API_KEY: "re_live_mock", RESEND_FROM_EMAIL: "SORA <hello@sorafertility.com>" },
    forceManual: true,
    now,
  });
  assert.equal(staleRes.ok, true);
  assert.equal(sent.length, 1);

  // 2. Order with a fresh 5-minute-old `created` payment -> MUST be skipped as payment_in_progress
  const freshOrd = await store.createPendingOrder({
    order: {
      order_ref: "SORA-20261211-FRESH1",
      customer_email: "fresh@example.com",
      status: "pending",
      currency: "INR",
      subtotal_paise: 29900,
      total_paise: 29900,
      provider: "razorpay",
      razorpay_order_id: "order_fresh_1",
      created_at: new Date(now.getTime() - 10 * 60_000).toISOString(),
    },
    items: [
      { product_id: product.id, product_slug: product.slug, product_title: product.title, unit_price_paise: 29900, quantity: 1, currency: "INR" },
    ],
  });
  const rzpFresh = {
    orders: {
      async fetch() { return { id: "order_fresh_1", status: "attempted" }; },
      async fetchPayments() {
        return {
          items: [
            { id: "pay_created_fresh", order_id: "order_fresh_1", amount: 29900, currency: "INR", status: "created", created_at: Math.floor((now.getTime() - 5 * 60_000) / 1000) },
          ],
        };
      },
    },
  };
  const freshRes = await sendPaymentRecoveryEmail(freshOrd.order.id, {
    store,
    resendClient,
    razorpayClient: rzpFresh,
    env: { RESEND_API_KEY: "re_live_mock", RESEND_FROM_EMAIL: "SORA <hello@sorafertility.com>" },
    forceManual: true,
    now,
  });
  assert.equal(freshRes.ok, false);
  assert.equal(freshRes.reason, "payment_in_progress");
  assert.equal(sent.length, 1);

  // 3. Cancelled & refunded orders never receive recovery emails
  const cancelledOrd = await store.createPendingOrder({
    order: {
      order_ref: "SORA-20261211-CANC1",
      customer_email: "canc@example.com",
      status: "cancelled",
      currency: "INR",
      subtotal_paise: 29900,
      total_paise: 29900,
      provider: "razorpay",
      razorpay_order_id: "order_canc_1",
    },
    items: [
      { product_id: product.id, product_slug: product.slug, product_title: product.title, unit_price_paise: 29900, quantity: 1, currency: "INR" },
    ],
  });
  const cancRes = await sendPaymentRecoveryEmail(cancelledOrd.order.id, { store, resendClient, forceManual: true, now });
  assert.equal(cancRes.ok, false);
  assert.equal(cancRes.reason, "order_not_recoverable");

  // 4. phoneConsent false leaves phone_consent_at null
  const noConsentCheckout = await createConsumerCheckout({
    productIdentifier: product.slug,
    customerEmail: "noconsent@example.com",
    customerPhone: "9876543210",
    customerPhoneCountryCode: "+91",
    phoneConsent: false,
    store,
    razorpayClient: { orders: { async create() { return { id: "order_nc_1" }; } } },
    productsOverride: [product],
  });
  const ncOrder = await store.getOrderByRef(noConsentCheckout.checkout.orderRef);
  assert.equal(ncOrder.customer_phone, "+919876543210");
  assert.equal(ncOrder.phone_consent_at, null);
});
