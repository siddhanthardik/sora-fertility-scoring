import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { toPublicProductDTO } from "../src/lib/commerce/catalog.js";
import {
  computeCartTotals,
  normalizeCartItem,
  reconcileCartItemsWithCatalog,
  resolveUnitPricePaise,
} from "../src/lib/commerce/cart.js";
import { createMemoryCommerceStore } from "../src/lib/commerce/store.js";
import {
  createConsumerCheckout,
  getProtectedFulfillment,
  processConsumerWebhookEvent,
  verifyConsumerPayment,
} from "../src/lib/commerce/service.js";
import { formatPriceMinorUnits } from "../src/lib/commerce/format.js";
import {
  CHECKOUT_STATES,
  cleanupRazorpayOverlays,
  isCheckoutBusy,
  isRazorpayModalOrigin,
} from "../src/lib/commerce/checkout-state.js";

const HANDBOOK_DB_ROW = {
  id: "11111111-1111-4111-8111-111111111299",
  slug: "practical-pcos-reversal-handbook",
  title: "Practical PCOS Reversal Handbook",
  short_description: "Evidence-aligned PCOS lifestyle handbook.",
  description: "Full handbook description.",
  category: "Fertility Education",
  product_type: "digital_guide",
  price_paise: 29900,
  currency: "INR",
  status: "published",
  cover_image_url: "https://example.supabase.co/storage/v1/object/public/blog_images/pcos.png",
  storage_bucket: "consumer-products",
  storage_object_path: "products/11111111-1111-4111-8111-111111111299/handbook.pdf",
  metadata: {
    subtitle: "India Edition",
    compare_at_paise: 99900,
    is_available: true,
  },
};

test("Cart — toPublicProductDTO & normalizeCartItem preserve ₹299 selling price (29900 paise), never compare-at or ₹0", () => {
  const dto = toPublicProductDTO(HANDBOOK_DB_ROW);
  assert.equal(dto.price_paise, 29900);
  assert.equal(dto.priceAmount, 29900);
  assert.equal(dto.compare_at_paise, 99900);
  assert.equal(dto.compareAtAmount, 99900);
  assert.equal("storage_object_path" in dto, false);

  const cartItem = normalizeCartItem(dto);
  assert.equal(cartItem.slug, "practical-pcos-reversal-handbook");
  assert.equal(cartItem.quantity, 1);
  assert.equal(cartItem.priceAmount, 29900);
  assert.equal(resolveUnitPricePaise(cartItem), 29900);
  assert.equal(formatPriceMinorUnits(cartItem.priceAmount, cartItem.currency), "₹299");

  const totals = computeCartTotals([cartItem]);
  assert.equal(totals.count, 1);
  assert.equal(totals.subtotalMinor, 29900);
  assert.equal(totals.hasInvalidPrice, false);
});

test("Cart — missing price never defaults silently to 0, and catalog reconciliation heals stale ₹0 items", () => {
  const broken = normalizeCartItem({ slug: "practical-pcos-reversal-handbook", title: "Handbook" });
  assert.equal(broken.priceAmount, null);
  const brokenTotals = computeCartTotals([broken]);
  assert.equal(brokenTotals.hasInvalidPrice, true);

  const catalog = [toPublicProductDTO(HANDBOOK_DB_ROW)];
  const { items, unavailableItems, changed } = reconcileCartItemsWithCatalog(
    [
      { slug: "practical-pcos-reversal-handbook", title: "Handbook", priceAmount: 0 },
      { slug: "unpublished-old-guide", title: "Old Guide", priceAmount: 49900 },
    ],
    catalog
  );

  assert.equal(changed, true);
  assert.equal(items.length, 1);
  assert.equal(items[0].priceAmount, 29900);
  assert.equal(unavailableItems.length, 1);
  assert.equal(unavailableItems[0].slug, "unpublished-old-guide");
});

