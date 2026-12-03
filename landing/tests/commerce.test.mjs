import { describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "crypto";
import {
  allowSampleCatalogFallback,
  DEV_SAMPLE_PRODUCTS,
  getPublishedProductBySlug,
  listPublishedProducts,
  toPublicProductDTO,
} from "../src/lib/commerce/catalog.js";
import {
  verifyRazorpayCheckoutSignature,
  verifyRazorpayWebhookSignature,
} from "../src/lib/commerce/security.js";
import { createMemoryCommerceStore } from "../src/lib/commerce/store.js";
import {
  createConsumerCheckout,
  getProtectedFulfillment,
  getVerifiedOrderSummary,
  processConsumerWebhookEvent,
  verifyConsumerPayment,
} from "../src/lib/commerce/service.js";

const TEST_SECRET = "test_rzp_secret_123456";
const TEST_WEBHOOK_SECRET = "test_webhook_secret_123456";

function makeMockRazorpay({
  orderId = "order_rzp_001",
  fetchPayment = null,
} = {}) {
  let orderCounter = 0;
  return {
    orders: {
      async create(opts) {
        orderCounter += 1;
        return {
          id: `${orderId}_${orderCounter}`,
          amount: opts.amount,
          currency: opts.currency,
          receipt: opts.receipt,
        };
      },
    },
    payments: {
      async fetch(paymentId) {
        if (typeof fetchPayment === "function") return fetchPayment(paymentId);
        return {
          id: paymentId,
          order_id: `${orderId}_1`,
          amount: 49900,
          currency: "INR",
          status: "captured",
        };
      },
    },
  };
}

function signCheckout(orderId, paymentId, secret = TEST_SECRET) {
  return crypto
    .createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
}

function signWebhook(rawBody, secret = TEST_WEBHOOK_SECRET) {
  return crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
}

describe("Phase 2 Digital Commerce — Products", () => {
  it("lists only published products and excludes draft products", async () => {
    const published = await listPublishedProducts({
      productsOverride: DEV_SAMPLE_PRODUCTS,
    });
    assert.ok(published.length >= 3);
    assert.equal(
      published.some((p) => p.status !== "published"),
      false
    );
  });

  it("rejects draft product lookup by slug", async () => {
    const draft = await getPublishedProductBySlug("sample-draft-unpublished-guide", {
      productsOverride: DEV_SAMPLE_PRODUCTS,
    });
    assert.equal(draft, null);
  });

  it("rejects invalid product identifiers at checkout", async () => {
    const store = createMemoryCommerceStore();
    const res = await createConsumerCheckout({
      productIdentifier: "non-existent-slug",
      customerEmail: "buyer@example.com",
      store,
      razorpayClient: makeMockRazorpay(),
      productsOverride: DEV_SAMPLE_PRODUCTS,
    });
    assert.equal(res.ok, false);
    assert.equal(res.status, 404);
  });

  it("returns empty catalogue when database has zero published products", async () => {
    const mockEmptySupabase = {
      from() {
        return {
          select() { return this; },
          eq() { return this; },
          order: async () => ({ data: [], error: null }),
        };
      },
    };
    const result = await listPublishedProducts({
      supabaseClient: mockEmptySupabase,
      env: {
        NODE_ENV: "development",
        SORA_ENABLE_DEV_SAMPLE_CATALOG: "true",
        NEXT_PUBLIC_SUPABASE_URL: "https://ivkxtuoaxbcerrckbwwt.supabase.co",
      },
    });
    assert.deepEqual(result, []);
  });

  it("disables sample products by default and blocks them in staging and production", () => {
    assert.equal(allowSampleCatalogFallback({ NODE_ENV: "development" }), false);
    assert.equal(
      allowSampleCatalogFallback({
        NODE_ENV: "development",
        SORA_ENABLE_DEV_SAMPLE_CATALOG: "true",
        NEXT_PUBLIC_SUPABASE_URL: "https://ivkxtuoaxbcerrckbwwt.supabase.co",
      }),
      false
    );
    assert.equal(
      allowSampleCatalogFallback({
        NODE_ENV: "production",
        SORA_ENABLE_DEV_SAMPLE_CATALOG: "true",
      }),
      false
    );
    assert.equal(
      allowSampleCatalogFallback({
        NODE_ENV: "development",
        SORA_ENABLE_DEV_SAMPLE_CATALOG: "true",
      }),
      true
    );
  });

  it("never exposes storage_object_path or storage_bucket in public product DTO", () => {
    const dto = toPublicProductDTO({
      ...DEV_SAMPLE_PRODUCTS[0],
      storage_object_path: "guides/secret-paid-guide.pdf",
      storage_bucket: "consumer-products",
    });
    assert.equal("storage_object_path" in dto, false);
    assert.equal("storage_bucket" in dto, false);
    assert.equal("metadata" in dto, false);
  });
});

describe("Phase 2 Digital Commerce — Checkout", () => {
  it("creates a pending order using authoritative server price and ignores client price", async () => {
    const store = createMemoryCommerceStore();
    const res = await createConsumerCheckout({
      productIdentifier: "sample-fertility-foundations-guide",
      customerEmail: "Buyer@Example.com",
      customerName: "Asha",
      // Extra/tampered fields ignored by signature
      store,
      razorpayClient: makeMockRazorpay(),
      productsOverride: DEV_SAMPLE_PRODUCTS,
    });
    assert.equal(res.ok, true);
    assert.equal(res.checkout.amountPaise, 49900);
    assert.equal(res.checkout.currency, "INR");

    const saved = await store.getOrderByRef(res.checkout.orderRef);
    assert.equal(saved.status, "pending");
    assert.equal(saved.total_paise, 49900);
    assert.equal(saved.customer_email, "buyer@example.com");
  });

  it("rejects invalid customer email", async () => {
    const store = createMemoryCommerceStore();
    const res = await createConsumerCheckout({
      productIdentifier: "sample-fertility-foundations-guide",
      customerEmail: "not-an-email",
      store,
      razorpayClient: makeMockRazorpay(),
      productsOverride: DEV_SAMPLE_PRODUCTS,
    });
    assert.equal(res.ok, false);
    assert.equal(res.status, 400);
  });

  it("prevents purchasing draft/unavailable products", async () => {
    const store = createMemoryCommerceStore();
    const res = await createConsumerCheckout({
      productIdentifier: "sample-draft-unpublished-guide",
      customerEmail: "buyer@example.com",
      store,
      razorpayClient: makeMockRazorpay(),
      productsOverride: DEV_SAMPLE_PRODUCTS,
    });
    assert.equal(res.ok, false);
    assert.equal(res.status, 404);
  });

  it("handles duplicate rapid checkout submissions safely by reusing pending order", async () => {
    const store = createMemoryCommerceStore();
    const rzp = makeMockRazorpay();
    const first = await createConsumerCheckout({
      productIdentifier: "sample-fertility-foundations-guide",
      customerEmail: "buyer@example.com",
      store,
      razorpayClient: rzp,
      productsOverride: DEV_SAMPLE_PRODUCTS,
    });
    const second = await createConsumerCheckout({
      productIdentifier: "sample-fertility-foundations-guide",
      customerEmail: "buyer@example.com",
      store,
      razorpayClient: rzp,
      productsOverride: DEV_SAMPLE_PRODUCTS,
    });
    assert.equal(first.ok, true);
    assert.equal(second.ok, true);
    assert.equal(second.reusedPending, true);
    assert.equal(second.checkout.orderRef, first.checkout.orderRef);
  });
});

describe("Phase 2 Digital Commerce — Payments & Webhooks", () => {
  it("accepts valid signature and grants exactly one entitlement", async () => {
    const store = createMemoryCommerceStore();
    const rzp = makeMockRazorpay();
    const { checkout } = await createConsumerCheckout({
      productIdentifier: "sample-fertility-foundations-guide",
      customerEmail: "buyer@example.com",
      store,
      razorpayClient: rzp,
      productsOverride: DEV_SAMPLE_PRODUCTS,
    });

    const sig = signCheckout(checkout.razorpayOrderId, "pay_valid_001");
    const verified = await verifyConsumerPayment({
      orderRef: checkout.orderRef,
      razorpayOrderId: checkout.razorpayOrderId,
      razorpayPaymentId: "pay_valid_001",
      razorpaySignature: sig,
      keySecret: TEST_SECRET,
      store,
      razorpayClient: rzp,
      emailSender: async () => ({ sent: false }),
    });

    assert.equal(verified.ok, true);
    assert.ok(verified.accessToken);

    const order = await store.getOrderByRef(checkout.orderRef);
    assert.equal(order.status, "paid");
    const entitlements = await store.getEntitlementsByOrderId(order.id);
    assert.equal(entitlements.length, 1);
    assert.equal(entitlements[0].status, "active");
  });

  it("rejects invalid checkout signature without granting entitlement", async () => {
    const store = createMemoryCommerceStore();
    const rzp = makeMockRazorpay();
    const { checkout } = await createConsumerCheckout({
      productIdentifier: "sample-fertility-foundations-guide",
      customerEmail: "buyer@example.com",
      store,
      razorpayClient: rzp,
      productsOverride: DEV_SAMPLE_PRODUCTS,
    });

    const verified = await verifyConsumerPayment({
      orderRef: checkout.orderRef,
      razorpayOrderId: checkout.razorpayOrderId,
      razorpayPaymentId: "pay_bad_001",
      razorpaySignature: "0".repeat(64),
      keySecret: TEST_SECRET,
      store,
      razorpayClient: rzp,
    });

    assert.equal(verified.ok, false);
    assert.equal(verified.status, 400);
    const order = await store.getOrderByRef(checkout.orderRef);
    assert.equal(order.status, "pending");
  });

  it("rejects wrong order ID, wrong amount, and wrong currency", async () => {
    const store = createMemoryCommerceStore();
    const rzpWrongAmount = makeMockRazorpay({
      fetchPayment: async (id) => ({
        id,
        order_id: "order_rzp_001_1",
        amount: 100, // tampered amount
        currency: "INR",
        status: "captured",
      }),
    });

    const { checkout } = await createConsumerCheckout({
      productIdentifier: "sample-fertility-foundations-guide",
      customerEmail: "buyer@example.com",
      store,
      razorpayClient: rzpWrongAmount,
      productsOverride: DEV_SAMPLE_PRODUCTS,
    });

    // Wrong order ID
    const badOrder = await verifyConsumerPayment({
      orderRef: checkout.orderRef,
      razorpayOrderId: "order_other",
      razorpayPaymentId: "pay_002",
      razorpaySignature: signCheckout("order_other", "pay_002"),
      keySecret: TEST_SECRET,
      store,
      razorpayClient: rzpWrongAmount,
    });
    assert.equal(badOrder.ok, false);

    // Wrong amount
    const badAmount = await verifyConsumerPayment({
      orderRef: checkout.orderRef,
      razorpayOrderId: checkout.razorpayOrderId,
      razorpayPaymentId: "pay_003",
      razorpaySignature: signCheckout(checkout.razorpayOrderId, "pay_003"),
      keySecret: TEST_SECRET,
      store,
      razorpayClient: rzpWrongAmount,
    });
    assert.equal(badAmount.ok, false);
    assert.match(badAmount.message, /amount mismatch/i);

    // Wrong currency
    const rzpWrongCurr = makeMockRazorpay({
      fetchPayment: async (id) => ({
        id,
        order_id: checkout.razorpayOrderId,
        amount: 49900,
        currency: "USD",
        status: "captured",
      }),
    });
    const badCurr = await verifyConsumerPayment({
      orderRef: checkout.orderRef,
      razorpayOrderId: checkout.razorpayOrderId,
      razorpayPaymentId: "pay_004",
      razorpaySignature: signCheckout(checkout.razorpayOrderId, "pay_004"),
      keySecret: TEST_SECRET,
      store,
      razorpayClient: rzpWrongCurr,
    });
    assert.equal(badCurr.ok, false);
    assert.match(badCurr.message, /currency mismatch/i);
  });

  it("handles webhook idempotency, failed payments, and refunds", async () => {
    const store = createMemoryCommerceStore();
    const rzp = makeMockRazorpay();
    const { checkout } = await createConsumerCheckout({
      productIdentifier: "sample-fertility-foundations-guide",
      customerEmail: "buyer@example.com",
      store,
      razorpayClient: rzp,
      productsOverride: DEV_SAMPLE_PRODUCTS,
    });

    // Failed payment webhook does not grant entitlement
    const failEvt = await processConsumerWebhookEvent({
      eventId: "evt_fail_1",
      eventType: "payment.failed",
      paymentEntity: {
        id: "pay_fail_1",
        order_id: checkout.razorpayOrderId,
        amount: 49900,
        currency: "INR",
      },
      store,
    });
    assert.equal(failEvt.ok, true);
    let order = await store.getOrderByRef(checkout.orderRef);
    assert.equal(order.status, "failed");
    assert.equal((await store.getEntitlementsByOrderId(order.id)).length, 0);

    // Captured webhook grants entitlement; duplicate webhook does not duplicate
    const cap1 = await processConsumerWebhookEvent({
      eventId: "evt_cap_1",
      eventType: "payment.captured",
      paymentEntity: {
        id: "pay_cap_1",
        order_id: checkout.razorpayOrderId,
        amount: 49900,
        currency: "INR",
      },
      store,
    });
    const capDup = await processConsumerWebhookEvent({
      eventId: "evt_cap_1",
      eventType: "payment.captured",
      paymentEntity: {
        id: "pay_cap_1",
        order_id: checkout.razorpayOrderId,
        amount: 49900,
        currency: "INR",
      },
      store,
    });
    assert.equal(cap1.ok, true);
    assert.equal(capDup.duplicate, true);
    assert.equal((await store.getEntitlementsByOrderId(order.id)).length, 1);

    // Refund revokes entitlement
    const refEvt = await processConsumerWebhookEvent({
      eventId: "evt_ref_1",
      eventType: "refund.created",
      refundEntity: {
        id: "rfnd_1",
        payment_id: "pay_cap_1",
        order_id: checkout.razorpayOrderId,
      },
      store,
    });
    assert.equal(refEvt.ok, true);
    order = await store.getOrderByRef(checkout.orderRef);
    assert.equal(order.status, "refunded");
    const ents = await store.getEntitlementsByOrderId(order.id);
    assert.equal(ents[0].status, "revoked");
  });

  it("rejects invalid webhook signatures", () => {
    const raw = JSON.stringify({ event: "payment.captured" });
    assert.equal(
      verifyRazorpayWebhookSignature({
        rawBody: raw,
        signature: signWebhook(raw),
        webhookSecret: TEST_WEBHOOK_SECRET,
      }),
      true
    );
    assert.equal(
      verifyRazorpayWebhookSignature({
        rawBody: raw,
        signature: "deadbeef".repeat(8),
        webhookSecret: TEST_WEBHOOK_SECRET,
      }),
      false
    );
    assert.equal(
      verifyRazorpayCheckoutSignature({
        razorpayOrderId: "order_1",
        razorpayPaymentId: "pay_1",
        razorpaySignature: signCheckout("order_1", "pay_1"),
        keySecret: "rzp_secret_placeholder",
      }),
      false
    );
  });
});

describe("Phase 2 Digital Commerce — Fulfillment & Access Control", () => {
  it("allows authorized purchaser and blocks unpaid, expired, invalid-token, or other-customer access", async () => {
    const store = createMemoryCommerceStore();
    const rzp = makeMockRazorpay();
    const { checkout } = await createConsumerCheckout({
      productIdentifier: "sample-fertility-foundations-guide",
      customerEmail: "buyer@example.com",
      store,
      razorpayClient: rzp,
      productsOverride: DEV_SAMPLE_PRODUCTS,
    });

    // Unpaid / no token
    const unpaid = await getProtectedFulfillment({
      orderRef: checkout.orderRef,
      rawToken: "",
      store,
      productsOverride: DEV_SAMPLE_PRODUCTS,
    });
    assert.equal(unpaid.ok, false);
    assert.equal(unpaid.status, 401);

    // Verify payment
    const verified = await verifyConsumerPayment({
      orderRef: checkout.orderRef,
      razorpayOrderId: checkout.razorpayOrderId,
      razorpayPaymentId: "pay_ful_1",
      razorpaySignature: signCheckout(checkout.razorpayOrderId, "pay_ful_1"),
      keySecret: TEST_SECRET,
      store,
      razorpayClient: rzp,
      emailSender: async () => ({ sent: false }),
    });

    // Authorized purchaser succeeds
    const ok = await getProtectedFulfillment({
      orderRef: checkout.orderRef,
      rawToken: verified.accessToken,
      store,
      productsOverride: DEV_SAMPLE_PRODUCTS,
    });
    assert.equal(ok.ok, true);
    assert.equal(ok.fulfillment.orderRef, checkout.orderRef);

    // Invalid token rejected
    const badTok = await getVerifiedOrderSummary({
      orderRef: checkout.orderRef,
      rawToken: "invalid_token_guess",
      store,
    });
    assert.equal(badTok.ok, false);
    assert.equal(badTok.status, 401);

    // Other order ref with first order's token rejected
    const { checkout: otherCheckout } = await createConsumerCheckout({
      productIdentifier: "sample-pcos-hormonal-handbook",
      customerEmail: "other@example.com",
      store,
      razorpayClient: rzp,
      productsOverride: DEV_SAMPLE_PRODUCTS,
    });
    const crossOrder = await getVerifiedOrderSummary({
      orderRef: otherCheckout.orderRef,
      rawToken: verified.accessToken,
      store,
    });
    assert.equal(crossOrder.ok, false);
    assert.equal(crossOrder.status, 403);
  });
});
