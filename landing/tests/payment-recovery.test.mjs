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
import {
  ABANDONED_CHECKOUT_MINUTES,
  OFFICIAL_LOGO_URL,
  RECOVERY_FAILED_DELAY_MINUTES,
  formatRecoveryEmailContent,
  initiateRecoveryCheckout,
  processScheduledRecoveries,
  resolveOfficialLogoUrl,
  sendPaymentRecoveryEmail,
  validateRecoveryToken,
} from "../src/lib/commerce/recovery.js";
import { computeRecoveryAnalytics } from "../src/lib/commerce/admin.js";
import { verifyCronAuthorization } from "../src/lib/cron-auth.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const landingRoot = path.resolve(__dirname, "..");

function makeProduct(overrides = {}) {
  return {
    id: crypto.randomUUID(),
    slug: "test-guide",
    title: "Test Digital Resource",
    short_description: "Short description for testing.",
    description: "Longer description for testing.",
    category: "Fertility Education",
    product_type: "digital_guide",
    price_paise: 29900,
    currency: "INR",
    status: "published",
    cover_image_url: "/sora-logo.png",
    metadata: { is_available: true },
    ...overrides,
  };
}

function makeMockResend(behavior = "ok") {
  const sent = [];
  const client = {
    emails: {
      async send(payload, options) {
        sent.push({ payload, options });
        if (behavior === "error") {
          return { data: null, error: { name: "validation_error", message: "Resend API failure" } };
        }
        return { data: { id: `re_msg_${sent.length}` }, error: null };
      },
    },
  };
  return { client, sent };
}

function makeMockRzp({ paymentsByOrder = {}, ordersById = {} } = {}) {
  let seq = 1;
  return {
    orders: {
      async create({ amount, currency, receipt }) {
        return { id: `order_rzp_${seq++}`, amount, currency, receipt, status: "created" };
      },
      async fetch(id) {
        return ordersById[id] || { id, status: "created", amount: 29900, currency: "INR" };
      },
      async fetchPayments(id) {
        return { items: paymentsByOrder[id] || [] };
      },
    },
    payments: {
      async fetch(id) {
        return {
          id,
          order_id: Object.keys(paymentsByOrder)[0] || "order_rzp_1",
          amount: 29900,
          currency: "INR",
          status: "captured",
        };
      },
    },
  };
}

test("1 & 2 & 3 & 4: Single-product, multi-product, different prices, and different quantities generate dynamic Resend emails", async () => {
  const store = createMemoryCommerceStore();
  const prodA = makeProduct({ slug: "guide-a", title: "Cycle Awareness Workbook", price_paise: 29900 });
  const prodB = makeProduct({ slug: "guide-b", title: "Digital Fertility Journal", price_paise: 19900 });

  // Single-product order
  const single = await store.createPendingOrder({
    order: {
      order_ref: "SORA-20261211-SINGLE01",
      customer_email: "ananya@example.com",
      customer_name: "Ananya",
      status: "pending",
      currency: "INR",
      subtotal_paise: 29900,
      total_paise: 29900,
      provider: "razorpay",
      razorpay_order_id: "order_single_1",
    },
    items: [
      {
        product_id: prodA.id,
        product_slug: prodA.slug,
        product_title: prodA.title,
        unit_price_paise: 29900,
        quantity: 1,
        currency: "INR",
      },
    ],
  });

  // Multi-product order with quantity = 2 on prodB
  const multi = await store.createPendingOrder({
    order: {
      order_ref: "SORA-20261211-MULTI001",
      customer_email: "meera@example.com",
      customer_name: "Meera",
      status: "pending",
      currency: "INR",
      subtotal_paise: 69700,
      total_paise: 69700,
      provider: "razorpay",
      razorpay_order_id: "order_multi_1",
    },
    items: [
      {
        product_id: prodA.id,
        product_slug: prodA.slug,
        product_title: prodA.title,
        unit_price_paise: 29900,
        quantity: 1,
        currency: "INR",
      },
      {
        product_id: prodB.id,
        product_slug: prodB.slug,
        product_title: prodB.title,
        unit_price_paise: 19900,
        quantity: 2,
        currency: "INR",
      },
    ],
  });

  const { client, sent } = makeMockResend();
  const rzp = makeMockRzp();

  const res1 = await sendPaymentRecoveryEmail(single.order.id, {
    store,
    resendClient: client,
    razorpayClient: rzp,
    env: { RESEND_API_KEY: "re_live_mock", RESEND_FROM_EMAIL: "SORA <hello@sorafertility.com>" },
    forceManual: true,
  });
  assert.equal(res1.ok, true);
  assert.equal(sent[0].payload.subject, "Your SORA purchase is almost complete");
  assert.match(sent[0].payload.text, /Cycle Awareness Workbook — ₹299/);
  assert.match(sent[0].payload.text, /Order Total: ₹299/);

  const res2 = await sendPaymentRecoveryEmail(multi.order.id, {
    store,
    resendClient: client,
    razorpayClient: rzp,
    env: { RESEND_API_KEY: "re_live_mock", RESEND_FROM_EMAIL: "SORA <hello@sorafertility.com>" },
    forceManual: true,
  });
  assert.equal(res2.ok, true);
  assert.match(sent[1].payload.text, /Cycle Awareness Workbook — ₹299/);
  assert.match(sent[1].payload.text, /Digital Fertility Journal × 2 — ₹398/);
  assert.match(sent[1].payload.text, /Order Total: ₹697/);
  assert.equal(sent[1].options.idempotencyKey, `sora-payment-recovery-${multi.order.id}`);
});

