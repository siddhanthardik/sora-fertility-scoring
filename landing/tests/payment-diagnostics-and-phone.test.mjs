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
  reconcileConsumerOrder,
  recordConsumerPaymentFailure,
  verifyConsumerPayment,
} from "../src/lib/commerce/service.js";
import { processScheduledRecoveries, sendPaymentRecoveryEmail } from "../src/lib/commerce/recovery.js";
import {
  UNAVAILABLE_FAILURE_REASON,
  buildOrderDiagnosticsSummary,
  formatPaymentFailureReason,
  normalizeAndValidatePhone,
} from "../src/lib/commerce/diagnostics.js";
import { isWhatsAppRecoveryConfigured, sendWhatsAppRecoveryMessage } from "../src/lib/commerce/whatsappRecovery.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const landingRoot = path.resolve(__dirname, "..");

function makeProduct(overrides = {}) {
  return {
    id: crypto.randomUUID(),
    slug: "practical-pcos-reversal-handbook",
    title: "Practical PCOS Reversal Handbook",
    short_description: "Evidence-based PCOS guide.",
    description: "Full handbook.",
    category: "PCOS Education",
    product_type: "digital_guide",
    price_paise: 29900,
    compare_at_price_paise: 79900,
    currency: "INR",
    status: "published",
    cover_image_url: "https://example.com/cover.jpg",
    ...overrides,
  };
}

function makeMockResend() {
  const sent = [];
  return {
    sent,
    client: {
      emails: {
        async send(payload) {
          sent.push(payload);
          return { data: { id: `re_msg_${sent.length}` }, error: null };
        },
      },
    },
  };
}

test("10. Mobile number validation (+91 default, international E.164) and checkout prefill contract", async () => {
  // Valid Indian mobile numbers
  const in1 = normalizeAndValidatePhone({ phone: "98765 43210", countryCode: "+91" });
  assert.equal(in1.ok, true);
  assert.equal(in1.e164, "+919876543210");
  assert.equal(in1.countryCode, "+91");

  const in2 = normalizeAndValidatePhone({ phone: "09876543210", countryCode: "+91" });
  assert.equal(in2.ok, true);
  assert.equal(in2.e164, "+919876543210");

  // Invalid Indian mobile numbers
  assert.equal(normalizeAndValidatePhone({ phone: "1234567890", countryCode: "+91" }).ok, false);
  assert.equal(normalizeAndValidatePhone({ phone: "98765", countryCode: "+91" }).ok, false);
  assert.equal(normalizeAndValidatePhone({ phone: "", countryCode: "+91" }).ok, false);

  // Valid international E.164
  const uk = normalizeAndValidatePhone({ phone: "7700900077", countryCode: "+44" });
  assert.equal(uk.ok, true);
  assert.equal(uk.e164, "+447700900077");

  // Verify checkout client prefills Razorpay contact & reports payment.failed to /api/commerce/payment-failed
  const clientSrc = fs.readFileSync(path.join(landingRoot, "src/app/checkout/ClientCheckout.js"), "utf8");
  assert.match(clientSrc, /contact:\s*serverCustomerPhone\s*\|\|\s*validatedPhone\?\.e164/);
  assert.match(clientSrc, /\/api\/commerce\/payment-failed/);
});