test("Checkout & Razorpay — Buy Now, Cart checkout, server-side 29900 paise, stale-price protection, timeout (504), and gateway failure (503)", async () => {
  const store = createMemoryCommerceStore();
  let capturedRzpAmount = null;
  const mockRzp = {
    orders: {
      async create(opts) {
        capturedRzpAmount = opts.amount;
        return { id: "order_rzp_299", ...opts };
      },
    },
  };

  // Buy Now single product
  const buyNow = await createConsumerCheckout({
    productIdentifier: "practical-pcos-reversal-handbook",
    customerEmail: "buyer@example.com",
    customerName: "Ananya",
    store,
    razorpayClient: mockRzp,
    productsOverride: [HANDBOOK_DB_ROW],
  });
  assert.equal(buyNow.ok, true);
  assert.equal(capturedRzpAmount, 29900);
  assert.equal(buyNow.checkout.amountPaise, 29900);
  assert.equal(buyNow.checkout.currency, "INR");

  // Duplicate submission reuses pending order safely
  const duplicate = await createConsumerCheckout({
    productIdentifiers: ["practical-pcos-reversal-handbook"],
    customerEmail: "buyer@example.com",
    store,
    razorpayClient: mockRzp,
    productsOverride: [HANDBOOK_DB_ROW],
  });
  assert.equal(duplicate.ok, true);
  assert.equal(duplicate.reusedPending, true);
  assert.equal(duplicate.checkout.razorpayOrderId, "order_rzp_299");

  // Unpublished / missing-price products rejected
  const draftRes = await createConsumerCheckout({
    productIdentifier: "practical-pcos-reversal-handbook",
    customerEmail: "buyer@example.com",
    store,
    razorpayClient: mockRzp,
    productsOverride: [{ ...HANDBOOK_DB_ROW, status: "draft" }],
  });
  assert.equal(draftRes.ok, false);
  assert.equal(draftRes.status, 404);

  const zeroPriceRes = await createConsumerCheckout({
    productIdentifier: "practical-pcos-reversal-handbook",
    customerEmail: "buyer@example.com",
    store,
    razorpayClient: mockRzp,
    productsOverride: [{ ...HANDBOOK_DB_ROW, price_paise: 0 }],
  });
  assert.equal(zeroPriceRes.ok, false);
  assert.equal(zeroPriceRes.status, 400);

  // Razorpay API timeout -> 504 RAZORPAY_TIMEOUT
  const slowRzp = {
    orders: {
      create() {
        return new Promise(() => {}); // hangs forever
      },
    },
  };
  const timeoutRes = await createConsumerCheckout({
    productIdentifier: "practical-pcos-reversal-handbook",
    customerEmail: "timeout@example.com",
    store,
    razorpayClient: slowRzp,
    productsOverride: [HANDBOOK_DB_ROW],
    razorpayTimeoutMs: 40,
  });
  assert.equal(timeoutRes.ok, false);
  assert.equal(timeoutRes.status, 504);
  assert.equal(timeoutRes.code, "RAZORPAY_TIMEOUT");

  // Razorpay network failure -> 503 RAZORPAY_UNAVAILABLE
  const failingRzp = {
    orders: {
      async create() {
        throw new Error("ECONNREFUSED");
      },
    },
  };
  const failRes = await createConsumerCheckout({
    productIdentifier: "practical-pcos-reversal-handbook",
    customerEmail: "fail@example.com",
    store,
    razorpayClient: failingRzp,
    productsOverride: [HANDBOOK_DB_ROW],
  });
  assert.equal(failRes.ok, false);
  assert.equal(failRes.status, 503);
  assert.equal(failRes.code, "RAZORPAY_UNAVAILABLE");
});

