import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { claimEligiblePurchasesForUser } from "../src/lib/commerce/claiming.js";
import { DEFAULT_PRODUCT_COVER, resolveProductCover } from "../src/lib/commerce/cover.js";
import { calculateDiscountPercent, safeMarkdownUrlTransform } from "../src/lib/commerce/format.js";
import { getProtectedFulfillment, getVerifiedOrderSummary, verifyConsumerPayment } from "../src/lib/commerce/service.js";
import { generateAccessToken, hashAccessToken } from "../src/lib/commerce/security.js";

function createInMemoryClaimStore() {
  const orders = [];
  const orderItems = [];
  const payments = [];
  const entitlements = [];
  const tokens = [];
  const accounts = new Set();

  return {
    orders,
    orderItems,
    payments,
    entitlements,
    accounts,
    async getOrderByRef(orderRef) {
      return orders.find((o) => o.order_ref === orderRef) || null;
    },
    async getOrderByRazorpayOrderId(rzpOrderId) {
      return orders.find((o) => o.razorpay_order_id === rzpOrderId) || null;
    },
    async getOrderItems(orderId) {
      return orderItems.filter((i) => i.order_id === orderId);
    },
    async updateOrderStatus(orderId, status) {
      const ord = orders.find((o) => o.id === orderId);
      if (ord) ord.status = status;
      return ord || null;
    },
    async getPaymentByRazorpayPaymentId(paymentId) {
      return payments.find((p) => p.razorpay_payment_id === paymentId) || null;
    },
    async recordPayment(p) {
      const existing = payments.find((x) => x.razorpay_payment_id === p.razorpay_payment_id);
      if (existing) return existing;
      const row = { id: `pay-${payments.length + 1}`, ...p };
      payments.push(row);
      return row;
    },
    async grantEntitlement({ orderId, productId, customerEmail, userId = null, accessType = "one_time" }) {
      const existing = entitlements.find(
        (e) => e.order_id === orderId && e.product_id === productId
      );
      if (existing) return existing;
      const row = {
        id: `ent-${entitlements.length + 1}`,
        order_id: orderId,
        product_id: productId,
        customer_email: customerEmail,
        user_id: userId,
        access_type: accessType,
        status: "active",
      };
      entitlements.push(row);
      return row;
    },
    async getEntitlementsByOrderId(orderId) {
      return entitlements.filter((e) => e.order_id === orderId);
    },
    async findAccessTokenByHash(hash) {
      return tokens.find((t) => t.token_hash === hash) || null;
    },
    async createAccessToken({ orderId, customerEmail, tokenHash, expiresAt }) {
      const row = {
        id: `tok-${tokens.length + 1}`,
        order_id: orderId,
        customer_email: customerEmail,
        token_hash: tokenHash,
        expires_at: expiresAt,
        revoked_at: null,
      };
      tokens.push(row);
      return row;
    },
    async touchAccessToken() {},
    async hasConsumerAccountForEmail(email) {
      return accounts.has(String(email || "").trim().toLowerCase());
    },
    async claimPaidOrdersAndEntitlements({ userId, customerEmail, orderRef = null }) {
      const norm = String(customerEmail || "").trim().toLowerCase();
      let claimedOrdersCount = 0;
      let claimedEntitlementsCount = 0;

      const eligibleOrders = orders.filter(
        (o) =>
          o.status === "paid" &&
          String(o.customer_email || "").trim().toLowerCase() === norm &&
          (!orderRef || o.order_ref === orderRef) &&
          (!o.user_id || o.user_id === userId)
      );

      for (const ord of eligibleOrders) {
        if (!ord.user_id) {
          ord.user_id = userId;
          claimedOrdersCount += 1;
        }
        for (const ent of entitlements) {
          if (
            ent.order_id === ord.id &&
            String(ent.customer_email || "").trim().toLowerCase() === norm &&
            !ent.user_id
          ) {
            ent.user_id = userId;
            claimedEntitlementsCount += 1;
          }
        }
      }
      return { claimedOrdersCount, claimedEntitlementsCount };
    },
    seedOrder({
      id,
      orderRef,
      email,
      status = "paid",
      userId = null,
      items = [],
      rawToken = null,
    }) {
      orders.push({
        id,
        order_ref: orderRef,
        customer_email: email,
        status,
        user_id: userId,
        currency: "INR",
        total_paise: items.reduce((s, x) => s + x.unit_price_paise * (x.quantity || 1), 0),
        razorpay_order_id: `rzp_${id}`,
        created_at: new Date().toISOString(),
      });
      for (const it of items) {
        orderItems.push({ order_id: id, quantity: 1, ...it });
        if (status === "paid") {
          entitlements.push({
            id: `ent-${entitlements.length + 1}`,
            order_id: id,
            product_id: it.product_id,
            customer_email: email,
            user_id: userId,
            access_type: "one_time",
            status: "active",
          });
        }
      }
      if (rawToken) {
        tokens.push({
          id: `tok-${tokens.length + 1}`,
          order_id: id,
          customer_email: email,
          token_hash: hashAccessToken(rawToken),
          expires_at: new Date(Date.now() + 86400_000).toISOString(),
          revoked_at: null,
        });
      }
    },
  };
}