test("5 & 6 & 7 & 8: Abandoned checkout (15m), failed UPI followed by capture within 2m, duplicate webhooks, and duplicate cron runs", async () => {
  const store = createMemoryCommerceStore();
  const prod = makeProduct();
  const t0 = new Date();

  // Order A: failed UPI at t0, captured at t0 + 60s
  const ordA = await store.createPendingOrder({
    order: {
      order_ref: "SORA-20261211-RETRY001",
      customer_email: "retry@example.com",
      customer_name: "Retry User",
      status: "pending",
      currency: "INR",
      subtotal_paise: 29900,
      total_paise: 29900,
      provider: "razorpay",
      razorpay_order_id: "order_retry_1",
      created_at: t0.toISOString(),
    },
    items: [
      { product_id: prod.id, product_slug: prod.slug, product_title: prod.title, unit_price_paise: 29900, quantity: 1, currency: "INR" },
    ],
  });

  // Order B: abandoned checkout created 20 mins before t0 + 25m
  const ordB = await store.createPendingOrder({
    order: {
      order_ref: "SORA-20261211-ABANDON1",
      customer_email: "abandon@example.com",
      customer_name: "Abandon User",
      status: "pending",
      currency: "INR",
      subtotal_paise: 29900,
      total_paise: 29900,
      provider: "razorpay",
      razorpay_order_id: "order_abandon_1",
      created_at: t0.toISOString(),
    },
    items: [
      { product_id: prod.id, product_slug: prod.slug, product_title: prod.title, unit_price_paise: 29900, quantity: 1, currency: "INR" },
    ],
  });

  // 1. Webhook payment.failed on Order A — keeps order pending and sets 2-minute grace window
  const failEvt = await processConsumerWebhookEvent({
    eventId: "evt_fail_1",
    eventType: "payment.failed",
    paymentEntity: {
      id: "pay_fail_1",
      order_id: "order_retry_1",
      amount: 29900,
      currency: "INR",
      error_code: "BAD_REQUEST_ERROR",
      error_description: "UPI collect expired",
    },
    store,
  });
  assert.equal(failEvt.ok, true);
  const ordAAfterFail = await store.getOrderById(ordA.order.id);
  assert.equal(ordAAfterFail.status, "pending", "Single failed attempt must not permanently fail order");

  // Duplicate webhook is ignored idempotently
  const dupFailEvt = await processConsumerWebhookEvent({
    eventId: "evt_fail_1",
    eventType: "payment.failed",
    paymentEntity: { id: "pay_fail_1", order_id: "order_retry_1", amount: 29900, currency: "INR" },
    store,
  });
  assert.equal(dupFailEvt.duplicate, true);

  // Within 2-minute window, Order A is NOT sent an email
  const { client, sent } = makeMockResend();
  const earlyCron = await processScheduledRecoveries({
    store,
    resendClient: client,
    razorpayClient: makeMockRzp(),
    env: { RESEND_API_KEY: "re_live_mock", RESEND_FROM_EMAIL: "SORA <hello@sorafertility.com>" },
    now: new Date(t0.getTime() + (RECOVERY_FAILED_DELAY_MINUTES - 1) * 60_000),
  });
  assert.equal(earlyCron.sent, 0);

  // Customer retries and payment.captured arrives -> cancels pending recovery
  const capEvt = await processConsumerWebhookEvent({
    eventId: "evt_cap_1",
    eventType: "payment.captured",
    paymentEntity: { id: "pay_cap_1", order_id: "order_retry_1", amount: 29900, currency: "INR" },
    store,
  });
  assert.equal(capEvt.ok, true);
  const recA = await store.getRecoveryByOrderId(ordA.order.id);
  assert.equal(recA.recovery_status, "cancelled");

  // Run cron at t0 + 16 minutes: Order B (abandoned >= 15m) gets 1 recovery email; Order A gets 0
  const cronRun1 = await processScheduledRecoveries({
    store,
    resendClient: client,
    razorpayClient: makeMockRzp(),
    env: { RESEND_API_KEY: "re_live_mock", RESEND_FROM_EMAIL: "SORA <hello@sorafertility.com>" },
    now: new Date(t0.getTime() + (ABANDONED_CHECKOUT_MINUTES + 1) * 60_000),
  });
  assert.equal(cronRun1.sent, 1);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].payload.to, "abandon@example.com");

  // Duplicate cron execution sends 0 additional emails
  const cronRun2 = await processScheduledRecoveries({
    store,
    resendClient: client,
    razorpayClient: makeMockRzp(),
    env: { RESEND_API_KEY: "re_live_mock", RESEND_FROM_EMAIL: "SORA <hello@sorafertility.com>" },
    now: new Date(t0.getTime() + (ABANDONED_CHECKOUT_MINUTES + 5) * 60_000),
  });
  assert.equal(cronRun2.sent, 0);
  assert.equal(sent.length, 1);
});