test("Razorpay Verification & Digital Delivery — grants handbook access only on verified ₹299 payment and blocks unauthorized downloads", async () => {
  const store = createMemoryCommerceStore();
  const secret = "rzp_test_secret_123";
  const mockRzp = {
    orders: {
      async create(opts) {
        return { id: "order_rzp_handbook_1", ...opts };
      },
    },
    payments: {
      async fetch(paymentId) {
        if (paymentId === "pay_wrong_amt") {
          return { id: paymentId, order_id: "order_rzp_handbook_1", amount: 100, currency: "INR", status: "captured" };
        }
        return { id: paymentId, order_id: "order_rzp_handbook_1", amount: 29900, currency: "INR", status: "captured" };
      },
    },
  };

  const checkout = await createConsumerCheckout({
    productIdentifier: "practical-pcos-reversal-handbook",
    customerEmail: "member@example.com",
    userId: "user-123",
    store,
    razorpayClient: mockRzp,
    productsOverride: [HANDBOOK_DB_ROW],
  });
  assert.equal(checkout.ok, true);

  // Invalid signature rejected
  const badSig = await verifyConsumerPayment({
    orderRef: checkout.checkout.orderRef,
    razorpayOrderId: "order_rzp_handbook_1",
    razorpayPaymentId: "pay_ok_1",
    razorpaySignature: "invalid_sig",
    keySecret: secret,
    store,
    razorpayClient: mockRzp,
    emailSender: async () => {},
  });
  assert.equal(badSig.ok, false);
  assert.equal(badSig.status, 400);

  // Wrong amount rejected
  const wrongAmtSig = crypto
    .createHmac("sha256", secret)
    .update("order_rzp_handbook_1|pay_wrong_amt")
    .digest("hex");
  const wrongAmt = await verifyConsumerPayment({
    orderRef: checkout.checkout.orderRef,
    razorpayOrderId: "order_rzp_handbook_1",
    razorpayPaymentId: "pay_wrong_amt",
    razorpaySignature: wrongAmtSig,
    keySecret: secret,
    store,
    razorpayClient: mockRzp,
    emailSender: async () => {},
  });
  assert.equal(wrongAmt.ok, false);
  assert.equal(wrongAmt.status, 400);

  // Valid signature + captured 29900 paise grants entitlement
  const validSig = crypto
    .createHmac("sha256", secret)
    .update("order_rzp_handbook_1|pay_ok_1")
    .digest("hex");
  const verified = await verifyConsumerPayment({
    orderRef: checkout.checkout.orderRef,
    razorpayOrderId: "order_rzp_handbook_1",
    razorpayPaymentId: "pay_ok_1",
    razorpaySignature: validSig,
    keySecret: secret,
    store,
    razorpayClient: mockRzp,
    emailSender: async () => {},
  });
  assert.equal(verified.ok, true);

  // Authorized buyer can fulfill private PDF path
  const fulfilled = await getProtectedFulfillment({
    orderRef: checkout.checkout.orderRef,
    rawToken: verified.accessToken,
    store,
    productsOverride: [HANDBOOK_DB_ROW],
  });
  assert.equal(fulfilled.ok, true);
  assert.equal(
    fulfilled.fulfillment.storageObjectPath,
    "products/11111111-1111-4111-8111-111111111299/handbook.pdf"
  );

  // Unauthorized caller with wrong token blocked (401)
  const unauth = await getProtectedFulfillment({
    orderRef: checkout.checkout.orderRef,
    rawToken: "wrong-token",
    store,
    productsOverride: [HANDBOOK_DB_ROW],
  });
  assert.equal(unauth.ok, false);
  assert.equal(unauth.status, 401);

  // Duplicate webhook is idempotent
  const wh1 = await processConsumerWebhookEvent({
    eventId: "evt_handbook_1",
    eventType: "payment.captured",
    paymentEntity: { id: "pay_ok_1", order_id: "order_rzp_handbook_1", amount: 29900, currency: "INR" },
    store,
  });
  const wh2 = await processConsumerWebhookEvent({
    eventId: "evt_handbook_1",
    eventType: "payment.captured",
    paymentEntity: { id: "pay_ok_1", order_id: "order_rzp_handbook_1", amount: 29900, currency: "INR" },
    store,
  });
  assert.equal(wh1.ok, true);
  assert.equal(wh2.duplicate, true);

  // Verification timeout returns 504 RAZORPAY_TIMEOUT and does NOT grant entitlement
  const store2 = createMemoryCommerceStore();
  const slowFetchRzp = {
    orders: {
      async create(opts) {
        return { id: "order_rzp_slow_verify", ...opts };
      },
    },
    payments: {
      fetch() {
        return new Promise(() => {});
      },
    },
  };
  const co2 = await createConsumerCheckout({
    productIdentifier: "practical-pcos-reversal-handbook",
    customerEmail: "slowverify@example.com",
    store: store2,
    razorpayClient: slowFetchRzp,
    productsOverride: [HANDBOOK_DB_ROW],
  });
  const slowSig = crypto
    .createHmac("sha256", secret)
    .update("order_rzp_slow_verify|pay_slow_1")
    .digest("hex");
  const verTimeout = await verifyConsumerPayment({
    orderRef: co2.checkout.orderRef,
    razorpayOrderId: "order_rzp_slow_verify",
    razorpayPaymentId: "pay_slow_1",
    razorpaySignature: slowSig,
    keySecret: secret,
    store: store2,
    razorpayClient: slowFetchRzp,
    emailSender: async () => {},
    razorpayTimeoutMs: 40,
  });
  assert.equal(verTimeout.ok, false);
  assert.equal(verTimeout.status, 504);
  assert.equal(verTimeout.code, "RAZORPAY_TIMEOUT");
  const ord2 = await store2.getOrderByRef(co2.checkout.orderRef);
  assert.equal((await store2.getEntitlementsByOrderId(ord2.id)).length, 0);
});