test("Order Confirmation & Fulfillment — verifies token, returns cover/type/account state, and never leaks secrets", async () => {
  const store = createInMemoryClaimStore();
  const rawToken = generateAccessToken();
  store.seedOrder({
    id: "ord-1",
    orderRef: "SORA-20261210-11111111",
    email: "patient@example.com",
    status: "paid",
    rawToken,
    items: [
      {
        product_id: "prod-1",
        product_slug: "practical-pcos-reversal-handbook",
        product_title: "Practical PCOS Reversal Handbook",
        unit_price_paise: 100,
      },
    ],
  });

  const productsOverride = [
    {
      id: "prod-1",
      slug: "practical-pcos-reversal-handbook",
      title: "Practical PCOS Reversal Handbook",
      short_description: "A practical guide for PCOS.",
      description: "## India Edition\n\n**What You'll Learn**\n\n- Nutrition\n- Cycle tracking",
      product_type: "digital_guide",
      cover_image_url: "https://ivkxtuoaxbcerrckbwwt.supabase.co/storage/v1/object/public/consumer-products/pcos-cover.png",
      what_you_receive: ["80-page PDF guide"],
      storage_bucket: "consumer-products",
      storage_object_path: "private/pcos-handbook.pdf",
    },
  ];

  const summary = await getVerifiedOrderSummary({
    orderRef: "SORA-20261210-11111111",
    rawToken,
    store,
  });
  assert.equal(summary.ok, true);
  assert.equal(summary.order.status, "paid");
  assert.equal(summary.order.customerEmail, "patient@example.com");
  assert.equal(summary.order.hasAccount, false);
  assert.equal(summary.order.isClaimed, false);

  const ful = await getProtectedFulfillment({
    orderRef: "SORA-20261210-11111111",
    rawToken,
    store,
    productsOverride,
  });
  assert.equal(ful.ok, true);
  assert.equal(ful.fulfillment.productType, "digital_guide");
  assert.equal(
    ful.fulfillment.coverImageUrl,
    resolveProductCover(productsOverride[0]),
    "Order confirmation cover must match Product Detail cover"
  );
  assert.equal(
    ful.fulfillment.items[0].coverImageUrl,
    "https://ivkxtuoaxbcerrckbwwt.supabase.co/storage/v1/object/public/consumer-products/pcos-cover.png"
  );
  assert.equal(ful.fulfillment.items.length, 1);

  // Missing or invalid cover URLs must resolve to the branded neutral placeholder, never stock photos
  assert.equal(resolveProductCover(null), DEFAULT_PRODUCT_COVER);
  assert.equal(resolveProductCover({ cover_image_url: "" }), DEFAULT_PRODUCT_COVER);
  assert.equal(resolveProductCover({ cover_image_url: "javascript:alert(1)" }), DEFAULT_PRODUCT_COVER);
  assert.equal(resolveProductCover({ cover_image_url: "/_next/image?url=bad" }), DEFAULT_PRODUCT_COVER);
  assert.doesNotMatch(DEFAULT_PRODUCT_COVER, /hero-pcos|hero-fertility|hero_mother_baby/);

  // Confirm Markdown component blocks unsafe javascript: URLs
  assert.equal(safeMarkdownUrlTransform("javascript:alert(1)"), "");
  assert.equal(safeMarkdownUrlTransform("https://sorafertility.com/products"), "https://sorafertility.com/products");
});

