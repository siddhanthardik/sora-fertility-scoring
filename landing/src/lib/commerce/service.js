import Razorpay from "razorpay";
import {
  getProductByIdOrSlugInternal,
  getPublishedProductByIdOrSlug,
} from "./catalog.js";
import { DEFAULT_PRODUCT_COVER, resolveProductCover } from "./cover.js";
import { sanitizeCheckoutAnalyticsPayload } from "./analytics.js";
import {
  extractPaymentFailureDiagnostics,
  isPaymentAttemptActiveInProgress,
  normalizeAndValidatePhone,
} from "./diagnostics.js";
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

async function recordServerVerifiedPurchaseEvents({ store, order, productSlug = null }) {
  if (!order || typeof store?.recordCheckoutFunnelEvent !== "function") return;
  const attr = sanitizeCheckoutAnalyticsPayload(
    order.attribution && typeof order.attribution === "object" ? order.attribution : {}
  );
  const base = {
    order_ref: order.order_ref,
    product_slug: productSlug || null,
    utm_source: attr.utm_source || null,
    utm_medium: attr.utm_medium || null,
    utm_campaign: attr.utm_campaign || null,
    utm_content: attr.utm_content || null,
    landing_page: attr.landing_page || null,
    referrer_category: attr.referrer_category || null,
    device_category: attr.device_category || null,
    browser_category: attr.browser_category || null,
    is_in_app_browser: Boolean(attr.is_in_app_browser),
    in_app_browser_name: attr.in_app_browser_name || null,
    amount_paise: order.total_paise,
    currency: order.currency || "INR",
    event_timestamp: new Date().toISOString(),
  };

  await store.recordCheckoutFunnelEvent({
    ...base,
    event_name: "payment_captured",
    dedupe_key: `payment_captured:${order.order_ref}`,
  });
  await store.recordCheckoutFunnelEvent({
    ...base,
    event_name: "purchase_completed",
    dedupe_key: `purchase_completed:${order.order_ref}`,
  });
}

