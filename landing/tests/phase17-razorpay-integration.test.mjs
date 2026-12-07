import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {
  validateRazorpayConfig,
  verifyRazorpaySubscriptionSignature,
} from "../src/lib/commerce/security.js";
import { createMemoryCommerceStore } from "../src/lib/commerce/store.js";
import {
  createConsumerCheckout,
  processConsumerWebhookEvent,
  reconcileConsumerOrder,
  verifyConsumerPayment,
} from "../src/lib/commerce/service.js";
import { createMembershipSubscription } from "../src/lib/membership/subscriptions.js";

const ROOT = process.cwd();
const readFile = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

test("Phase 17 — Razorpay config validator blocks placeholders and live keys in staging/dev", () => {
  const placeholder = validateRazorpayConfig({
    RAZORPAY_KEY_ID: "rzp_test_placeholder",
    RAZORPAY_KEY_SECRET: "rzp_secret_placeholder",
  });
  assert.equal(placeholder.ok, false);
  assert.equal(placeholder.mode, "unconfigured");

  const liveInStaging = validateRazorpayConfig({
    NODE_ENV: "production",
    NEXT_PUBLIC_SUPABASE_URL: "https://ivkxtuoaxbcerrckbwwt.supabase.co",
    RAZORPAY_KEY_ID: "rzp_live_123456",
    RAZORPAY_KEY_SECRET: "real_secret",
    NEXT_PUBLIC_RAZORPAY_KEY_ID: "rzp_live_123456",
  });
  assert.equal(liveInStaging.ok, false);
  assert.equal(liveInStaging.mode, "live_blocked");

  const validTest = validateRazorpayConfig({
    NODE_ENV: "development",
    NEXT_PUBLIC_SUPABASE_URL: "https://ivkxtuoaxbcerrckbwwt.supabase.co",
    RAZORPAY_KEY_ID: "rzp_test_abc123",
    RAZORPAY_KEY_SECRET: "secret_abc123",
    NEXT_PUBLIC_RAZORPAY_KEY_ID: "rzp_test_abc123",
    RAZORPAY_WEBHOOK_SECRET: "whsec_123",
  });
  assert.equal(validTest.ok, true);
  assert.equal(validTest.mode, "test");
});

test("Phase 17 — Checkout handles invalid gateway credentials cleanly (503)", async () => {
  const store = createMemoryCommerceStore();
  const product = {
    id: "p17",
    slug: "guide-17",
    title: "Guide 17",
    status: "published",
    currency: "INR",
    price_paise: 49900,
  };
  const res = await createConsumerCheckout({
    productIdentifier: "guide-17",
    customerEmail: "user@example.com",
    store,
    productsOverride: [product],
    razorpayClient: {
      orders: {
        async create() {
          const err = new Error("Authentication failed");
          err.statusCode = 401;
          throw err;
        },
      },
    },
  });
  assert.equal(res.ok, false);
  assert.equal(res.status, 503);
});

test("Phase 17 — Authorized-but-not-captured payment does NOT grant access; captured payment grants access", async () => {
  const store = createMemoryCommerceStore();
  const { order } = await store.createPendingOrder({
    order: {
      order_ref: "SORA-17-AUTH",
      user_id: "u17",
      customer_email: "u17@example.com",
      status: "pending",
      currency: "INR",
      subtotal_paise: 49900,
      total_paise: 49900,
      provider: "razorpay",
      razorpay_order_id: "order_rzp_17",
    },
    item: {
      product_id: "p17",
      product_slug: "guide-17",
      product_title: "Guide 17",
      unit_price_paise: 49900,
      quantity: 1,
      currency: "INR",
    },
  });

  const sig = crypto
    .createHmac("sha256", "sec17")
    .update("order_rzp_17|pay_rzp_17")
    .digest("hex");

  // 1. Authorized (not captured) must return 402 and grant ZERO entitlements
  const authOnly = await verifyConsumerPayment({
    orderRef: order.order_ref,
    razorpayOrderId: "order_rzp_17",
    razorpayPaymentId: "pay_rzp_17",
    razorpaySignature: sig,
    keySecret: "sec17",
    store,
    razorpayClient: {
      payments: {
        async fetch() {
          return {
            id: "pay_rzp_17",
            order_id: "order_rzp_17",
            amount: 49900,
            currency: "INR",
            status: "authorized",
          };
        },
      },
    },
    emailSender: async () => {},
  });
  assert.equal(authOnly.ok, false);
  assert.equal(authOnly.status, 402);
  assert.equal((await store.getEntitlementsByOrderId(order.id)).length, 0);

  // 2. Captured payment grants exactly 1 entitlement
  const captured = await verifyConsumerPayment({
    orderRef: order.order_ref,
    razorpayOrderId: "order_rzp_17",
    razorpayPaymentId: "pay_rzp_17",
    razorpaySignature: sig,
    keySecret: "sec17",
    store,
    razorpayClient: {
      payments: {
        async fetch() {
          return {
            id: "pay_rzp_17",
            order_id: "order_rzp_17",
            amount: 49900,
            currency: "INR",
            status: "captured",
          };
        },
      },
    },
    emailSender: async () => {},
  });
  assert.equal(captured.ok, true);
  assert.equal((await store.getEntitlementsByOrderId(order.id)).length, 1);
});