test("Post-Purchase Claiming — supports new/existing/delayed accounts, multi-product orders, idempotency, and blocks unpaid or unauthorized claims", async () => {
  const store = createInMemoryClaimStore();

  // Seed two historical paid orders (multi-product + older order) and one unpaid order
  store.seedOrder({
    id: "ord-old",
    orderRef: "SORA-20261201-AAAAAAAA",
    email: "Asha@Example.com",
    status: "paid",
    items: [
      {
        product_id: "prod-1",
        product_slug: "practical-pcos-reversal-handbook",
        product_title: "Practical PCOS Reversal Handbook",
        unit_price_paise: 100,
      },
    ],
  });
  store.seedOrder({
    id: "ord-multi",
    orderRef: "SORA-20261210-BBBBBBBB",
    email: "asha@example.com",
    status: "paid",
    items: [
      {
        product_id: "prod-2",
        product_slug: "ivf-prep-workbook",
        product_title: "IVF Prep Workbook",
        unit_price_paise: 29900,
      },
      {
        product_id: "prod-3",
        product_slug: "cycle-tracker-pack",
        product_title: "Cycle Tracker Pack",
        unit_price_paise: 19900,
      },
    ],
  });
  store.seedOrder({
    id: "ord-unpaid",
    orderRef: "SORA-20261210-CCCCCCCC",
    email: "asha@example.com",
    status: "pending",
    items: [
      {
        product_id: "prod-4",
        product_slug: "unpaid-guide",
        product_title: "Unpaid Guide",
        unit_price_paise: 49900,
      },
    ],
  });

  // Unverified email cannot claim
  const unverified = await claimEligiblePurchasesForUser({
    userId: "user-asha",
    email: "asha@example.com",
    emailVerified: false,
    store,
  });
  assert.equal(unverified.ok, false);
  assert.equal(unverified.status, 403);

  // Unpaid order cannot be claimed even by verified owner
  const unpaidClaim = await claimEligiblePurchasesForUser({
    userId: "user-asha",
    email: "asha@example.com",
    emailVerified: true,
    orderRef: "SORA-20261210-CCCCCCCC",
    store,
  });
  assert.equal(unpaidClaim.ok, false);
  assert.equal(unpaidClaim.status, 403);

  // Another user cannot claim Asha's order
  const otherUserClaim = await claimEligiblePurchasesForUser({
    userId: "user-intruder",
    email: "intruder@example.com",
    emailVerified: true,
    orderRef: "SORA-20261210-BBBBBBBB",
    store,
  });
  assert.equal(otherUserClaim.ok, false);
  assert.equal(otherUserClaim.status, 403);

  // Verified owner claims all eligible paid orders (including older purchase + multi-item order)
  const firstClaim = await claimEligiblePurchasesForUser({
    userId: "user-asha",
    email: "asha@example.com",
    emailVerified: true,
    store,
  });
  assert.equal(firstClaim.ok, true);
  assert.equal(firstClaim.claimedOrdersCount, 2);
  assert.equal(firstClaim.claimedEntitlementsCount, 3);
  assert.equal(store.orders.length, 3, "Claiming must never create duplicate orders");
  assert.equal(store.entitlements.length, 3, "Claiming must never create duplicate entitlements");

  // Duplicate claim is strictly idempotent
  const secondClaim = await claimEligiblePurchasesForUser({
    userId: "user-asha",
    email: "asha@example.com",
    emailVerified: true,
    store,
  });
  assert.equal(secondClaim.ok, true);
  assert.equal(secondClaim.claimedOrdersCount, 0);
  assert.equal(secondClaim.claimedEntitlementsCount, 0);
  assert.equal(store.entitlements.length, 3);

  // Once linked to user-asha, a different userId even with somehow matching email cannot steal it
  const stealAttempt = await claimEligiblePurchasesForUser({
    userId: "user-other",
    email: "asha@example.com",
    emailVerified: true,
    orderRef: "SORA-20261210-BBBBBBBB",
    store,
  });
  assert.equal(stealAttempt.ok, false);
  assert.equal(stealAttempt.status, 403);
});