test("1 & 2 & 3 & 5 & 6 & 7: Failed card/UPI attempts, retries, eventual ₹299 capture, duplicate/out-of-order webhooks, and recovery suppression", async () => {
  const store = createMemoryCommerceStore();
  const product = makeProduct({ price_paise: 29900 });
  const keySecret = "rzp_test_secret_diag";
  process.env.RAZORPAY_KEY_SECRET = keySecret;

  const rzp = {
    orders: {
      async create(params) {
        return { id: "order_diag_299", amount: params.amount, currency: params.currency };
      },
      async fetchPayments() {
        return { items: [] };
      },
    },
    payments: {
      async fetch(id) {
        if (id === "pay_success_3") {
          return { id, order_id: "order_diag_299", amount: 29900, currency: "INR", status: "captured", method: "upi" };
        }
        return null;
      },
    },
  };

  // Reject invalid phone at checkout API service boundary
  const badCheckout = await createConsumerCheckout({
    productIdentifier: product.slug,
    customerEmail: "ananya@example.com",
    customerName: "Ananya",
    customerPhone: "12345",
    customerPhoneCountryCode: "+91",
    store,
    razorpayClient: rzp,
    productsOverride: [product],
  });
  assert.equal(badCheckout.ok, false);
  assert.equal(badCheckout.status, 400);

  // 1. Valid ₹299 checkout with +91 phone
  const checkout = await createConsumerCheckout({
    productIdentifier: product.slug,
    customerEmail: "ananya@example.com",
    customerName: "Ananya",
    customerPhone: "9876543210",
    customerPhoneCountryCode: "+91",
    phoneConsent: true,
    store,
    razorpayClient: rzp,
    productsOverride: [product],
  });
  assert.equal(checkout.ok, true);
  assert.equal(checkout.checkout.customerPhone, "+919876543210");
  const ord = await store.getOrderByRef(checkout.checkout.orderRef);
  assert.equal(ord.customer_phone, "+919876543210");

  // 2. Attempt #1: Failed card payment via Checkout JS callback
  const fail1 = await recordConsumerPaymentFailure({
    orderRef: ord.order_ref,
    razorpayOrderId: "order_diag_299",
    razorpayPaymentId: "pay_fail_card_1",
    method: "card",
    error: {
      code: "BAD_REQUEST_ERROR",
      description: "Your card was declined by the issuing bank.",
      source: "bank",
      step: "payment_authorization",
      reason: "payment_declined",
    },
    store,
    razorpayClient: rzp,
  });
  assert.equal(fail1.ok, true);
  assert.equal(fail1.payment.attempt_number, 1);
  assert.equal(fail1.payment.error_code, "BAD_REQUEST_ERROR");
  assert.equal(fail1.payment.error_source, "bank");
  assert.equal(fail1.payment.error_step, "payment_authorization");

  // 3 & 5. Attempt #2: Failed UPI attempt via Razorpay payment.failed webhook
  const fail2Wh = await processConsumerWebhookEvent({
    eventId: "evt_fail_upi_2",
    eventType: "payment.failed",
    paymentEntity: {
      id: "pay_fail_upi_2",
      order_id: "order_diag_299",
      amount: 29900,
      currency: "INR",
      method: "upi",
      error_code: "GATEWAY_ERROR",
      error_description: "UPI PIN entry timed out.",
      error_source: "customer",
      error_step: "payment_authentication",
      error_reason: "payment_timed_out",
      created_at: 1765400000,
    },
    store,
  });
  assert.equal(fail2Wh.ok, true);

  // 7. Duplicate webhook delivery is ignored idempotently
  const dupWh = await processConsumerWebhookEvent({
    eventId: "evt_fail_upi_2",
    eventType: "payment.failed",
    paymentEntity: { id: "pay_fail_upi_2", order_id: "order_diag_299" },
    store,
  });
  assert.equal(dupWh.duplicate, true);

  let attempts = await store.getPaymentsByOrderId(ord.id);
  assert.equal(attempts.length, 2);
  assert.equal(attempts[1].attempt_number, 2);
  assert.equal(attempts[1].payment_method, "upi");
  assert.equal(attempts[1].error_step, "payment_authentication");

  // 6. Attempt #3: Customer retries and succeeds
  const sig = crypto.createHmac("sha256", keySecret).update("order_diag_299|pay_success_3").digest("hex");
  const verified = await verifyConsumerPayment({
    orderRef: ord.order_ref,
    razorpayOrderId: "order_diag_299",
    razorpayPaymentId: "pay_success_3",
    razorpaySignature: sig,
    keySecret,
    store,
    razorpayClient: rzp,
    emailSender: async () => {},
  });
  assert.equal(verified.ok, true);

  attempts = await store.getPaymentsByOrderId(ord.id);
  assert.equal(attempts.length, 3);
  assert.equal(attempts[2].attempt_number, 3);
  assert.equal(attempts[2].status, "captured");
  assert.equal(attempts[2].payment_method, "upi");

  // Out-of-order failed webhook arriving AFTER paid must NOT overwrite paid order or captured payment
  await processConsumerWebhookEvent({
    eventId: "evt_late_fail_after_paid",
    eventType: "payment.failed",
    paymentEntity: {
      id: "pay_success_3",
      order_id: "order_diag_299",
      error_code: "LATE_ERR",
      error_description: "Should never overwrite captured",
    },
    store,
  });
  const paidOrder = await store.getOrderByRef(ord.order_ref);
  assert.equal(paidOrder.status, "paid");
  const capturedAfter = await store.getPaymentByRazorpayPaymentId("pay_success_3");
  assert.equal(capturedAfter.status, "captured");

  // 9. Recovery email is suppressed for the paid order
  const { client: resendClient, sent } = makeMockResend();
  const manualRecovery = await sendPaymentRecoveryEmail(ord.id, {
    store,
    resendClient,
    razorpayClient: rzp,
    forceManual: true,
  });
  assert.equal(manualRecovery.ok, false);
  assert.equal(manualRecovery.reason, "already_paid");

  const cronRecovery = await processScheduledRecoveries({
    store,
    resendClient,
    razorpayClient: rzp,
    now: new Date(Date.now() + 60 * 60_000),
  });
  assert.equal(cronRecovery.sent, 0);
  assert.equal(sent.length, 0);

  // Superadmin diagnostics summary classifies as successful with 3 attempts
  const summary = buildOrderDiagnosticsSummary({
    order: paidOrder,
    payments: attempts,
    webhookEvents: [],
    recovery: await store.getRecoveryByOrderId(ord.id),
  });
  assert.equal(summary.classification, "successful");
  assert.equal(summary.attemptCount, 3);
  assert.equal(summary.customerPhone, "+919876543210");
});

