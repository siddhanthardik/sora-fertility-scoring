import { getProductByIdOrSlugInternal } from "./catalog.js";
import { resolveProductCover } from "./cover.js";
import { isPaymentAttemptActiveInProgress } from "./diagnostics.js";
import { formatPriceMinorUnits } from "./format.js";
import {
  generateAccessToken,
  hashAccessToken,
  isValidEmail,
} from "./security.js";
import {
  createConsumerCheckout,
  getRazorpayServerClient,
  reconcileConsumerOrder,
} from "./service.js";
import { createSupabaseCommerceStore } from "./store.js";
import { sendTransactionalEmail } from "../email/resend.js";

export const RECOVERY_FAILED_DELAY_MINUTES = 2;
export const ABANDONED_CHECKOUT_MINUTES = 15;
export const RECOVERY_TOKEN_TTL_HOURS = 24;
export const DEFAULT_SUPPORT_EMAIL = "support@sorafertility.com";
export const OFFICIAL_LOGO_URL = "https://www.sorafertility.com/sora-logo.png";

export function resolveOfficialLogoUrl(siteOrigin) {
  const raw = String(siteOrigin || "").trim();
  if (/^https:\/\/(?!localhost\b|127\.0\.0\.1\b)/i.test(raw)) {
    return `${raw.replace(/\/+$/, "")}/sora-logo.png`;
  }
  return OFFICIAL_LOGO_URL;
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getCurrencySymbol(currency = "INR") {
  const code = String(currency || "INR").toUpperCase();
  if (code === "INR") return "₹";
  if (code === "USD") return "$";
  if (code === "EUR") return "€";
  if (code === "GBP") return "£";
  return `${code} `;
}

export function formatMoneyForRecovery(amountPaise, currency = "INR") {
  const code = String(currency || "INR").toUpperCase();
  if (code === "INR") {
    return formatPriceMinorUnits(amountPaise, "INR");
  }
  const major = Math.round(Number(amountPaise || 0)) / 100;
  const formatted = Number.isInteger(major) ? String(major) : major.toFixed(2);
  return `${getCurrencySymbol(code)}${formatted}`;
}

export function extractRazorpayFailureReason(paymentEntity) {
  if (!paymentEntity || typeof paymentEntity !== "object") return null;
  const parts = [
    paymentEntity.error_description,
    paymentEntity.error_reason,
    paymentEntity.error_code,
  ]
    .map((v) => (typeof v === "string" ? v.trim() : ""))
    .filter(Boolean);
  return parts.length > 0 ? parts.join(" — ").slice(0, 300) : null;
}

/**
 * Build dynamic, product-independent email subject, HTML, and plain text
 * strictly from authoritative order and order-item records.
 */
export function formatRecoveryEmailContent({
  order,
  items = [],
  recoveryUrl,
  supportEmail = DEFAULT_SUPPORT_EMAIL,
  logoUrl = OFFICIAL_LOGO_URL,
}) {
  const customerName = (order?.customer_name || "").trim() || "there";
  const orderRef = order?.order_ref || "";
  const currency = order?.currency || "INR";
  const formattedTotal = formatMoneyForRecovery(order?.total_paise || 0, currency);

  const lines = items.map((item) => {
    const qty = Number(item.quantity || 1);
    const lineTotal = Number(item.unit_price_paise || 0) * qty;
    const formattedLinePrice = formatMoneyForRecovery(lineTotal, item.currency || currency);
    const qtyLabel = qty > 1 ? ` × ${qty}` : "";
    return `${item.product_title}${qtyLabel} — ${formattedLinePrice}`;
  });

  const productListText = lines.join("\n");
  const productListHtml = items
    .map((item) => {
      const qty = Number(item.quantity || 1);
      const lineTotal = Number(item.unit_price_paise || 0) * qty;
      const formattedLinePrice = formatMoneyForRecovery(lineTotal, item.currency || currency);
      const qtyLabel = qty > 1 ? ` &times; ${qty}` : "";
      return `
        <tr>
          <td style="padding:10px 0;border-bottom:1px solid #EFE5DD;color:#3C1628;font-size:15px;">
            ${escapeHtml(item.product_title)}${qtyLabel}
          </td>
          <td align="right" style="padding:10px 0;border-bottom:1px solid #EFE5DD;color:#3C1628;font-size:15px;font-weight:600;">
            ${escapeHtml(formattedLinePrice)}
          </td>
        </tr>`;
    })
    .join("");

  const subject = "Your SORA purchase is almost complete";

  const text = [
    `Hi ${customerName},`,
    "",
    "It looks like your payment for your recent SORA purchase wasn't completed.",
    "",
    "This can sometimes happen because of a bank, UPI, or payment gateway issue.",
    "",
    "Your order is still available. You can securely continue your purchase using the link below:",
    "",
    recoveryUrl,
    "",
    `Order Reference: ${orderRef}`,
    "Your order includes:",
    productListText || "Your selected SORA digital resource",
    `Order Total: ${formattedTotal} (${currency})`,
    "",
    "If you have already completed the payment, please ignore this email.",
    "",
    `Need help? Contact us at ${supportEmail}.`,
    "",
    "Warm regards,",
    "Team SORA Fertility",
  ].join("\n");

  const html = `
  <!doctype html>
  <html lang="en">
  <body style="margin:0;padding:0;background-color:#FAF7F2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#3C1628;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#FAF7F2;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background-color:#FFFFFF;border:1px solid #EAE0D8;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="padding:28px 32px 20px;border-bottom:1px solid #F3ECE6;">
                <img src="${escapeHtml(logoUrl)}" alt="SORA Fertility" width="132" style="display:block;width:132px;max-width:100%;height:auto;border:0;outline:none;text-decoration:none;margin:0 0 12px 0;" />
                <h1 style="margin:8px 0 0;font-size:22px;line-height:1.3;color:#3C1628;font-weight:700;">Your SORA purchase is almost complete</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:26px 32px;">
                <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#3C1628;">Hi ${escapeHtml(customerName)},</p>
                <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#4B3B42;">
                  It looks like your payment for your recent SORA purchase wasn&apos;t completed.
                </p>
                <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#4B3B42;">
                  This can sometimes happen because of a bank, UPI, or payment gateway issue.
                </p>
                <p style="margin:0 0 22px;font-size:15px;line-height:1.6;color:#4B3B42;">
                  Your order is still available. You can securely continue your purchase using the button below.
                </p>

                <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 24px;">
                  <tr>
                    <td style="border-radius:10px;background-color:#B85D6F;">
                      <a href="${escapeHtml(recoveryUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:13px 24px;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:15px;">
                        Complete Your Purchase
                      </a>
                    </td>
                  </tr>
                </table>

                <div style="background-color:#FAF7F2;border:1px solid #EAE0D8;border-radius:12px;padding:16px 20px;margin-bottom:20px;">
                  <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#7C6D73;margin-bottom:8px;">
                    Order Reference: ${escapeHtml(orderRef)}
                  </div>
                  <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                    ${productListHtml}
                    <tr>
                      <td style="padding:12px 0 0;font-size:15px;font-weight:700;color:#3C1628;">Order Total (${escapeHtml(currency)})</td>
                      <td align="right" style="padding:12px 0 0;font-size:16px;font-weight:700;color:#3C1628;">${escapeHtml(formattedTotal)}</td>
                    </tr>
                  </table>
                </div>

                <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#6E5D63;">
                  If you have already completed the payment, please ignore this email.
                </p>
                <p style="margin:0 0 18px;font-size:13px;line-height:1.5;color:#6E5D63;">
                  Questions? Reply or contact us at <a href="mailto:${escapeHtml(supportEmail)}" style="color:#B85D6F;">${escapeHtml(supportEmail)}</a>.
                </p>
                <p style="margin:0;font-size:15px;line-height:1.6;color:#3C1628;">
                  Warm regards,<br />
                  <strong>Team SORA Fertility</strong>
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
  </html>`;

  return { subject, html, text };
}

/**
 * Record a failed Razorpay payment attempt for future recovery without permanently
 * marking the order unrecoverable. Evaluates eligibility after ~2 minutes.
 */
export async function recordFailedPaymentAttemptForRecovery({
  order,
  paymentEntity,
  store: storeArg,
  delayMinutes = RECOVERY_FAILED_DELAY_MINUTES,
  now = new Date(),
}) {
  if (!order?.id) return null;
  if (order.status === "paid" || order.status === "refunded") return null;

  const store = storeArg ?? createSupabaseCommerceStore();
  const existing = await store.getRecoveryByOrderId(order.id);
  const existingIds = Array.isArray(existing?.failed_payment_ids) ? existing.failed_payment_ids : [];
  const paymentId = paymentEntity?.id || null;
  const failedPaymentIds =
    paymentId && !existingIds.includes(paymentId)
      ? [...existingIds, paymentId]
      : existingIds;

  const failureReason =
    extractRazorpayFailureReason(paymentEntity) ||
    existing?.failure_reason ||
    "Payment attempt did not complete.";

  const eligibleAfter =
    existing?.eligible_after ||
    new Date(new Date(now).getTime() + delayMinutes * 60_000).toISOString();

  // Do not overwrite terminal or already-sent statuses
  if (
    existing &&
    (existing.email_sent_at ||
      ["sending", "sent", "delivered", "recovered", "cancelled"].includes(existing.recovery_status))
  ) {
    return store.upsertRecoveryRecord({
      order_id: order.id,
      failed_payment_ids: failedPaymentIds,
      failure_reason: failureReason,
    });
  }

  return store.upsertRecoveryRecord({
    order_id: order.id,
    customer_email: order.customer_email,
    trigger_type: existing?.trigger_type || "payment_failed",
    recovery_status: "pending_delay",
    failed_payment_ids: failedPaymentIds,
    failure_reason: failureReason,
    eligible_after: eligibleAfter,
  });
}

/**
 * Cancel any pending recovery email or mark a sent recovery as recovered when payment succeeds.
 */
export async function markOrderRecovered({ orderId, store: storeArg, now = new Date() }) {
  if (!orderId) return null;
  const store = storeArg ?? createSupabaseCommerceStore();
  const existing = await store.getRecoveryByOrderId(orderId);
  if (!existing) return null;

  const nowIso = new Date(now).toISOString();
  if (existing.email_sent_at) {
    return store.upsertRecoveryRecord({
      order_id: orderId,
      recovery_status: "recovered",
      recovered_at: existing.recovered_at || nowIso,
    });
  }

  return store.upsertRecoveryRecord({
    order_id: orderId,
    recovery_status: "cancelled",
  });
}

/**
 * Send a payment recovery email for an eligible unpaid order.
 * Reusable across automatic webhook/cron triggers and manual Superadmin action.
 */
export async function sendPaymentRecoveryEmail(
  orderId,
  {
    store: storeArg,
    resendClient = null,
    razorpayClient: rzpArg,
    siteOrigin = process.env.NEXT_PUBLIC_SITE_URL || "https://www.sorafertility.com",
    triggerType = "payment_failed",
    forceManual = false,
    supportEmail = DEFAULT_SUPPORT_EMAIL,
    env = process.env,
    now = new Date(),
  } = {}
) {
  if (!orderId) {
    return { ok: false, status: 400, reason: "missing_order_id", message: "Order ID is required." };
  }

  const store = storeArg ?? createSupabaseCommerceStore();
  const order = await store.getOrderById(orderId);
  if (!order) {
    return { ok: false, status: 404, reason: "order_not_found", message: "Order not found." };
  }

  if (order.status === "paid") {
    await markOrderRecovered({ orderId: order.id, store, now });
    return { ok: false, status: 409, reason: "already_paid", message: "Order is already paid." };
  }
  if (order.status === "refunded" || order.status === "cancelled") {
    return {
      ok: false,
      status: 400,
      reason: "order_not_recoverable",
      message: `Order status (${order.status}) is not eligible for recovery.`,
    };
  }
  if (!isValidEmail(order.customer_email)) {
    return { ok: false, status: 400, reason: "invalid_customer_email", message: "Order has an invalid customer email." };
  }

  // Check local captured payments immediately before contacting Razorpay
  if (typeof store.getPaymentsByOrderId === "function") {
    const localPayments = await store.getPaymentsByOrderId(order.id);
    if (localPayments.some((p) => p.status === "captured")) {
      await markOrderRecovered({ orderId: order.id, store, now });
      return { ok: false, status: 409, reason: "already_paid", message: "Order has a captured payment." };
    }
  }

  // Reconcile latest Razorpay order & payment status before sending recovery email (applies to both cron & manual)
  let reconciledLive = false;
  if (order.razorpay_order_id) {
    const rzpClient = rzpArg ?? getRazorpayServerClient();
    if (rzpClient?.orders?.fetch) {
      try {
        const rzpOrder = await rzpClient.orders.fetch(order.razorpay_order_id);
        if (rzpOrder?.status === "paid") {
          await store.updateOrderStatus(order.id, "paid");
          await markOrderRecovered({ orderId: order.id, store, now });
          return {
            ok: false,
            status: 409,
            reason: "reconciled_as_paid",
            message: "Razorpay order is marked paid; recovery email skipped.",
          };
        }
      } catch {
        // Continue to fetchPayments reconciliation
      }
    }
    if (rzpClient?.orders?.fetchPayments) {
      try {
        const recRes = await reconcileConsumerOrder({
          orderRef: order.order_ref,
          store,
          razorpayClient: rzpClient,
          now,
        });
        reconciledLive = Boolean(recRes?.ok);
        if (recRes?.orderStatus === "paid") {
          await markOrderRecovered({ orderId: order.id, store, now });
          return {
            ok: false,
            status: 409,
            reason: "reconciled_as_paid",
            message: "Payment was captured on Razorpay; order marked paid and recovery email skipped.",
          };
        }
        if (recRes?.hasInProgressPayment) {
          return {
            ok: false,
            status: 409,
            reason: "payment_in_progress",
            message: `Payment is currently ${recRes.inProgressStatus || "processing"} on Razorpay; recovery email skipped.`,
          };
        }
      } catch {
        // Proceed conservatively if Razorpay API check temporarily fails
      }
    }
  }

  // Fallback check against local DB if Razorpay API was unavailable or order had no razorpay_order_id
  if (!reconciledLive && typeof store.getPaymentsByOrderId === "function") {
    const localPayments = await store.getPaymentsByOrderId(order.id);
    const localInProgress = localPayments.find((p) => isPaymentAttemptActiveInProgress(p, now));
    if (localInProgress) {
      return {
        ok: false,
        status: 409,
        reason: "payment_in_progress",
        message: `An active (${localInProgress.status}) payment attempt exists; recovery email skipped.`,
      };
    }
  }

  const existing = await store.getRecoveryByOrderId(order.id);
  if (existing?.email_sent_at) {
    return {
      ok: false,
      status: 409,
      reason: "already_sent",
      message: "A recovery email has already been sent for this order.",
      recovery: existing,
    };
  }

  if (!forceManual && existing?.eligible_after) {
    const eligibleAtMs = new Date(existing.eligible_after).getTime();
    if (eligibleAtMs > new Date(now).getTime()) {
      return {
        ok: false,
        status: 425,
        reason: "retry_window_active",
        message: "Order is still within the 2-minute retry grace window.",
      };
    }
  }

  const items = await store.getOrderItems(order.id);
  if (!items || items.length === 0) {
    return { ok: false, status: 400, reason: "no_order_items", message: "Order has no items." };
  }

  const rawToken = generateAccessToken();
  const tokenHash = hashAccessToken(rawToken);
  const tokenExpiresAt = new Date(
    new Date(now).getTime() + RECOVERY_TOKEN_TTL_HOURS * 60 * 60 * 1000
  ).toISOString();

  // Atomic lock prevents concurrent webhook/cron/manual sends
  const claim = await store.claimRecoveryForSending(order.id, {
    customerEmail: order.customer_email,
    triggerType: existing?.trigger_type || triggerType,
    tokenHash,
    tokenExpiresAt,
  });
  if (!claim.claimed) {
    return {
      ok: false,
      status: 409,
      reason: "already_claimed_or_sent",
      message: "Recovery email is already being processed or has been sent.",
      recovery: claim.recovery,
    };
  }

  const cleanOrigin = String(siteOrigin || "https://www.sorafertility.com").replace(/\/+$/, "");
  const recoveryUrl = `${cleanOrigin}/checkout?recover=${encodeURIComponent(rawToken)}`;
  const logoUrl = resolveOfficialLogoUrl(cleanOrigin);

  const { subject, html, text } = formatRecoveryEmailContent({
    order,
    items,
    recoveryUrl,
    supportEmail,
    logoUrl,
  });

  const emailRes = await sendTransactionalEmail({
    to: order.customer_email,
    replyTo: supportEmail,
    subject,
    html,
    text,
    idempotencyKey: `sora-payment-recovery-${order.id}`,
    context: "payment-recovery",
    env,
    resendClient,
  });

  if (!emailRes.sent) {
    const failedRec = await store.upsertRecoveryRecord({
      order_id: order.id,
      customer_email: order.customer_email,
      trigger_type: existing?.trigger_type || triggerType,
      recovery_status: "failed",
      retry_count: Number(claim.recovery?.retry_count || 0) + 1,
      last_error: emailRes.error || emailRes.reason || "Email delivery failed.",
    });
    return {
      ok: false,
      status: 502,
      reason: emailRes.reason || "email_send_failed",
      message: emailRes.error || "Failed to send recovery email via Resend.",
      recovery: failedRec,
    };
  }

  const sentAtIso = new Date(now).toISOString();
  const sentRec = await store.upsertRecoveryRecord({
    order_id: order.id,
    customer_email: order.customer_email,
    trigger_type: existing?.trigger_type || triggerType,
    recovery_status: "sent",
    email_sent_at: sentAtIso,
    resend_message_id: emailRes.messageId,
    resend_delivery_status: "sent",
    last_error: null,
  });

  return {
    ok: true,
    status: 200,
    message: "Payment recovery email sent.",
    messageId: emailRes.messageId,
    recovery: sentRec,
  };
}

/**
 * Scheduled job runner: processes both failed-payment recoveries after the 2-minute
 * grace delay and abandoned pending checkouts >= 15 minutes old.
 */
export async function processScheduledRecoveries({
  store: storeArg,
  resendClient = null,
  razorpayClient: rzpArg,
  siteOrigin = process.env.NEXT_PUBLIC_SITE_URL || "https://www.sorafertility.com",
  env = process.env,
  now = new Date(),
  targetOrderId = null,
} = {}) {
  const store = storeArg ?? createSupabaseCommerceStore();
  const nowIso = new Date(now).toISOString();
  const abandonedCutoffIso = new Date(
    new Date(now).getTime() - ABANDONED_CHECKOUT_MINUTES * 60_000
  ).toISOString();

  const cleanTargetOrderId = String(targetOrderId || "").trim() || null;
  const candidates = new Map();

  if (cleanTargetOrderId) {
    const targetOrder = await store.getOrderById(cleanTargetOrderId);
    if (!targetOrder) {
      return {
        ok: true,
        targetedOrderId: cleanTargetOrderId,
        checked: 0,
        sent: 0,
        skippedPaid: 0,
        failed: 0,
        details: [{ orderId: cleanTargetOrderId, ok: false, reason: "order_not_found" }],
      };
    }

    if (targetOrder.status === "paid") {
      await markOrderRecovered({ orderId: targetOrder.id, store, now });
      return {
        ok: true,
        targetedOrderId: cleanTargetOrderId,
        checked: 1,
        sent: 0,
        skippedPaid: 1,
        failed: 0,
        details: [{ orderId: targetOrder.id, ok: false, reason: "already_paid" }],
      };
    }

    const existingRec = await store.getRecoveryByOrderId(targetOrder.id);
    if (!existingRec) {
      const createdAtMs = new Date(targetOrder.created_at || 0).getTime();
      const cutoffMs = new Date(abandonedCutoffIso).getTime();
      if (!Number.isFinite(createdAtMs) || createdAtMs > cutoffMs) {
        return {
          ok: true,
          targetedOrderId: cleanTargetOrderId,
          checked: 1,
          sent: 0,
          skippedPaid: 0,
          failed: 0,
          details: [
            {
              orderId: targetOrder.id,
              triggerType: "abandoned_checkout",
              ok: false,
              reason: "retry_window_active",
            },
          ],
        };
      }
    }

    candidates.set(targetOrder.id, {
      orderId: targetOrder.id,
      triggerType: existingRec?.trigger_type || "abandoned_checkout",
    });
  } else {
    const dueRecoveries = await store.listDueRecoveries({ nowIso });
    const abandonedOrders = await store.listAbandonedPendingOrders({ cutoffIso: abandonedCutoffIso });

    for (const rec of dueRecoveries) {
      candidates.set(rec.order_id, { orderId: rec.order_id, triggerType: rec.trigger_type });
    }
    for (const order of abandonedOrders) {
      if (!candidates.has(order.id)) {
        candidates.set(order.id, { orderId: order.id, triggerType: "abandoned_checkout" });
      }
    }
  }

  const results = {
    checked: candidates.size,
    sent: 0,
    skippedPaid: 0,
    failed: 0,
    details: [],
  };

  for (const item of candidates.values()) {
    const res = await sendPaymentRecoveryEmail(item.orderId, {
      store,
      resendClient,
      razorpayClient: rzpArg,
      siteOrigin,
      triggerType: item.triggerType,
      forceManual: false,
      env,
      now,
    });

    if (res.ok) {
      results.sent += 1;
    } else if (
      res.reason === "already_paid" ||
      res.reason === "reconciled_as_paid" ||
      res.reason === "payment_in_progress"
    ) {
      results.skippedPaid += 1;
    } else if (res.reason !== "already_sent" && res.reason !== "already_claimed_or_sent" && res.reason !== "retry_window_active") {
      results.failed += 1;
    }

    results.details.push({
      orderId: item.orderId,
      triggerType: item.triggerType,
      ok: res.ok,
      reason: res.reason || "sent",
    });
  }

  return {
    ok: true,
    ...(cleanTargetOrderId ? { targetedOrderId: cleanTargetOrderId } : {}),
    ...results,
  };
}

/**
 * Validate a customer recovery token and return authoritative order + item details.
 */
export async function validateRecoveryToken({
  rawToken,
  store: storeArg,
  productsOverride,
  now = new Date(),
}) {
  if (!rawToken || typeof rawToken !== "string") {
    return { ok: false, status: 400, message: "Recovery token is required." };
  }

  const store = storeArg ?? createSupabaseCommerceStore();
  const tokenHash = hashAccessToken(rawToken.trim());
  const recovery = await store.findRecoveryByTokenHash(tokenHash);

  if (!recovery) {
    return { ok: false, status: 404, message: "Invalid or unknown recovery link." };
  }

  if (
    !recovery.token_expires_at ||
    new Date(recovery.token_expires_at).getTime() <= new Date(now).getTime()
  ) {
    await store.upsertRecoveryRecord({
      order_id: recovery.order_id,
      recovery_status: "expired",
    });
    return {
      ok: false,
      status: 410,
      reason: "expired",
      message: "This recovery link has expired. Please start a fresh checkout from the store.",
    };
  }

  const order = await store.getOrderById(recovery.order_id);
  if (!order) {
    return { ok: false, status: 404, message: "Associated order was not found." };
  }

  if (order.status === "paid") {
    return {
      ok: false,
      status: 409,
      reason: "already_paid",
      message: "This order has already been paid. Sign in or check your confirmation email to access your purchase.",
    };
  }

  if (order.status === "refunded" || order.status === "cancelled") {
    return {
      ok: false,
      status: 400,
      reason: "order_closed",
      message: "This order is no longer active.",
    };
  }

  const items = await store.getOrderItems(order.id);
  const enrichedItems = [];
  for (const item of items) {
    const product = await getProductByIdOrSlugInternal(item.product_slug || item.product_id, {
      productsOverride,
    }).catch(() => null);
    enrichedItems.push({
      productId: item.product_id,
      slug: item.product_slug,
      title: item.product_title,
      unitPricePaise: item.unit_price_paise,
      quantity: item.quantity,
      currency: item.currency,
      coverImageUrl: resolveProductCover(product),
      productType: product?.product_type || "digital_guide",
    });
  }

  return {
    ok: true,
    status: 200,
    recovery: {
      id: recovery.id,
      expiresAt: recovery.token_expires_at,
      failureReason: recovery.failure_reason || null,
    },
    order: {
      id: order.id,
      orderRef: order.order_ref,
      customerEmail: order.customer_email,
      customerName: order.customer_name || "",
      currency: order.currency,
      totalPaise: order.total_paise,
      status: order.status,
      items: enrichedItems,
    },
  };
}

/**
 * Restore original Razorpay checkout for a validated recovery token, or safely fall back
 * to creating a new order with current server-side pricing if the original gateway order
 * cannot be resumed.
 */
export async function initiateRecoveryCheckout({
  rawToken,
  store: storeArg,
  razorpayClient: rzpArg,
  productsOverride,
  now = new Date(),
}) {
  const validated = await validateRecoveryToken({
    rawToken,
    store: storeArg,
    productsOverride,
    now,
  });
  if (!validated.ok) return validated;

  const store = storeArg ?? createSupabaseCommerceStore();
  const order = await store.getOrderById(validated.order.id);
  const items = await store.getOrderItems(order.id);
  const razorpayClient = rzpArg ?? getRazorpayServerClient();

  if (!razorpayClient) {
    return { ok: false, status: 503, message: "Payment gateway is not configured." };
  }

  // Reconcile first to prevent double charging if payment already captured
  if (order.razorpay_order_id && razorpayClient.orders?.fetchPayments) {
    try {
      const recRes = await reconcileConsumerOrder({
        orderRef: order.order_ref,
        store,
        razorpayClient,
      });
      if (recRes?.orderStatus === "paid") {
        await markOrderRecovered({ orderId: order.id, store, now });
        return {
          ok: false,
          status: 409,
          reason: "already_paid",
          message: "Your payment was already captured. No second payment is needed.",
        };
      }
    } catch {
      // Continue below
    }
  }

  // Check if existing Razorpay order can be safely resumed with original order items/prices
  let canResumeOriginal = Boolean(order.razorpay_order_id);
  if (canResumeOriginal && razorpayClient.orders?.fetch) {
    try {
      const rzpOrder = await razorpayClient.orders.fetch(order.razorpay_order_id);
      if (
        !rzpOrder ||
        rzpOrder.status === "paid" ||
        Number(rzpOrder.amount) !== order.total_paise ||
        rzpOrder.currency !== order.currency
      ) {
        canResumeOriginal = false;
      }
    } catch {
      canResumeOriginal = false;
    }
  }

  if (canResumeOriginal) {
    const primaryItem = items[0] || {};
    const combinedTitle =
      items.length === 1
        ? primaryItem.product_title || "SORA Digital Resource"
        : `${primaryItem.product_title || "SORA Digital Resource"} + ${items.length - 1} more`;

    return {
      ok: true,
      status: 200,
      resumedOriginalOrder: true,
      checkout: {
        orderRef: order.order_ref,
        razorpayOrderId: order.razorpay_order_id,
        amountPaise: order.total_paise,
        currency: order.currency,
        publicKeyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID || "",
        productTitle: combinedTitle,
        productSlug: primaryItem.product_slug || "",
        itemCount: items.length,
        customerEmail: order.customer_email,
        customerName: order.customer_name || "",
      },
    };
  }

  // Safe fallback: create a new server-priced order using existing checkout creation logic
  const slugs = items.map((i) => i.product_slug || i.product_id).filter(Boolean);
  const recreated = await createConsumerCheckout({
    productIdentifiers: slugs,
    customerEmail: order.customer_email,
    customerName: order.customer_name || "",
    userId: order.user_id || null,
    store,
    razorpayClient,
    productsOverride,
  });

  if (!recreated.ok) {
    return recreated;
  }

  return {
    ...recreated,
    resumedOriginalOrder: false,
    recreatedWithCurrentPricing: true,
    notice:
      "Your previous gateway session expired, so we prepared a fresh secure checkout with current pricing.",
  };
}
