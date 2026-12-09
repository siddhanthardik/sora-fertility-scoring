import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createMemoryCommerceStore } from "../src/lib/commerce/store.js";
import {
  createConsumerCheckout,
  processConsumerWebhookEvent,
  verifyConsumerPayment,
} from "../src/lib/commerce/service.js";

const ROOT = process.cwd();
const readFile = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

test("Phase 14 — Authenticated checkout links userId to order and entitlement, and prevents duplicate pending orders", async () => {
  const store = createMemoryCommerceStore();
  const product = {
    id: "prod-14",
    slug: "fertility-awareness-101",
    title: "Fertility Awareness 101",
    status: "published",
    currency: "INR",
    price_paise: 49900,
  };

  let rzpOrderCounter = 0;
  const mockRzp = {
    orders: {
      async create(opts) {
        rzpOrderCounter += 1;
        return { id: `order_test_${rzpOrderCounter}`, ...opts };
      },
    },
    payments: {
      async fetch(id) {
        return {
          id,
          order_id: "order_test_1",
          amount: 49900,
          currency: "INR",
          status: "captured",
        };
      },
    },
  };

  const c1 = await createConsumerCheckout({
    productIdentifier: product.slug,
    customerEmail: "consumer@example.com",
    customerName: "Asha",
    userId: "user-uuid-123",
    store,
    razorpayClient: mockRzp,
    productsOverride: [product],
  });
  assert.equal(c1.ok, true);
  assert.equal(c1.reusedPending, false);

  // Rapid retry reuses the same pending order
  const c2 = await createConsumerCheckout({
    productIdentifier: product.slug,
    customerEmail: "consumer@example.com",
    userId: "user-uuid-123",
    store,
    razorpayClient: mockRzp,
    productsOverride: [product],
  });
  assert.equal(c2.ok, true);
  assert.equal(c2.reusedPending, true);
  assert.equal(c2.checkout.orderRef, c1.checkout.orderRef);
  assert.equal(rzpOrderCounter, 1);

  const order = await store.getOrderByRef(c1.checkout.orderRef);
  assert.equal(order.user_id, "user-uuid-123");

  const sig = crypto
    .createHmac("sha256", "test_secret_14")
    .update(`${c1.checkout.razorpayOrderId}|pay_test_14`)
    .digest("hex");

  const verified = await verifyConsumerPayment({
    orderRef: c1.checkout.orderRef,
    razorpayOrderId: c1.checkout.razorpayOrderId,
    razorpayPaymentId: "pay_test_14",
    razorpaySignature: sig,
    keySecret: "test_secret_14",
    store,
    razorpayClient: mockRzp,
    emailSender: async () => {},
  });
  assert.equal(verified.ok, true);

  const ents = await store.getEntitlementsByOrderId(order.id);
  assert.equal(ents.length, 1);
  assert.equal(ents[0].user_id, "user-uuid-123");
  assert.equal(ents[0].status, "active");
});

test("Phase 14 — Failed payment and duplicate webhooks never grant or duplicate entitlements", async () => {
  const store = createMemoryCommerceStore();
  const { order } = await store.createPendingOrder({
    order: {
      order_ref: "SORA-20261207-FAIL1",
      user_id: "user-fail-1",
      customer_email: "fail@example.com",
      status: "pending",
      currency: "INR",
      subtotal_paise: 49900,
      total_paise: 49900,
      provider: "razorpay",
      razorpay_order_id: "order_fail_1",
    },
    item: {
      product_id: "prod-14",
      product_slug: "fertility-awareness-101",
      product_title: "Fertility Awareness 101",
      unit_price_paise: 49900,
      quantity: 1,
      currency: "INR",
    },
  });

  const failEvt = await processConsumerWebhookEvent({
    eventId: "evt_fail_1",
    eventType: "payment.failed",
    paymentEntity: { id: "pay_fail_1", order_id: "order_fail_1", amount: 49900, currency: "INR" },
    store,
  });
  assert.equal(failEvt.ok, true);

  const updatedOrder = await store.getOrderByRef(order.order_ref);
  assert.equal(updatedOrder.status, "failed");
  assert.equal((await store.getEntitlementsByOrderId(order.id)).length, 0);

  // Duplicate failed webhook is ignored cleanly
  const dupFailEvt = await processConsumerWebhookEvent({
    eventId: "evt_fail_1",
    eventType: "payment.failed",
    paymentEntity: { id: "pay_fail_1", order_id: "order_fail_1" },
    store,
  });
  assert.equal(dupFailEvt.duplicate, true);
});

test("Phase 14 — Storefront, checkout, order recovery, and My Library enforce UX and isolation contracts", () => {
  const productsClient = readFile("src/app/products/ClientProducts.js");
  assert.match(productsClient, /Search digital guides/i);
  assert.match(productsClient, /price_asc/);

  const detailPage = readFile("src/app/products/[slug]/page.js");
  assert.match(detailPage, /ProductCoverImage/);
  assert.match(detailPage, /ProductDescriptionMarkdown/);
  assert.match(detailPage, /ProductFaqAccordion/);
  assert.match(detailPage, /Inside the Handbook/);
  assert.match(detailPage, /My Library/);
  assert.doesNotMatch(detailPage, /Instant signed download \+ lifetime access in My Library/i);
  assert.doesNotMatch(detailPage, /Save \{discountPct\}%/);
  assert.ok(
    detailPage.indexOf("<ProductPurchaseActions") <
      detailPage.indexOf("<ProductDescriptionMarkdown"),
    "Buy Now / Add to Cart must appear immediately below price, before description"
  );

  const faqAccordion = readFile("src/app/products/[slug]/ProductFaqAccordion.js");
  assert.match(faqAccordion, /Frequently Asked Questions/);
  assert.match(faqAccordion, /aria-expanded/);

  const markdownRenderer = readFile("src/app/products/[slug]/ProductDescriptionMarkdown.js");
  assert.match(markdownRenderer, /react-markdown/);
  assert.match(markdownRenderer, /remark-gfm/);
  assert.match(markdownRenderer, /safeUrlTransform/);

  const nextConfig = readFile("next.config.mjs");
  assert.match(nextConfig, /remotePatterns/);
  assert.match(nextConfig, /\*\.supabase\.co/);
  assert.match(nextConfig, /\/storage\/v1\/object\/public\/\*\*/);

  const failedPage = readFile("src/app/order/failed/page.js");
  assert.match(failedPage, /Try Checkout Again/);
  assert.match(failedPage, /verification_failed/);

  const libraryApi = readFile("src/app/api/my-journey/library/route.js");
  assert.match(libraryApi, /ordersByUser/);
  assert.match(libraryApi, /orders:\s*orderHistory/);

  const downloadApi = readFile("src/app/api/my-journey/library/[entitlementId]/download/route.js");
  assert.match(downloadApi, /ownsById/);
  assert.match(downloadApi, /order\.status !== "paid"/);
  assert.match(downloadApi, /createSignedUrl/);
});