export async function createConsumerCheckout({
  productIdentifier,
  productIdentifiers,
  customerEmail,
  customerName = "",
  customerPhone = "",
  customerPhoneCountryCode = "+91",
  phoneConsent = false,
  attribution = {},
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

  let normalizedPhone = null;
  let normalizedPhoneCountryCode = null;
  let phoneConsentAt = null;
  if (typeof customerPhone === "string" && customerPhone.trim().length > 0) {
    const phoneCheck = normalizeAndValidatePhone({
      phone: customerPhone,
      countryCode: customerPhoneCountryCode || "+91",
    });
    if (!phoneCheck.ok) {
      return { ok: false, status: 400, message: phoneCheck.message };
    }
    normalizedPhone = phoneCheck.e164;
    normalizedPhoneCountryCode = phoneCheck.countryCode;
    phoneConsentAt = phoneConsent ? new Date().toISOString() : null;
  }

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
        if (
          normalizedPhone &&
          existingPending.order.customer_phone !== normalizedPhone &&
          typeof store.updateOrderCustomerPhone === "function"
        ) {
          await store.updateOrderCustomerPhone(existingPending.order.id, {
            customer_phone: normalizedPhone,
            customer_phone_country_code: normalizedPhoneCountryCode,
            phone_consent_at: phoneConsentAt,
          });
        }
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
            customerPhone: normalizedPhone || existingPending.order.customer_phone || null,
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

  const cleanAttribution = sanitizeCheckoutAnalyticsPayload(
    attribution && typeof attribution === "object" ? attribution : {}
  );

  const { order } = await store.createPendingOrder({
    order: {
      order_ref: orderRef,
      user_id: userId || null,
      customer_email: normalizedEmail,
      customer_name: cleanName || null,
      customer_phone: normalizedPhone,
      customer_phone_country_code: normalizedPhoneCountryCode,
      phone_consent_at: phoneConsentAt,
      attribution: cleanAttribution,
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
      customerPhone: order.customer_phone || null,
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
  let paymentMethod = null;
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
    const rzpDiag = extractPaymentFailureDiagnostics(rzpPayment, order.razorpay_order_id);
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
        payment_method: rzpPayment.method || null,
        bank_reference_id: rzpDiag.bankReferenceId,
        event_source: "server_api",
        attempt_timestamp: new Date().toISOString(),
        raw_summary: { status: "authorized", method: rzpPayment.method || null, bank_reference_id: rzpDiag.bankReferenceId },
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
    paymentMethod = rzpPayment.method || null;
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
    payment_method: paymentMethod,
    event_source: "server_api",
    attempt_timestamp: new Date().toISOString(),
    raw_summary: { status: paymentStatus, method: paymentMethod },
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
  await recordServerVerifiedPurchaseEvents({
    store,
    order,
    productSlug: items[0]?.product_slug || null,
  });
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

    const capDiag = extractPaymentFailureDiagnostics(paymentEntity, rzpOrderId);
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
        payment_method: paymentEntity?.method || null,
        bank_reference_id: capDiag.bankReferenceId,
        event_source: "webhook",
        attempt_timestamp: capDiag.failedAt || new Date().toISOString(),
        raw_summary: { event: eventType, method: paymentEntity?.method || null, bank_reference_id: capDiag.bankReferenceId },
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
      await recordServerVerifiedPurchaseEvents({
        store,
        order,
        productSlug: items[0]?.product_slug || null,
      });
    }
  } else if (eventType === "payment.failed") {
    const diag = extractPaymentFailureDiagnostics(paymentEntity, rzpOrderId);
    const attemptPaymentId = diag.razorpayPaymentId || `wh_fail_${rzpOrderId}_${eventId}`;
    // Out-of-order guard: never overwrite a paid/refunded order or captured payment
    if (order.status !== "paid" && order.status !== "refunded") {
      await store.recordPayment({
        order_id: order.id,
        provider: "razorpay",
        razorpay_order_id: rzpOrderId,
        razorpay_payment_id: attemptPaymentId,
        amount_paise: Number(paymentEntity?.amount || order.total_paise),
        currency: paymentEntity?.currency || order.currency,
        status: "failed",
        verified_via: "webhook",
        payment_method: diag.paymentMethod,
        error_code: diag.errorCode,
        error_description: diag.errorDescription,
        error_source: diag.errorSource,
        error_step: diag.errorStep,
        error_reason: diag.errorReason,
        bank_reference_id: diag.bankReferenceId,
        event_source: "webhook",
        attempt_timestamp: diag.failedAt,
        failed_at: diag.failedAt,
        raw_summary: {
          event: eventType,
          error_code: diag.errorCode,
          error_description: diag.errorDescription,
          error_source: diag.errorSource,
          error_step: diag.errorStep,
          error_reason: diag.errorReason,
          bank_reference_id: diag.bankReferenceId,
          method: diag.paymentMethod,
          failed_at: diag.failedAt,
        },
      });
      // Do not permanently mark the order failed when one attempt fails;
      // record recovery eligibility with a ~2 minute retry grace window.
      if (typeof store.upsertRecoveryRecord === "function") {
        await recordFailedPaymentAttemptForRecovery({
          order,
          paymentEntity,
          store,
        });
      }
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
  now = new Date(),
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
  const nowIso = new Date().toISOString();
  if (typeof store.updateOrderLastReconciledAt === "function") {
    await store.updateOrderLastReconciledAt(order.id, nowIso);
  }

  // Persist every failed attempt returned by Razorpay with full diagnostics
  const failedPayments = payments.filter((p) => p.status === "failed");
  for (const failedPay of failedPayments) {
    const diag = extractPaymentFailureDiagnostics(failedPay, order.razorpay_order_id);
    if (diag.razorpayPaymentId) {
      await store.recordPayment({
        order_id: order.id,
        provider: "razorpay",
        razorpay_order_id: order.razorpay_order_id,
        razorpay_payment_id: diag.razorpayPaymentId,
        amount_paise: Number(failedPay.amount || order.total_paise),
        currency: failedPay.currency || order.currency,
        status: "failed",
        verified_via: "api",
        payment_method: diag.paymentMethod,
        error_code: diag.errorCode,
        error_description: diag.errorDescription,
        error_source: diag.errorSource,
        error_step: diag.errorStep,
        error_reason: diag.errorReason,
        bank_reference_id: diag.bankReferenceId,
        event_source: "reconciliation",
        attempt_timestamp: diag.failedAt,
        failed_at: diag.failedAt,
        raw_summary: {
          event: "reconcile.failed",
          error_code: diag.errorCode,
          error_description: diag.errorDescription,
          error_source: diag.errorSource,
          error_step: diag.errorStep,
          error_reason: diag.errorReason,
          bank_reference_id: diag.bankReferenceId,
          method: diag.paymentMethod,
          failed_at: diag.failedAt,
        },
      });
    }
  }

  // Also record any authorized / processing payments so recovery safety & Superadmin see them
  const inProgressPayments = payments.filter((p) => p.status === "authorized" || p.status === "created");
  for (const progPay of inProgressPayments) {
    const progDiag = extractPaymentFailureDiagnostics(progPay, order.razorpay_order_id);
    if (progPay.id) {
      await store.recordPayment({
        order_id: order.id,
        provider: "razorpay",
        razorpay_order_id: order.razorpay_order_id,
        razorpay_payment_id: progPay.id,
        amount_paise: Number(progPay.amount || order.total_paise),
        currency: progPay.currency || order.currency,
        status: progPay.status,
        verified_via: "api",
        payment_method: progDiag.paymentMethod,
        bank_reference_id: progDiag.bankReferenceId,
        event_source: "reconciliation",
        attempt_timestamp: progDiag.failedAt || nowIso,
        raw_summary: { status: progPay.status, method: progDiag.paymentMethod, bank_reference_id: progDiag.bankReferenceId },
      });
    }
  }

  const captured = payments.find(
    (p) =>
      p.status === "captured" &&
      Number(p.amount) === order.total_paise &&
      p.currency === order.currency
  );

  if (captured) {
    const capDiag = extractPaymentFailureDiagnostics(captured, order.razorpay_order_id);
    await store.recordPayment({
      order_id: order.id,
      provider: "razorpay",
      razorpay_order_id: order.razorpay_order_id,
      razorpay_payment_id: captured.id,
      amount_paise: Number(captured.amount),
      currency: captured.currency,
      status: "captured",
      verified_via: "api",
      payment_method: captured.method || null,
      bank_reference_id: capDiag.bankReferenceId,
      event_source: "reconciliation",
      attempt_timestamp: capDiag.failedAt || nowIso,
      raw_summary: { status: "captured", method: captured.method || null, bank_reference_id: capDiag.bankReferenceId, reconciled: true },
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
    await recordServerVerifiedPurchaseEvents({
      store,
      order,
      productSlug: items[0]?.product_slug || null,
    });
    return {
      ok: true,
      status: 200,
      orderStatus: "paid",
      reconciled: true,
      hasInProgressPayment: false,
      lastReconciledAt: nowIso,
    };
  }

  const activeInProgressPayments = inProgressPayments.filter((p) =>
    isPaymentAttemptActiveInProgress(p, now)
  );
  if (activeInProgressPayments.length > 0) {
    return {
      ok: true,
      status: 200,
      orderStatus: order.status,
      reconciled: true,
      hasInProgressPayment: true,
      inProgressStatus: activeInProgressPayments[0].status,
      lastReconciledAt: nowIso,
    };
  }

  if (failedPayments.length > 0) {
    if (typeof store.upsertRecoveryRecord === "function") {
      await recordFailedPaymentAttemptForRecovery({
        order,
        paymentEntity: failedPayments[failedPayments.length - 1],
        store,
      });
    }
    if (order.status === "pending") {
      await store.updateOrderStatus(order.id, "failed");
      return { ok: true, status: 200, orderStatus: "failed", reconciled: true, hasInProgressPayment: false, lastReconciledAt: nowIso };
    }
    return { ok: true, status: 200, orderStatus: order.status, reconciled: true, hasInProgressPayment: false, lastReconciledAt: nowIso };
  }

  return { ok: true, status: 200, orderStatus: order.status, reconciled: false, hasInProgressPayment: false, lastReconciledAt: nowIso };
}

/**
 * Record a failed Razorpay Checkout JS callback attempt (`rzp.on("payment.failed", ...)`)
 * safely on the server so diagnostics are never lost when webhooks are delayed or missed.
 */
export async function recordConsumerPaymentFailure({
  orderRef,
  razorpayOrderId,
  razorpayPaymentId,
  method = null,
  error = null,
  store: storeArg,
  razorpayClient: rzpArg,
}) {
  if (!orderRef && !razorpayOrderId) {
    return { ok: false, status: 400, message: "Order reference or Razorpay order ID is required." };
  }

  const store = storeArg ?? createSupabaseCommerceStore();
  const order = orderRef
    ? await store.getOrderByRef(orderRef)
    : await store.getOrderByRazorpayOrderId(razorpayOrderId);

  if (!order) {
    return { ok: false, status: 404, message: "Order not found." };
  }

  if (razorpayOrderId && order.razorpay_order_id && order.razorpay_order_id !== razorpayOrderId) {
    return { ok: false, status: 400, message: "Order reference does not match Razorpay order ID." };
  }

  if (order.status === "paid" || order.status === "refunded") {
    return { ok: true, status: 200, ignored: true, reason: "already_paid" };
  }

  let diag = extractPaymentFailureDiagnostics(
    {
      razorpay_payment_id: razorpayPaymentId,
      razorpay_order_id: razorpayOrderId || order.razorpay_order_id,
      method,
      error,
    },
    order.razorpay_order_id
  );

  // Enrich from Razorpay server API if payment ID or method is missing
  const razorpayClient = rzpArg ?? getRazorpayServerClient();
  if ((!diag.razorpayPaymentId || !diag.paymentMethod) && order.razorpay_order_id && razorpayClient?.orders?.fetchPayments) {
    try {
      const rzpRes = await razorpayClient.orders.fetchPayments(order.razorpay_order_id);
      const items = Array.isArray(rzpRes?.items) ? rzpRes.items : [];
      const matched =
        (diag.razorpayPaymentId && items.find((p) => p.id === diag.razorpayPaymentId)) ||
        items.filter((p) => p.status === "failed").slice(-1)[0] ||
        null;
      if (matched) {
        const apiDiag = extractPaymentFailureDiagnostics(matched, order.razorpay_order_id);
        diag = {
          razorpayPaymentId: diag.razorpayPaymentId || apiDiag.razorpayPaymentId,
          razorpayOrderId: diag.razorpayOrderId || apiDiag.razorpayOrderId,
          paymentMethod: diag.paymentMethod || apiDiag.paymentMethod,
          errorCode: diag.errorCode || apiDiag.errorCode,
          errorDescription: diag.errorDescription || apiDiag.errorDescription,
          errorSource: diag.errorSource || apiDiag.errorSource,
          errorStep: diag.errorStep || apiDiag.errorStep,
          errorReason: diag.errorReason || apiDiag.errorReason,
          failedAt: apiDiag.failedAt || diag.failedAt,
        };
      }
    } catch {
      // Proceed with callback diagnostics if Razorpay API enrichment fails
    }
  }

  const existingPayments =
    typeof store.getPaymentsByOrderId === "function"
      ? await store.getPaymentsByOrderId(order.id)
      : [];

  const attemptPaymentId =
    diag.razorpayPaymentId ||
    `cb_fail_${order.razorpay_order_id || order.order_ref}_${existingPayments.length + 1}_${Date.now()}`;

  const payment = await store.recordPayment({
    order_id: order.id,
    provider: "razorpay",
    razorpay_order_id: order.razorpay_order_id || razorpayOrderId || "unknown",
    razorpay_payment_id: attemptPaymentId,
    amount_paise: order.total_paise,
    currency: order.currency,
    status: "failed",
    verified_via: "checkout_callback",
    payment_method: diag.paymentMethod,
    error_code: diag.errorCode,
    error_description: diag.errorDescription,
    error_source: diag.errorSource,
    error_step: diag.errorStep,
    error_reason: diag.errorReason,
    bank_reference_id: diag.bankReferenceId,
    event_source: "checkout_callback",
    attempt_timestamp: diag.failedAt,
    failed_at: diag.failedAt,
    raw_summary: {
      event: "checkout.payment.failed",
      error_code: diag.errorCode,
      error_description: diag.errorDescription,
      error_source: diag.errorSource,
      error_step: diag.errorStep,
      error_reason: diag.errorReason,
      bank_reference_id: diag.bankReferenceId,
      method: diag.paymentMethod,
      failed_at: diag.failedAt,
    },
  });

  if (typeof store.upsertRecoveryRecord === "function") {
    await recordFailedPaymentAttemptForRecovery({
      order,
      paymentEntity: {
        id: attemptPaymentId,
        error_code: diag.errorCode,
        error_description: diag.errorDescription,
        error_reason: diag.errorReason,
      },
      store,
    });
  }

  return { ok: true, status: 200, payment };
}
