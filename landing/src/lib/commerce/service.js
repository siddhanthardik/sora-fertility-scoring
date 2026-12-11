import Razorpay from "razorpay";
import {
  getProductByIdOrSlugInternal,
  getPublishedProductByIdOrSlug,
} from "./catalog.js";
import { DEFAULT_PRODUCT_COVER, resolveProductCover } from "./cover.js";
import { sendOrderConfirmationEmail } from "./email.js";
import {
  markOrderRecovered,
  recordFailedPaymentAttemptForRecovery,
} from "./recovery.js";
import {
  generateAccessToken,
  generateOrderRef,
  hashAccessToken,
  isValidEmail,
  validateRazorpayConfig,
  verifyRazorpayCheckoutSignature,
} from "./security.js";
import { createSupabaseCommerceStore } from "./store.js";

const DEFAULT_RAZORPAY_TIMEOUT_MS = 15000;

async function withRazorpayTimeout(promise, timeoutMs = DEFAULT_RAZORPAY_TIMEOUT_MS) {
  let timer = null;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error("Razorpay API request timed out.");
      err.code = "RAZORPAY_TIMEOUT";
      reject(err);
    }, timeoutMs);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function isTimeoutError(err) {
  const code = String(err?.code || err?.cause?.code || "").toUpperCase();
  const msg = String(err?.message || "").toLowerCase();
  return (
    code === "RAZORPAY_TIMEOUT" ||
    code === "ETIMEDOUT" ||
    code === "ESOCKETTIMEDOUT" ||
    code === "ECONNABORTED" ||
    msg.includes("timed out") ||
    msg.includes("timeout")
  );
}

function logCheckoutEvent(stage, fields = {}, level = "info") {
  const payload = JSON.stringify({
    stage,
    ...fields,
  });
  const line = `[SORA Checkout] ${payload}`;
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.info(line);
}

export function getRazorpayServerClient() {
  const cfg = validateRazorpayConfig(process.env);
  if (!cfg.ok) {
    return null;
  }
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
}