test("9 & 10 & 11 & 13: Recovery checkout restores original order/price even if catalog price changes, rejects expired token & already-paid order", async () => {
  const store = createMemoryCommerceStore();
  // Catalog price is now ₹399, while original order was created at ₹299
  const prodUpdated = makeProduct({ slug: "pcos-handbook", title: "PCOS Handbook", price_paise: 39900 });

  const orig = await store.createPendingOrder({
    order: {
      order_ref: "SORA-20261211-HIST0001",
      customer_email: "hist@example.com",
      customer_name: "Hist Customer",
      status: "pending",
      currency: "INR",
      subtotal_paise: 29900,
      total_paise: 29900,
      provider: "razorpay",
      razorpay_order_id: "order_hist_1",
    },
    items: [
      { product_id: prodUpdated.id, product_slug: prodUpdated.slug, product_title: prodUpdated.title, unit_price_paise: 29900, quantity: 1, currency: "INR" },
    ],
  });

  const { client, sent } = makeMockResend();
  const rzp = makeMockRzp({
    ordersById: { order_hist_1: { id: "order_hist_1", status: "created", amount: 29900, currency: "INR" } },
    paymentsByOrder: { order_hist_1: [] },
  });

  const sendRes = await sendPaymentRecoveryEmail(orig.order.id, {
    store,
    resendClient: client,
    razorpayClient: rzp,
    env: { RESEND_API_KEY: "re_live_mock", RESEND_FROM_EMAIL: "SORA <hello@sorafertility.com>" },
    forceManual: true,
  });
  assert.equal(sendRes.ok, true);

  const urlMatch = sent[0].payload.text.match(/recover=([^\s&]+)/);
  assert.ok(urlMatch, "Recovery URL token must be present in email");
  const rawToken = decodeURIComponent(urlMatch[1]);

  // 13. Restores original order at historical ₹299 (29900 paise) even though catalog is ₹399
  const validated = await validateRecoveryToken({
    rawToken,
    store,
    productsOverride: [prodUpdated],
  });
  assert.equal(validated.ok, true);
  assert.equal(validated.order.totalPaise, 29900);

  const checkoutInit = await initiateRecoveryCheckout({
    rawToken,
    store,
    razorpayClient: rzp,
    productsOverride: [prodUpdated],
  });
  assert.equal(checkoutInit.ok, true);
  assert.equal(checkoutInit.resumedOriginalOrder, true);
  assert.equal(checkoutInit.checkout.amountPaise, 29900);
  assert.equal(checkoutInit.checkout.razorpayOrderId, "order_hist_1");

  // 9. Customer completes payment verification -> recovery transitions to 'recovered'
  const keySecret = "test_rzp_secret";
  const sig = crypto.createHmac("sha256", keySecret).update("order_hist_1|pay_hist_ok").digest("hex");
  const verified = await verifyConsumerPayment({
    orderRef: orig.order.order_ref,
    razorpayOrderId: "order_hist_1",
    razorpayPaymentId: "pay_hist_ok",
    razorpaySignature: sig,
    keySecret,
    store,
    razorpayClient: rzp,
    emailSender: async () => {},
  });
  assert.equal(verified.ok, true);
  const recAfterPay = await store.getRecoveryByOrderId(orig.order.id);
  assert.equal(recAfterPay.recovery_status, "recovered");
  assert.ok(recAfterPay.recovered_at);

  // 11. Already-paid order rejects both recovery link and manual recovery email
  const paidLinkCheck = await validateRecoveryToken({ rawToken, store, productsOverride: [prodUpdated] });
  assert.equal(paidLinkCheck.ok, false);
  assert.equal(paidLinkCheck.status, 409);
  const paidEmailCheck = await sendPaymentRecoveryEmail(orig.order.id, {
    store,
    resendClient: client,
    razorpayClient: rzp,
    forceManual: true,
  });
  assert.equal(paidEmailCheck.ok, false);
  assert.equal(paidEmailCheck.reason, "already_paid");

  // 10. Expired recovery token is rejected cleanly
  const expOrd = await store.createPendingOrder({
    order: {
      order_ref: "SORA-20261211-EXP00001",
      customer_email: "exp@example.com",
      status: "pending",
      currency: "INR",
      subtotal_paise: 29900,
      total_paise: 29900,
      provider: "razorpay",
      razorpay_order_id: "order_exp_1",
    },
    items: [
      { product_id: prodUpdated.id, product_slug: prodUpdated.slug, product_title: prodUpdated.title, unit_price_paise: 29900, quantity: 1, currency: "INR" },
    ],
  });
  const expSend = await sendPaymentRecoveryEmail(expOrd.order.id, {
    store,
    resendClient: client,
    razorpayClient: rzp,
    env: { RESEND_API_KEY: "re_live_mock", RESEND_FROM_EMAIL: "SORA <hello@sorafertility.com>" },
    forceManual: true,
    now: new Date("2026-12-01T00:00:00Z"),
  });
  assert.equal(expSend.ok, true);
  const expToken = decodeURIComponent(sent[1].payload.text.match(/recover=([^\s&]+)/)[1]);
  const expCheck = await validateRecoveryToken({
    rawToken: expToken,
    store,
    now: new Date("2026-12-03T00:00:00Z"),
  });
  assert.equal(expCheck.ok, false);
  assert.equal(expCheck.status, 410);
  assert.equal(expCheck.reason, "expired");
});