test("4 & 8: Abandoned checkout classification, missing webhook + API reconciliation, and unavailable provider reason", async () => {
  const store = createMemoryCommerceStore();
  const product = makeProduct({ price_paise: 29900 });

  // 4. Customer closes Checkout without paying (no payments recorded, created 20m ago)
  const abandoned = await store.createPendingOrder({
    order: {
      order_ref: "SORA-20261211-ABND1",
      customer_email: "abandoned@example.com",
      customer_phone: "+919811112222",
      status: "pending",
      currency: "INR",
      subtotal_paise: 29900,
      total_paise: 29900,
      provider: "razorpay",
      razorpay_order_id: "order_abnd_1",
      created_at: new Date(Date.now() - 20 * 60_000).toISOString(),
    },
    items: [
      { product_id: product.id, product_slug: product.slug, product_title: product.title, unit_price_paise: 29900, quantity: 1, currency: "INR" },
    ],
  });

  const abndDiag = buildOrderDiagnosticsSummary({
    order: abandoned.order,
    payments: [],
    webhookEvents: [],
    recovery: null,
  });
  assert.equal(abndDiag.classification, "abandoned_checkout");
  assert.equal(abndDiag.latestFailureReason, "No payment attempt has been recorded by Razorpay for this order.");
  assert.match(abndDiag.failureReasonExplanation, /abandoned checkout/i);

  // 8. Missing webhook followed by server-side reconciliation (where Razorpay returns a failed payment with no description)
  const rzp = {
    orders: {
      async fetchPayments() {
        return {
          items: [
            {
              id: "pay_reconcile_fail_1",
              order_id: "order_abnd_1",
              amount: 29900,
              currency: "INR",
              status: "failed",
              method: "netbanking",
              error_code: null,
              error_description: null,
              error_source: "bank",
              error_step: "payment_authorization",
              error_reason: null,
              created_at: 1765400100,
            },
          ],
        };
      },
    },
  };

  const recRes = await reconcileConsumerOrder({
    orderRef: abandoned.order.order_ref,
    store,
    razorpayClient: rzp,
  });
  assert.equal(recRes.ok, true);
  assert.equal(recRes.orderStatus, "failed");
  assert.ok(recRes.lastReconciledAt);

  const reconciledOrder = await store.getOrderByRef(abandoned.order.order_ref);
  const attempts = await store.getPaymentsByOrderId(reconciledOrder.id);
  assert.equal(attempts.length, 1);
  assert.equal(attempts[0].verified_via, "api");
  assert.equal(attempts[0].payment_method, "netbanking");
  assert.equal(attempts[0].error_source, "bank");

  // Never invents a reason when Razorpay provided none
  assert.equal(UNAVAILABLE_FAILURE_REASON, "Not provided by Razorpay");
  assert.equal(formatPaymentFailureReason(attempts[0]), UNAVAILABLE_FAILURE_REASON);
  const failedDiag = buildOrderDiagnosticsSummary({
    order: reconciledOrder,
    payments: attempts,
    webhookEvents: [],
    recovery: await store.getRecoveryByOrderId(reconciledOrder.id),
  });
  assert.equal(failedDiag.classification, "failed_payment");
  assert.equal(failedDiag.latestFailureReason, UNAVAILABLE_FAILURE_REASON);

  // WhatsApp recovery remains cleanly unconfigured
  assert.equal(isWhatsAppRecoveryConfigured({}), false);
  const waRes = await sendWhatsAppRecoveryMessage({ phoneE164: "+919811112222", env: {} });
  assert.equal(waRes.ok, false);
  assert.equal(waRes.reason, "whatsapp_not_configured");
});