export async function createConsumerCheckout({
  productIdentifier,
  productIdentifiers,
  customerEmail,
  customerName = "",
  userId = null,
  store: storeArg,
  razorpayClient: rzpArg,
  productsOverride,
  razorpayTimeoutMs = DEFAULT_RAZORPAY_TIMEOUT_MS,
}) {
  const rawIdentifiers = Array.isArray(productIdentifiers) && productIdentifiers.length > 0
    ? productIdentifiers
    : productIdentifier && typeof productIdentifier === "string"
    ? [productIdentifier]
    : [];

  const uniqueIdentifiers = [...new Set(rawIdentifiers.map((v) => String(v || "").trim()).filter(Boolean))];
  logCheckoutEvent("initiation_received", {
    itemCount: uniqueIdentifiers.length,
    slugs: uniqueIdentifiers.slice(0, 5),
    authenticated: Boolean(userId),
  });
  if (uniqueIdentifiers.length === 0) {
    return { ok: false, status: 400, message: "Product identifier is required." };
  }
  if (uniqueIdentifiers.length > 20) {
    return { ok: false, status: 400, message: "Too many items in one order." };
  }

  if (!isValidEmail(customerEmail)) {
    return { ok: false, status: 400, message: "Please enter a valid email address." };
  }

  const normalizedEmail = customerEmail.trim().toLowerCase();
  const cleanName = typeof customerName === "string" ? customerName.trim().slice(0, 120) : "";

  const products = [];
  for (const identifier of uniqueIdentifiers) {
    const product = await getPublishedProductByIdOrSlug(identifier, {
      productsOverride,
    });
    if (!product || product.status !== "published") {
      return {
        ok: false,
        status: 404,
        message: "One or more selected products are unavailable or not published.",
      };
    }
    if (product.currency !== "INR" || !Number.isInteger(product.price_paise) || product.price_paise <= 0) {
      return {
        ok: false,
        status: 400,
        message: `Product pricing for "${product.title}" is not configured for INR checkout.`,
      };
    }
    if (!products.some((p) => p.id === product.id)) {
      products.push(product);
    }
  }

  const totalPaise = products.reduce((sum, p) => sum + p.price_paise, 0);
  const primaryProduct = products[0];
  logCheckoutEvent("pricing_validated", {
    itemCount: products.length,
    slugs: products.map((p) => p.slug),
    totalPaise,
    currency: "INR",
  });
  const combinedTitle =
    products.length === 1
      ? primaryProduct.title
      : `${primaryProduct.title} + ${products.length - 1} more`;

  const razorpayClient = rzpArg ?? getRazorpayServerClient();
  if (!razorpayClient) {
    return {
      ok: false,
      status: 503,
      message: "Payment gateway is not configured.",
    };
  }

  const store = storeArg ?? createSupabaseCommerceStore();

  // Duplicate checkout submission protection for single-item checkout: reuse recent pending order (within 10 min)
  if (products.length === 1) {
    const existingPending = await store.findRecentPendingOrder({
      customerEmail: normalizedEmail,
      productId: primaryProduct.id,
      withinMinutes: 10,
    });

    if (
      existingPending &&
      existingPending.order.razorpay_order_id &&
      existingPending.order.total_paise === totalPaise
    ) {
      const existingItems = await store.getOrderItems(existingPending.order.id);
      if (existingItems.length <= 1) {
        logCheckoutEvent("pending_order_reused", {
          orderRef: existingPending.order.order_ref,
          razorpayOrderId: existingPending.order.razorpay_order_id,
          totalPaise: existingPending.order.total_paise,
        });
        return {
          ok: true,
          status: 200,
          reusedPending: true,
          checkout: {
            orderRef: existingPending.order.order_ref,
            razorpayOrderId: existingPending.order.razorpay_order_id,
            amountPaise: existingPending.order.total_paise,
            currency: existingPending.order.currency,
            publicKeyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID || "",
            productTitle: primaryProduct.title,
            productSlug: primaryProduct.slug,
            itemCount: 1,
          },
        };
      }
    }
  }

  const orderRef = generateOrderRef();

  // Create Razorpay order using server-authoritative amount and currency ONLY
  let rzpOrder;
  const rzpStartMs = Date.now();
  logCheckoutEvent("razorpay_order_create_start", {
    orderRef,
    amountPaise: totalPaise,
    currency: "INR",
  });
  try {
    rzpOrder = await withRazorpayTimeout(
      razorpayClient.orders.create({
        amount: totalPaise,
        currency: "INR",
        receipt: orderRef,
        notes: {
          type: "consumer_digital_product",
          order_ref: orderRef,
          product_slug: products.map((p) => p.slug).join(",").slice(0, 240),
          item_count: String(products.length),
        },
      }),
      razorpayTimeoutMs
    );
  } catch (err) {
    const durationMs = Date.now() - rzpStartMs;
    if (isTimeoutError(err)) {
      logCheckoutEvent("razorpay_order_timeout", { orderRef, durationMs }, "warn");
      return {
        ok: false,
        status: 504,
        code: "RAZORPAY_TIMEOUT",
        message: "Razorpay took too long to respond. Please retry payment in a moment.",
      };
    }
    const code = err?.statusCode || err?.error?.statusCode;
    logCheckoutEvent(
      "razorpay_order_error",
      { orderRef, durationMs, statusCode: code || null },
      "error"
    );
    if (code === 401 || code === 403) {
      return {
        ok: false,
        status: 503,
        code: "RAZORPAY_AUTH_ERROR",
        message: "Payment gateway credentials are not valid for Test Mode.",
      };
    }
    return {
      ok: false,
      status: 503,
      code: "RAZORPAY_UNAVAILABLE",
      message: "Payment gateway is temporarily unavailable. Please try again shortly.",
    };
  }

  logCheckoutEvent("razorpay_order_created", {
    orderRef,
    razorpayOrderId: rzpOrder?.id || null,
    amountPaise: totalPaise,
    durationMs: Date.now() - rzpStartMs,
  });

  if (!rzpOrder?.id) {
    return {
      ok: false,
      status: 502,
      code: "RAZORPAY_INVALID_RESPONSE",
      message: "Payment gateway returned an invalid order response. Please retry.",
    };
  }

  const { order } = await store.createPendingOrder({
    order: {
      order_ref: orderRef,
      user_id: userId || null,
      customer_email: normalizedEmail,
      customer_name: cleanName || null,
      status: "pending",
      currency: "INR",
      subtotal_paise: totalPaise,
      total_paise: totalPaise,
      provider: "razorpay",
      razorpay_order_id: rzpOrder.id,
    },
    items: products.map((product) => ({
      product_id: product.id,
      product_slug: product.slug,
      product_title: product.title,
      unit_price_paise: product.price_paise,
      quantity: 1,
      currency: product.currency,
    })),
  });

  return {
    ok: true,
    status: 200,
    reusedPending: false,
    checkout: {
      orderRef: order.order_ref,
      razorpayOrderId: order.razorpay_order_id,
      amountPaise: order.total_paise,
      currency: order.currency,
      publicKeyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID || "",
      productTitle: combinedTitle,
      productSlug: primaryProduct.slug,
      itemCount: products.length,
    },
  };
}