test("Phase 17 — Out-of-order payment.failed webhook never downgrades paid order, and order.paid / reconcile work", async () => {
  const store = createMemoryCommerceStore();
  const { order } = await store.createPendingOrder({
    order: {
      order_ref: "SORA-17-OOO",
      user_id: "u17",
      customer_email: "u17@example.com",
      status: "pending",
      currency: "INR",
      subtotal_paise: 49900,
      total_paise: 49900,
      provider: "razorpay",
      razorpay_order_id: "order_rzp_ooo",
    },
    item: {
      product_id: "p17",
      product_slug: "guide-17",
      product_title: "Guide 17",
      unit_price_paise: 49900,
      quantity: 1,
      currency: "INR",
    },
  });

  // order.paid arrives first
  const paidRes = await processConsumerWebhookEvent({
    eventId: "evt_order_paid_1",
    eventType: "order.paid",
    paymentEntity: { order_id: "order_rzp_ooo", amount: 49900, currency: "INR" },
    store,
  });
  assert.equal(paidRes.ok, true);
  assert.equal((await store.getOrderByRef(order.order_ref)).status, "paid");

  // Late out-of-order payment.failed arrives
  await processConsumerWebhookEvent({
    eventId: "evt_late_fail_1",
    eventType: "payment.failed",
    paymentEntity: { id: "pay_old_fail", order_id: "order_rzp_ooo", amount: 49900, currency: "INR" },
    store,
  });
  assert.equal((await store.getOrderByRef(order.order_ref)).status, "paid");

  // Reconcile pending order via Razorpay API
  const { order: pendingOrd } = await store.createPendingOrder({
    order: {
      order_ref: "SORA-17-REC",
      user_id: "u17",
      customer_email: "u17@example.com",
      status: "pending",
      currency: "INR",
      subtotal_paise: 49900,
      total_paise: 49900,
      provider: "razorpay",
      razorpay_order_id: "order_rzp_rec",
    },
    item: {
      product_id: "p17",
      product_slug: "guide-17",
      product_title: "Guide 17",
      unit_price_paise: 49900,
      quantity: 1,
      currency: "INR",
    },
  });

  const recRes = await reconcileConsumerOrder({
    orderRef: pendingOrd.order_ref,
    store,
    razorpayClient: {
      orders: {
        async fetchPayments() {
          return {
            items: [{ id: "pay_rec_1", status: "captured", amount: 49900, currency: "INR" }],
          };
        },
      },
    },
  });
  assert.equal(recRes.ok, true);
  assert.equal(recRes.orderStatus, "paid");
  assert.equal(recRes.reconciled, true);
});

test("Phase 17 — Membership subscription signature verification and plan validation", async () => {
  const sig = crypto
    .createHmac("sha256", "sub_secret")
    .update("pay_sub_1|sub_123")
    .digest("hex");

  assert.equal(
    verifyRazorpaySubscriptionSignature({
      razorpayPaymentId: "pay_sub_1",
      razorpaySubscriptionId: "sub_123",
      razorpaySignature: sig,
      keySecret: "sub_secret",
    }),
    true
  );
  assert.equal(
    verifyRazorpaySubscriptionSignature({
      razorpayPaymentId: "pay_sub_1",
      razorpaySubscriptionId: "sub_123",
      razorpaySignature: "bad_sig",
      keySecret: "sub_secret",
    }),
    false
  );

  const missingPlanId = await createMembershipSubscription({
    plan: { id: "pl1", slug: "premium", name: "SORA+", access_rules: {} },
    interval: "monthly",
    user: { id: "u1" },
  });
  assert.equal(missingPlanId.ok, false);
  assert.equal(missingPlanId.status, 503);

  assert.match(
    readFile("src/app/api/superadmin/commerce/orders/[id]/reconcile/route.js"),
    /authorizeSuperadminRequest/
  );
  assert.match(readFile("src/app/api/membership/subscribe/route.js"), /getConsumerSession/);
  assert.match(readFile("src/app/api/membership/verify/route.js"), /getConsumerSession/);
});