test("12 & 14 & 15: Resend failure tracking, manual admin recovery, analytics, and new catalog product without code changes", async () => {
  const store = createMemoryCommerceStore();
  // Brand-new product never referenced anywhere in codebase
  const futureProduct = makeProduct({
    slug: "egg-freezing-2027-blueprint",
    title: "Egg Freezing 2027 Blueprint",
    price_paise: 49900,
  });

  const rzp = makeMockRzp();
  const checkout = await createConsumerCheckout({
    productIdentifier: futureProduct.slug,
    customerEmail: "future@example.com",
    customerName: "Future User",
    store,
    razorpayClient: rzp,
    productsOverride: [futureProduct],
  });
  assert.equal(checkout.ok, true);

  const ord = await store.getOrderByRef(checkout.checkout.orderRef);

  // 12. Resend API failure increments retry_count and stores last_error without locking permanently
  const { client: failResend } = makeMockResend("error");
  const failSend = await sendPaymentRecoveryEmail(ord.id, {
    store,
    resendClient: failResend,
    razorpayClient: rzp,
    env: { RESEND_API_KEY: "re_live_mock", RESEND_FROM_EMAIL: "SORA <hello@sorafertility.com>" },
    forceManual: true,
  });
  assert.equal(failSend.ok, false);
  assert.equal(failSend.recovery.recovery_status, "failed");
  assert.equal(failSend.recovery.retry_count, 1);
  assert.match(failSend.recovery.last_error, /Resend API failure/);

  // 14 & 15. Manual admin retry succeeds for the brand-new catalog product with zero product-specific code
  const { client: okResend, sent } = makeMockResend("ok");
  const okSend = await sendPaymentRecoveryEmail(ord.id, {
    store,
    resendClient: okResend,
    razorpayClient: rzp,
    env: { RESEND_API_KEY: "re_live_mock", RESEND_FROM_EMAIL: "SORA <hello@sorafertility.com>" },
    triggerType: "manual_admin",
    forceManual: true,
  });
  assert.equal(okSend.ok, true);
  assert.match(sent[0].payload.text, /Egg Freezing 2027 Blueprint — ₹499/);

  // Analytics calculation
  const analytics = computeRecoveryAnalytics({
    orders: [ord],
    recoveries: [okSend.recovery],
  });
  assert.equal(analytics.eligibleUnpaidOrders, 1);
  assert.equal(analytics.recoveryEmailsSent, 1);

  // Verify no hardcoded product names in recovery.js
  const recoverySrc = fs.readFileSync(path.join(landingRoot, "src/lib/commerce/recovery.js"), "utf8");
  assert.equal(/Practical PCOS Reversal Handbook|Digital Fertility Journal/i.test(recoverySrc), false);
});