export async function verifyConsumerPayment({
  orderRef,
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
  keySecret: secretArg,
  store: storeArg,
  razorpayClient: rzpArg,
  emailSender = sendOrderConfirmationEmail,
  siteOrigin = "https://sorafertility.com",
  razorpayTimeoutMs = DEFAULT_RAZORPAY_TIMEOUT_MS,
}) {
  if (!orderRef || !razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    return { ok: false, status: 400, message: "Missing payment verification fields." };
  }

  const keySecret = secretArg ?? process.env.RAZORPAY_KEY_SECRET;
  const sigOk = verifyRazorpayCheckoutSignature({
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
    keySecret,
  });

  if (!sigOk) {
    return { ok: false, status: 400, message: "Invalid payment signature." };
  }

  const store = storeArg ?? createSupabaseCommerceStore();
  const order = await store.getOrderByRef(orderRef);

  if (!order) {
    return { ok: false, status: 404, message: "Order not found." };
  }

  if (order.razorpay_order_id !== razorpayOrderId) {
    return { ok: false, status: 400, message: "Order ID mismatch." };
  }

  // Prevent payment replay across different orders
  const existingPayment = await store.getPaymentByRazorpayPaymentId(razorpayPaymentId);
  if (existingPayment && existingPayment.order_id !== order.id) {
    return { ok: false, status: 409, message: "Payment ID is already associated with another order." };
  }

  // Verify authoritative payment state/amount/currency from Razorpay when fetch is available
  const razorpayClient = rzpArg ?? getRazorpayServerClient();
  let paymentStatus = "captured";
  if (razorpayClient?.payments?.fetch) {
    let rzpPayment;
    try {
      rzpPayment = await withRazorpayTimeout(
        razorpayClient.payments.fetch(razorpayPaymentId),
        razorpayTimeoutMs
      );
    } catch (err) {
      if (isTimeoutError(err)) {
        return {
          ok: false,
          status: 504,
          code: "RAZORPAY_TIMEOUT",
          message:
            "Razorpay verification timed out. If you were charged, your order will be reconciled automatically.",
        };
      }
      return {
        ok: false,
        status: 503,
        code: "RAZORPAY_UNAVAILABLE",
        message: "Unable to verify payment status with Razorpay right now. Please try again.",
      };
    }
    if (!rzpPayment || rzpPayment.order_id !== order.razorpay_order_id) {
      return { ok: false, status: 400, message: "Payment does not match order." };
    }
    if (Number(rzpPayment.amount) !== order.total_paise) {
      return { ok: false, status: 400, message: "Payment amount mismatch." };
    }
    if (rzpPayment.currency !== order.currency) {
      return { ok: false, status: 400, message: "Payment currency mismatch." };
    }
    if (rzpPayment.status === "authorized") {
      await store.recordPayment({
        order_id: order.id,
        provider: "razorpay",
        razorpay_order_id: razorpayOrderId,
        razorpay_payment_id: razorpayPaymentId,
        amount_paise: order.total_paise,
        currency: order.currency,
        status: "authorized",
        verified_via: "signature",
        raw_summary: { status: "authorized" },
      });
      return {
        ok: false,
        status: 402,
        message: "Payment is authorized and awaiting capture. Access unlocks once captured.",
      };
    }
    if (rzpPayment.status !== "captured") {
      if (order.status === "pending") {
        await store.updateOrderStatus(order.id, "failed");
      }
      return { ok: false, status: 400, message: "Payment was not captured." };
    }
    paymentStatus = rzpPayment.status;
  }

  await store.recordPayment({
    order_id: order.id,
    provider: "razorpay",
    razorpay_order_id: razorpayOrderId,
    razorpay_payment_id: razorpayPaymentId,
    amount_paise: order.total_paise,
    currency: order.currency,
    status: paymentStatus,
    verified_via: "signature",
    raw_summary: { status: paymentStatus },
  });

  if (order.status !== "paid") {
    await store.updateOrderStatus(order.id, "paid");
  }

  if (typeof store.getRecoveryByOrderId === "function") {
    await markOrderRecovered({ orderId: order.id, store });
  }

  const items = await store.getOrderItems(order.id);
  for (const item of items) {
    await store.grantEntitlement({
      orderId: order.id,
      productId: item.product_id,
      customerEmail: order.customer_email,
      userId: order.user_id || null,
      accessType: "one_time",
    });
  }
  logCheckoutEvent("payment_verified_and_entitled", {
    orderRef: order.order_ref,
    amountPaise: order.total_paise,
    entitlementCount: items.length,
  });

  // Generate 30-day guest access token (store SHA-256 hash only)
  const rawToken = generateAccessToken();
  const tokenHash = hashAccessToken(rawToken);
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

  await store.createAccessToken({
    orderId: order.id,
    customerEmail: order.customer_email,
    tokenHash,
    expiresAt,
  });

  const accessUrl = `${siteOrigin}/order/success?order=${encodeURIComponent(order.order_ref)}&token=${encodeURIComponent(rawToken)}`;

  await emailSender({
    toEmail: order.customer_email,
    customerName: order.customer_name,
    orderRef: order.order_ref,
    productTitle: items[0]?.product_title || "SORA Digital Product",
    amountPaise: order.total_paise,
    currency: order.currency,
    accessUrl,
  });

  return {
    ok: true,
    status: 200,
    orderRef: order.order_ref,
    accessToken: rawToken,
  };
}