test("ClientCheckout & Diagnostics — 8-state machine, postMessage monitor (never iframe.load), overlay cleanup, and visible fallback", () => {
  assert.deepEqual(Object.values(CHECKOUT_STATES), [
    "idle",
    "preparing",
    "opening",
    "payment_pending",
    "verifying",
    "success",
    "failed",
    "cancelled",
  ]);

  // Busy guard prevents duplicate submissions while allowing retry after cancel/failure
  assert.equal(isCheckoutBusy(CHECKOUT_STATES.PREPARING), true);
  assert.equal(isCheckoutBusy(CHECKOUT_STATES.OPENING), true);
  assert.equal(isCheckoutBusy(CHECKOUT_STATES.PAYMENT_PENDING), true);
  assert.equal(isCheckoutBusy(CHECKOUT_STATES.VERIFYING), true);
  assert.equal(isCheckoutBusy(CHECKOUT_STATES.IDLE), false);
  assert.equal(isCheckoutBusy(CHECKOUT_STATES.FAILED), false);
  assert.equal(isCheckoutBusy(CHECKOUT_STATES.CANCELLED), false);

  // Origin verifier accepts only Razorpay checkout/API origins
  assert.equal(isRazorpayModalOrigin("https://api.razorpay.com"), true);
  assert.equal(isRazorpayModalOrigin("https://checkout.razorpay.com"), true);
  assert.equal(isRazorpayModalOrigin("about:blank"), false);
  assert.equal(isRazorpayModalOrigin("https://evil.example.com"), false);
  assert.equal(isRazorpayModalOrigin(""), false);

  // Overlay cleanup hides stuck Razorpay containers WITHOUT detaching Razorpay's singleton DOM nodes
  // (detaching .razorpay-container makes iframe.contentWindow null and triggers Razorpay's
  // "This browser is not supported" alert on rzp.open()).
  let closeCalled = 0;
  let removedNodes = 0;
  const containerA = {
    style: { display: "block" },
    remove() {
      removedNodes += 1;
    },
  };
  const containerB = {
    style: { display: "none" },
    remove() {
      removedNodes += 1;
    },
  };
  const fakeDoc = {
    body: { style: { overflow: "hidden" } },
    documentElement: { style: { overflow: "hidden" } },
    querySelectorAll(sel) {
      if (sel === ".razorpay-container") return [containerA, containerB];
      return [];
    },
  };
  const count = cleanupRazorpayOverlays({
    rzpInstance: {
      close() {
        closeCalled += 1;
      },
    },
    doc: fakeDoc,
  });
  assert.equal(closeCalled, 1);
  assert.equal(count, 1);
  assert.equal(containerA.style.display, "none");
  assert.equal(containerB.style.display, "none");
  assert.equal(removedNodes, 0, "Must never call .remove() on Razorpay singleton container/iframe");
  assert.equal(fakeDoc.body.style.overflow, "");
  assert.equal(fakeDoc.documentElement.style.overflow, "");

  const checkoutSrc = fs.readFileSync(
    path.join(process.cwd(), "src/app/checkout/ClientCheckout.js"),
    "utf8"
  );
  assert.match(checkoutSrc, /Preparing secure payment\.\.\./);
  assert.match(checkoutSrc, /ensureRazorpayScriptLoaded/);
  assert.match(checkoutSrc, /cleanupRazorpayOverlays/);
  assert.match(checkoutSrc, /isRazorpayModalOrigin/);
  assert.match(checkoutSrc, /addEventListener\("message"/);
  assert.doesNotMatch(
    checkoutSrc,
    /frame\.addEventListener\("load"/,
    "Must never clear modal watchdog on iframe.load (fires on about:blank & network error pages)"
  );
  assert.match(checkoutSrc, /Secure payment is temporarily unavailable/);
  assert.match(checkoutSrc, /Your order details are safe\. Please try again\./);
  assert.match(checkoutSrc, /Retry Secure Payment/);
  assert.match(checkoutSrc, /Return to Cart/);
  assert.match(checkoutSrc, /sessionStorage/);

  const serviceSrc = fs.readFileSync(
    path.join(process.cwd(), "src/lib/commerce/service.js"),
    "utf8"
  );
  assert.match(serviceSrc, /\[SORA Checkout\]/);
  assert.match(serviceSrc, /razorpay_order_create_start/);
  assert.match(serviceSrc, /razorpay_order_timeout/);
  assert.match(serviceSrc, /payment_verified_and_entitled/);
  assert.doesNotMatch(serviceSrc, /logCheckoutEvent\([^)]*keySecret/i);

  // No duplicate Razorpay SDK script initialization: in-flight <Script> must be reused unless marked failed
  assert.match(checkoutSrc, /let razorpayScriptPromise = null;/);
  assert.match(checkoutSrc, /if \(existing && existing\.dataset\.rzpFailed !== "1"\)/);
  assert.match(checkoutSrc, /targetScript\.addEventListener\("load", onLoad\)/);

  // Singleton iframe remains attached (isConnected & contentWindow non-null) before and after rzp.open() + cleanup
  const singletonIframe = {
    isConnected: true,
    contentWindow: { postMessage() {} },
  };
  const singletonContainer = {
    style: { display: "none" },
    isConnected: true,
    contains(el) {
      return el === singletonIframe;
    },
    remove() {
      singletonContainer.isConnected = false;
      singletonIframe.isConnected = false;
      singletonIframe.contentWindow = null;
    },
  };
  const rzpLifecycleDoc = {
    body: { style: { overflow: "" } },
    documentElement: { style: { overflow: "" } },
    querySelectorAll(sel) {
      return sel === ".razorpay-container" ? [singletonContainer] : [];
    },
  };
  // Simulate pre-open cleanup, rzp.open() showing container, timeout cleanup, and retry rzp.open()
  cleanupRazorpayOverlays({ rzpInstance: null, doc: rzpLifecycleDoc });
  assert.equal(singletonIframe.isConnected, true);
  assert.notEqual(singletonIframe.contentWindow, null);
  singletonContainer.style.display = "block";
  cleanupRazorpayOverlays({ rzpInstance: { close() {} }, doc: rzpLifecycleDoc });
  assert.equal(singletonContainer.style.display, "none");
  assert.equal(singletonIframe.isConnected, true);
  assert.notEqual(singletonIframe.contentWindow, null);
});
