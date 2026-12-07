import Razorpay from "razorpay";
import {
  getProductByIdOrSlugInternal,
  getPublishedProductByIdOrSlug,
} from "./catalog.js";
import { sendOrderConfirmationEmail } from "./email.js";
import {
  generateAccessToken,
  generateOrderRef,
  hashAccessToken,
  isValidEmail,
  validateRazorpayConfig,
  verifyRazorpayCheckoutSignature,
} from "./security.js";
import { createSupabaseCommerceStore } from "./store.js";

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
  customerEmail,
  customerName = "",
  userId = null,
  store: storeArg,
  razorpayClient: rzpArg,
  productsOverride,
}) {
  if (!productIdentifier || typeof productIdentifier !== "string") {
    return { ok: false, status: 400, message: "Product identifier is required." };
  }

  if (!isValidEmail(customerEmail)) {
    return { ok: false, status: 400, message: "Please enter a valid email address." };
  }

  const normalizedEmail = customerEmail.trim().toLowerCase();
  const cleanName = typeof customerName === "string" ? customerName.trim().slice(0, 120) : "";

  const product = await getPublishedProductByIdOrSlug(productIdentifier, {
    productsOverride,
  });

  if (!product || product.status !== "published") {
    return {
      ok: false,
      status: 404,
      message: "This product is unavailable or not published.",
    };
  }

  // India-first Phase 2 enforcement: INR in integer paise
  if (product.currency !== "INR" || !Number.isInteger(product.price_paise) || product.price_paise <= 0) {
    return {
      ok: false,
      status: 400,
      message: "Product pricing is not configured for INR checkout.",
    };
  }

  const razorpayClient = rzpArg ?? getRazorpayServerClient();
  if (!razorpayClient) {
    return {
      ok: false,
      status: 503,
      message: "Payment gateway is not configured.",
    };
  }

  const store = storeArg ?? createSupabaseCommerceStore();

  // Duplicate checkout submission protection: reuse recent pending order (within 10 min)
  const existingPending = await store.findRecentPendingOrder({
    customerEmail: normalizedEmail,
    productId: product.id,
    withinMinutes: 10,
  });

  if (existingPending && existingPending.order.razorpay_order_id) {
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
        productTitle: product.title,
        productSlug: product.slug,
      },
    };
  }

  const orderRef = generateOrderRef();

  // Create Razorpay order using server-authoritative amount and currency ONLY
  let rzpOrder;
  try {
    rzpOrder = await razorpayClient.orders.create({
      amount: product.price_paise,
      currency: product.currency,
      receipt: orderRef,
      notes: {
        type: "consumer_digital_product",
        order_ref: orderRef,
        product_slug: product.slug,
      },
    });
  } catch (err) {
    const code = err?.statusCode || err?.error?.statusCode;
    if (code === 401 || code === 403) {
      return {
        ok: false,
        status: 503,
        message: "Payment gateway credentials are not valid for Test Mode.",
      };
    }
    throw err;
  }

  const { order } = await store.createPendingOrder({
    order: {
      order_ref: orderRef,
      user_id: userId || null,
      customer_email: normalizedEmail,
      customer_name: cleanName || null,
      status: "pending",
      currency: product.currency,
      subtotal_paise: product.price_paise,
      total_paise: product.price_paise,
      provider: "razorpay",
      razorpay_order_id: rzpOrder.id,
    },
    item: {
      product_id: product.id,
      product_slug: product.slug,
      product_title: product.title,
      unit_price_paise: product.price_paise,
      quantity: 1,
      currency: product.currency,
    },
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
      productTitle: product.title,
      productSlug: product.slug,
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
    const rzpPayment = await razorpayClient.payments.fetch(razorpayPaymentId);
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
        raw_summary: { event: eventType },
      });
    }
    if (order.status === "pending") {
      await store.updateOrderStatus(order.id, "failed");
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

  return {
    ok: true,
    status: 200,
    order: {
      orderRef: order.order_ref,
      status: order.status,
      currency: order.currency,
      totalPaise: order.total_paise,
      createdAt: order.created_at,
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

  const item = summary.order.items[0];
  const product = item
    ? await getProductByIdOrSlugInternal(item.slug, { productsOverride })
    : null;

  return {
    ok: true,
    status: 200,
    fulfillment: {
      orderRef: summary.order.orderRef,
      productTitle: item?.title || product?.title || "SORA Digital Guide",
      whatYouReceive: product?.what_you_receive || [],
      description: product?.description || "",
      intendedAudience: product?.intended_audience || "",
      storageObjectPath: product?.storage_object_path || null,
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