export async function processConsumerWebhookEvent({
  eventId,
  eventType,
  paymentEntity,
  refundEntity,
  store: storeArg,
}) {
  const store = storeArg ?? createSupabaseCommerceStore();

  if (!eventId) {
    return { ok: false, status: 400, message: "Missing webhook event ID." };
  }

  // Idempotency guard
  const alreadyProcessed = await store.hasWebhookEvent(eventId);
  if (alreadyProcessed) {
    return { ok: true, duplicate: true, status: 200 };
  }

  const rzpOrderId = paymentEntity?.order_id || refundEntity?.order_id || null;
  const rzpPaymentId = paymentEntity?.id || refundEntity?.payment_id || null;

  if (!rzpOrderId) {
    await store.recordWebhookEvent({
      provider: "razorpay",
      provider_event_id: eventId,
      event_type: eventType,
      razorpay_order_id: null,
      razorpay_payment_id: rzpPaymentId,
      processing_status: "ignored",
    });
    return { ok: true, ignored: true, status: 200 };
  }

  const order = await store.getOrderByRazorpayOrderId(rzpOrderId);
  if (!order) {
    await store.recordWebhookEvent({
      provider: "razorpay",
      provider_event_id: eventId,
      event_type: eventType,
      razorpay_order_id: rzpOrderId,
      razorpay_payment_id: rzpPaymentId,
      processing_status: "ignored",
    });
    return { ok: true, ignored: true, status: 200 };
  }

  if (eventType === "payment.captured" || eventType === "order.paid") {
    const amountVal = Number(paymentEntity?.amount ?? order.total_paise);
    const currencyVal = paymentEntity?.currency || order.currency;
    if (amountVal !== order.total_paise || currencyVal !== order.currency) {
      await store.recordWebhookEvent({
        provider: "razorpay",
        provider_event_id: eventId,
        event_type: eventType,
        razorpay_order_id: rzpOrderId,
        razorpay_payment_id: rzpPaymentId,
        processing_status: "failed",
      });
      return { ok: false, status: 400, message: "Webhook amount or currency mismatch." };
    }

    if (rzpPaymentId) {
      await store.recordPayment({
        order_id: order.id,
        provider: "razorpay",
        razorpay_order_id: rzpOrderId,
        razorpay_payment_id: rzpPaymentId,
        amount_paise: amountVal,
        currency: currencyVal,
        status: "captured",
        verified_via: "webhook",
        raw_summary: { event: eventType },
      });
    }

    if (order.status !== "refunded") {
      await store.updateOrderStatus(order.id, "paid");
      if (typeof store.getRecoveryByOrderId === "function") {
        await markOrderRecovered({ orderId: order.id, store });
      }
      const items = await store.getOrderItems(order.id);
      for (const item of items) {
        await store.grantEntitlement({
          orderId: order.id,
          productId: item.product_id,
          customerEmail: order.customer_email,
          userId: order.user_id || null,
          accessType: "one_time",
        });
      }
    }
  } else if (eventType === "payment.failed") {
    if (rzpPaymentId) {
      await store.recordPayment({
        order_id: order.id,
        provider: "razorpay",
        razorpay_order_id: rzpOrderId,
        razorpay_payment_id: rzpPaymentId,
        amount_paise: Number(paymentEntity?.amount || order.total_paise),
        currency: paymentEntity?.currency || order.currency,
        status: "failed",
        verified_via: "webhook",
        raw_summary: {
          event: eventType,
          error_code: paymentEntity?.error_code || null,
          error_description: paymentEntity?.error_description || null,
          error_reason: paymentEntity?.error_reason || null,
          method: paymentEntity?.method || null,
        },
      });
    }
    // Do not permanently mark the order failed when one attempt fails;
    // record recovery eligibility with a ~2 minute retry grace window.
    if (typeof store.upsertRecoveryRecord === "function") {
      await recordFailedPaymentAttemptForRecovery({
        order,
        paymentEntity,
        store,
      });
    }
  } else if (eventType === "refund.created" || eventType === "payment.refunded") {
    await store.updateOrderStatus(order.id, "refunded");
    await store.revokeEntitlementsByOrderId(order.id);
  }

  await store.recordWebhookEvent({
    provider: "razorpay",
    provider_event_id: eventId,
    event_type: eventType,
    razorpay_order_id: rzpOrderId,
    razorpay_payment_id: rzpPaymentId,
    processing_status: "processed",
  });

  return { ok: true, status: 200 };
}