test("16. Official HTTPS logo branding, CRON_SECRET auth, and safe single-order targetOrderId testing", async () => {
  // Official logo asset exists locally and resolves to absolute HTTPS URL even from localhost
  assert.equal(fs.existsSync(path.join(landingRoot, "public/sora-logo.png")), true);
  assert.equal(OFFICIAL_LOGO_URL, "https://www.sorafertility.com/sora-logo.png");
  assert.equal(resolveOfficialLogoUrl("http://localhost:3000"), OFFICIAL_LOGO_URL);
  assert.equal(resolveOfficialLogoUrl("https://www.sorafertility.com/"), OFFICIAL_LOGO_URL);

  const emailContent = formatRecoveryEmailContent({
    order: { order_ref: "SORA-20261211-LOGO1", customer_name: "Ananya", currency: "INR", total_paise: 29900 },
    items: [{ product_title: "PCOS Guide", quantity: 1, unit_price_paise: 29900 }],
    recoveryUrl: "https://www.sorafertility.com/checkout?recover=tok_1",
  });
  assert.match(emailContent.html, /<img[^>]+src="https:\/\/www\.sorafertility\.com\/sora-logo\.png"/);
  assert.match(emailContent.html, /alt="SORA Fertility"/);
  assert.match(emailContent.html, /width="132"/);
  assert.match(emailContent.html, /display:block/);
  assert.match(emailContent.html, /height:auto/);
  assert.equal(/text-transform:uppercase;color:#B85D6F;">SORA Fertility</i.test(emailContent.html), false);

  // CRON_SECRET verification
  assert.equal(verifyCronAuthorization("Bearer secret123", "").status, 503);
  assert.equal(verifyCronAuthorization("Bearer wrong", "secret123").status, 401);
  assert.equal(verifyCronAuthorization("Bearer secret123", "secret123").ok, true);

  // Safe single-order targeting via targetOrderId
  const store = createMemoryCommerceStore();
  const prod = makeProduct({ price_paise: 29900 });
  const t0 = new Date("2026-12-11T10:00:00Z");

  const unpaidTestOrd = await store.createPendingOrder({
    order: {
      order_ref: "SORA-20261211-TARG1",
      customer_email: "test-target@example.com",
      customer_name: "Test Target",
      status: "pending",
      currency: "INR",
      subtotal_paise: 29900,
      total_paise: 29900,
      provider: "razorpay",
      razorpay_order_id: "order_targ_1",
      created_at: t0.toISOString(),
    },
    items: [
      { product_id: prod.id, product_slug: prod.slug, product_title: prod.title, unit_price_paise: 29900, quantity: 1, currency: "INR" },
    ],
  });

  const otherUnpaidOrd = await store.createPendingOrder({
    order: {
      order_ref: "SORA-20261211-OTHER1",
      customer_email: "other-customer@example.com",
      customer_name: "Other Customer",
      status: "pending",
      currency: "INR",
      subtotal_paise: 29900,
      total_paise: 29900,
      provider: "razorpay",
      razorpay_order_id: "order_other_1",
      created_at: t0.toISOString(),
    },
    items: [
      { product_id: prod.id, product_slug: prod.slug, product_title: prod.title, unit_price_paise: 29900, quantity: 1, currency: "INR" },
    ],
  });

  const paidOrd = await store.createPendingOrder({
    order: {
      order_ref: "SORA-20261211-PAID1",
      customer_email: "paid@example.com",
      customer_name: "Paid Customer",
      status: "paid",
      currency: "INR",
      subtotal_paise: 29900,
      total_paise: 29900,
      provider: "razorpay",
      razorpay_order_id: "order_paid_1",
      created_at: t0.toISOString(),
    },
    items: [
      { product_id: prod.id, product_slug: prod.slug, product_title: prod.title, unit_price_paise: 29900, quantity: 1, currency: "INR" },
    ],
  });

  const { client: resendClient, sent } = makeMockResend("ok");
  const rzp = makeMockRzp({
    ordersById: {
      order_targ_1: { id: "order_targ_1", status: "created", amount: 29900, currency: "INR" },
      order_other_1: { id: "order_other_1", status: "created", amount: 29900, currency: "INR" },
    },
    paymentsByOrder: { order_targ_1: [], order_other_1: [] },
  });
  const env = { RESEND_API_KEY: "re_live_mock", RESEND_FROM_EMAIL: "SORA <hello@sorafertility.com>" };

  // Before 15-minute delay: targeted order is not sent yet
  const beforeDelay = await processScheduledRecoveries({
    store,
    resendClient,
    razorpayClient: rzp,
    siteOrigin: "http://localhost:3000",
    env,
    now: new Date(t0.getTime() + (ABANDONED_CHECKOUT_MINUTES - 1) * 60_000),
    targetOrderId: unpaidTestOrd.order.id,
  });
  assert.equal(beforeDelay.sent, 0);
  assert.equal(beforeDelay.details[0].reason, "retry_window_active");
  assert.equal(sent.length, 0);

  // After 15-minute delay: ONLY targeted unpaid order receives 1 email; otherUnpaidOrd is untouched
  const afterDelay = await processScheduledRecoveries({
    store,
    resendClient,
    razorpayClient: rzp,
    siteOrigin: "http://localhost:3000",
    env,
    now: new Date(t0.getTime() + (ABANDONED_CHECKOUT_MINUTES + 1) * 60_000),
    targetOrderId: unpaidTestOrd.order.id,
  });
  assert.equal(afterDelay.targetedOrderId, unpaidTestOrd.order.id);
  assert.equal(afterDelay.checked, 1);
  assert.equal(afterDelay.sent, 1);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].payload.to, "test-target@example.com");
  assert.match(sent[0].payload.html, /https:\/\/www\.sorafertility\.com\/sora-logo\.png/);
  assert.equal(await store.getRecoveryByOrderId(otherUnpaidOrd.order.id), null);

  // Re-running for same targetOrderId never sends a duplicate
  const repeatRun = await processScheduledRecoveries({
    store,
    resendClient,
    razorpayClient: rzp,
    siteOrigin: "http://localhost:3000",
    env,
    now: new Date(t0.getTime() + (ABANDONED_CHECKOUT_MINUTES + 5) * 60_000),
    targetOrderId: unpaidTestOrd.order.id,
  });
  assert.equal(repeatRun.sent, 0);
  assert.equal(sent.length, 1);

  // Paid order never receives recovery email
  const paidRun = await processScheduledRecoveries({
    store,
    resendClient,
    razorpayClient: rzp,
    siteOrigin: "http://localhost:3000",
    env,
    now: new Date(t0.getTime() + (ABANDONED_CHECKOUT_MINUTES + 5) * 60_000),
    targetOrderId: paidOrd.order.id,
  });
  assert.equal(paidRun.sent, 0);
  assert.equal(paidRun.skippedPaid, 1);
  assert.equal(paidRun.details[0].reason, "already_paid");
  assert.equal(sent.length, 1);
});