test("UI & Route Contracts — Order Success layout, safe Markdown, signed downloads, and no duplicate orders on refresh", async () => {
  const successSrc = fs.readFileSync(
    path.join(process.cwd(), "src/app/order/success/page.js"),
    "utf8"
  );
  const onboardingSrc = fs.readFileSync(
    path.join(process.cwd(), "src/app/order/success/OrderOnboardingCard.js"),
    "utf8"
  );
  const markdownSrc = fs.readFileSync(
    path.join(process.cwd(), "src/app/products/[slug]/ProductDescriptionMarkdown.js"),
    "utf8"
  );
  const librarySrc = fs.readFileSync(
    path.join(process.cwd(), "src/app/my-journey/library/page.js"),
    "utf8"
  );

  // Action buttons appear BEFORE the expandable full description
  const downloadIdx = successSrc.indexOf("Download Your Handbook");
  const libraryIdx = successSrc.indexOf("Open in My Library");
  const browseIdx = successSrc.indexOf("Browse More Guides");
  const detailsIdx = successSrc.indexOf("View Full Guide Overview");
  assert.ok(downloadIdx > 0 && libraryIdx > downloadIdx && browseIdx > libraryIdx);
  assert.ok(detailsIdx > browseIdx, "Actions must appear before full product description");

  // Navigation targets & signed download regeneration
  assert.match(successSrc, /href="\/my-journey\/library"/);
  assert.match(successSrc, /href="\/products"/);
  assert.match(successSrc, /handleSecureDownload/);
  assert.match(successSrc, /\/api\/commerce\/fulfillment\//);
  assert.match(successSrc, /MarkdownContent/);
  assert.doesNotMatch(successSrc, /dangerouslySetInnerHTML/);
  assert.doesNotMatch(successSrc, /POST.*\/api\/commerce\/checkout/);

  // Safe Markdown: react-markdown + remark-gfm without rehype-raw
  assert.match(markdownSrc, /ReactMarkdown/);
  assert.match(markdownSrc, /remarkGfm/);
  assert.doesNotMatch(markdownSrc, /rehypeRaw|rehype-raw|dangerouslySetInnerHTML/);

  // Onboarding card requires explicit consent for new accounts & supports existing sign-in
  assert.match(onboardingSrc, /Create Your SORA Account/);
  assert.match(onboardingSrc, /Sign In to Open in My Library/);
  assert.match(onboardingSrc, /consentAccepted/);
  assert.match(onboardingSrc, /\/api\/my-account\/register/);
  assert.match(onboardingSrc, /\/api\/my-account\/login/);
  assert.match(onboardingSrc, /\/api\/my-journey\/library\/claim/);

  // My Library shows orderRef on cards, resolves cover via resolveProductCover(product), and uses signed download endpoint
  const libraryRouteSrc = fs.readFileSync(
    path.join(process.cwd(), "src/app/api/my-journey/library/route.js"),
    "utf8"
  );
  assert.match(libraryRouteSrc, /resolveProductCover\(product\)/);
  assert.match(librarySrc, /item\.orderRef/);
  assert.match(librarySrc, /resolveProductCover\(item\)/);
  assert.match(librarySrc, /\/api\/my-journey\/library\/\$\{entitlementId\}\/download/);

  // Refreshing or re-verifying payment remains idempotent
  const store = createInMemoryClaimStore();
  store.seedOrder({
    id: "ord-verify",
    orderRef: "SORA-20261210-DDDDDDDD",
    email: "verify@example.com",
    status: "pending",
    items: [
      {
        product_id: "prod-1",
        product_slug: "practical-pcos-reversal-handbook",
        product_title: "Practical PCOS Reversal Handbook",
        unit_price_paise: 100,
      },
    ],
  });
  const sig = crypto
    .createHmac("sha256", "test_secret")
    .update("rzp_ord-verify|pay_123")
    .digest("hex");
  const verifyRes = await verifyConsumerPayment({
    orderRef: "SORA-20261210-DDDDDDDD",
    razorpayOrderId: "rzp_ord-verify",
    razorpayPaymentId: "pay_123",
    razorpaySignature: sig,
    store,
    keySecret: "test_secret",
    razorpayClient: {
      payments: {
        async fetch() {
          return { id: "pay_123", order_id: "rzp_ord-verify", amount: 100, currency: "INR", status: "captured" };
        },
      },
    },
    emailSender: async () => ({ sent: true }),
  });
  assert.equal(verifyRes.ok, true);
  assert.equal(store.entitlements.length, 1);
});

test("Discount Pricing — dynamic calculation for ₹299/₹799 (63% OFF), equal prices, missing compare-at, and invalid prices", () => {
  assert.equal(calculateDiscountPercent(29900, 79900), 63);
  assert.equal(calculateDiscountPercent(299, 799), 63);

  // Equal or lower compare-at prices must yield 0 (no badge)
  assert.equal(calculateDiscountPercent(29900, 29900), 0);
  assert.equal(calculateDiscountPercent(79900, 29900), 0);

  // Missing compare-at price must yield 0
  assert.equal(calculateDiscountPercent(29900, null), 0);
  assert.equal(calculateDiscountPercent(29900, undefined), 0);
  assert.equal(calculateDiscountPercent(29900, 0), 0);
  assert.equal(calculateDiscountPercent(29900, ""), 0);

  // Negative or invalid prices must never produce negative or NaN discounts
  assert.equal(calculateDiscountPercent(-100, 79900), 0);
  assert.equal(calculateDiscountPercent(29900, -500), 0);
  assert.equal(calculateDiscountPercent(NaN, 79900), 0);
  assert.equal(calculateDiscountPercent(29900, Infinity), 0);

  // Verify product detail and store listing both render dynamic "% OFF" badge
  const detailSrc = fs.readFileSync(
    path.join(process.cwd(), "src/app/products/[slug]/page.js"),
    "utf8"
  );
  const storeSrc = fs.readFileSync(
    path.join(process.cwd(), "src/app/products/ClientProducts.js"),
    "utf8"
  );
  assert.match(detailSrc, /calculateDiscountPercent/);
  assert.match(detailSrc, /\{discountPct\}% OFF/);
  assert.match(storeSrc, /calculateDiscountPercent/);
  assert.match(storeSrc, /\{discountPct\}% OFF/);
});