export async function getVerifiedOrderSummary({ orderRef, rawToken, store: storeArg }) {
  if (!orderRef || !rawToken) {
    return { ok: false, status: 401, message: "Order reference and access token are required." };
  }

  const store = storeArg ?? createSupabaseCommerceStore();
  const tokenHash = hashAccessToken(rawToken);
  const tokenRow = await store.findAccessTokenByHash(tokenHash);

  if (
    !tokenRow ||
    tokenRow.revoked_at ||
    new Date(tokenRow.expires_at).getTime() <= Date.now()
  ) {
    return { ok: false, status: 401, message: "Invalid or expired access token." };
  }

  const order = await store.getOrderByRef(orderRef);
  if (!order || order.id !== tokenRow.order_id) {
    return { ok: false, status: 403, message: "Access denied for this order." };
  }

  await store.touchAccessToken(tokenRow.id);
  const items = await store.getOrderItems(order.id);
  const entitlements = await store.getEntitlementsByOrderId(order.id);
  const hasActiveEntitlement = entitlements.some((e) => e.status === "active");
  const hasAccount =
    typeof store.hasConsumerAccountForEmail === "function"
      ? await store.hasConsumerAccountForEmail(order.customer_email).catch(() => false)
      : Boolean(order.user_id);

  return {
    ok: true,
    status: 200,
    order: {
      orderRef: order.order_ref,
      status: order.status,
      currency: order.currency,
      totalPaise: order.total_paise,
      createdAt: order.created_at,
      customerEmail: order.customer_email || "",
      isClaimed: Boolean(order.user_id),
      hasAccount,
      items: items.map((i) => ({
        title: i.product_title,
        slug: i.product_slug,
        unitPricePaise: i.unit_price_paise,
        quantity: i.quantity,
      })),
      hasActiveEntitlement,
    },
  };
}

export async function getProtectedFulfillment({
  orderRef,
  rawToken,
  store: storeArg,
  productsOverride,
}) {
  const summary = await getVerifiedOrderSummary({ orderRef, rawToken, store: storeArg });
  if (!summary.ok) return summary;

  if (summary.order.status !== "paid" || !summary.order.hasActiveEntitlement) {
    return {
      ok: false,
      status: 403,
      message: "This purchase is not active or has been refunded.",
    };
  }

  const enrichedItems = [];
  for (const item of summary.order.items) {
    const product = await getProductByIdOrSlugInternal(item.slug, { productsOverride });
    enrichedItems.push({
      title: item.title || product?.title || "SORA Digital Guide",
      slug: item.slug,
      productId: product?.id || null,
      productType: product?.product_type || "digital_guide",
      coverImageUrl: resolveProductCover(product),
      shortDescription: product?.short_description || "",
      whatYouReceive: product?.what_you_receive || [],
      description: product?.description || "",
      intendedAudience: product?.intended_audience || "",
      storageBucket: product?.storage_bucket || "consumer-products",
      storageObjectPath: product?.storage_object_path || null,
    });
  }

  const primary = enrichedItems[0] || {};
  const store = storeArg ?? createSupabaseCommerceStore();
  const orderRow = await store.getOrderByRef(summary.order.orderRef);
  const entitlements = orderRow?.id ? await store.getEntitlementsByOrderId(orderRow.id) : [];

  return {
    ok: true,
    status: 200,
    fulfillment: {
      orderRef: summary.order.orderRef,
      orderId: orderRow?.id || null,
      customerEmail: orderRow?.customer_email || "",
      userId: orderRow?.user_id || null,
      primaryEntitlementId: entitlements?.[0]?.id || null,
      productTitle:
        enrichedItems.length > 1
          ? `${primary.title || "SORA Digital Guide"} (+${enrichedItems.length - 1} more)`
          : primary.title || "SORA Digital Guide",
      productId: primary.productId || null,
      productType: primary.productType || "digital_guide",
      coverImageUrl: primary.coverImageUrl || DEFAULT_PRODUCT_COVER,
      shortDescription: primary.shortDescription || "",
      whatYouReceive: primary.whatYouReceive || [],
      description: primary.description || "",
      intendedAudience: primary.intendedAudience || "",
      storageBucket: primary.storageBucket || "consumer-products",
      storageObjectPath: primary.storageObjectPath || null,
      items: enrichedItems,
    },
  };
}

export async function reconcileConsumerOrder({
  orderRef,
  store: storeArg,
  razorpayClient: rzpArg,
}) {
  if (!orderRef) {
    return { ok: false, status: 400, message: "Order reference is required." };
  }
  const store = storeArg ?? createSupabaseCommerceStore();
  const order = await store.getOrderByRef(orderRef);
  if (!order) {
    return { ok: false, status: 404, message: "Order not found." };
  }
  if (order.status === "paid") {
    return { ok: true, status: 200, orderStatus: "paid", reconciled: false };
  }
  if (!order.razorpay_order_id) {
    return { ok: false, status: 400, message: "Order has no Razorpay order ID." };
  }

  const razorpayClient = rzpArg ?? getRazorpayServerClient();
  if (!razorpayClient?.orders?.fetchPayments) {
    return { ok: false, status: 503, message: "Payment gateway is unavailable for reconciliation." };
  }

  const res = await razorpayClient.orders.fetchPayments(order.razorpay_order_id);
  const payments = Array.isArray(res?.items) ? res.items : [];
  const captured = payments.find(
    (p) =>
      p.status === "captured" &&
      Number(p.amount) === order.total_paise &&
      p.currency === order.currency
  );

  if (captured) {
    await store.recordPayment({
      order_id: order.id,
      provider: "razorpay",
      razorpay_order_id: order.razorpay_order_id,
      razorpay_payment_id: captured.id,
      amount_paise: Number(captured.amount),
      currency: captured.currency,
      status: "captured",
      verified_via: "api",
      raw_summary: { status: "captured", reconciled: true },
    });
    await store.updateOrderStatus(order.id, "paid");
    if (typeof store.getRecoveryByOrderId === "function") {
      await markOrderRecovered({ orderId: order.id, store });
    }
    const items = await store.getOrderItems(order.id);
    for (const item of items) {
      await store.grantEntitlement({
        orderId: order.id,
        productId: item.product_id,
        customerEmail: order.customer_email,
        userId: order.user_id || null,
        accessType: "one_time",
      });
    }
    return { ok: true, status: 200, orderStatus: "paid", reconciled: true };
  }

  const hasFailed = payments.some((p) => p.status === "failed");
  if (hasFailed && order.status === "pending") {
    await store.updateOrderStatus(order.id, "failed");
    return { ok: true, status: 200, orderStatus: "failed", reconciled: true };
  }

  return { ok: true, status: 200, orderStatus: order.status, reconciled: false };
}
