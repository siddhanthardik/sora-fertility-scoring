import { describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { NextResponse } from "next/server.js";

import {
  handleConsultationCheckoutPost,
} from "../src/app/api/my-journey/care/checkout/route.js";
import {
  handleConsultationVerifyPost,
} from "../src/app/api/my-journey/care/verify/route.js";
import {
  createConsultationCheckoutOrder,
  processConsultationWebhookEvent,
  verifyConsultationCheckoutPayment,
} from "../src/lib/care/payment.js";
import { verifyRazorpayWebhookSignature } from "../src/lib/commerce/security.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LANDING_ROOT = path.resolve(__dirname, "..");

const sql = fs.readFileSync(
  path.join(LANDING_ROOT, "supabase", "phase10_care_booking_network.sql"),
  "utf8"
);
const webhookRouteSrc = fs.readFileSync(
  path.join(LANDING_ROOT, "src", "app", "api", "billing", "razorpay", "webhook", "route.js"),
  "utf8"
);

function signHmac(secret, payload) {
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}

function makeJsonRequest(body) {
  return new Request("https://www.sorafertility.com/api/my-journey/care/test", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function authedCtx(userId = "user-123") {
  let cookiesApplied = false;
  return {
    get cookiesApplied() {
      return cookiesApplied;
    },
    ctx: async () => ({
      ok: true,
      user: { id: userId, email: `${userId}@example.com` },
      client: {},
      applyCookies: (res) => {
        cookiesApplied = true;
        return res;
      },
    }),
  };
}

function unauthedCtx() {
  return async () => ({
    ok: false,
    response: NextResponse.json(
      { success: false, message: "Authentication required." },
      { status: 401 }
    ),
  });
}

function createMockSupabaseAdmin({
  bookingRow = {
    id: "bk-100",
    booking_ref: "SORA-CARE-20261209-ABCD",
    user_id: "user-123",
    status: "pending_payment",
    payment_status: "pending",
    payable_paise: 150000,
    currency: "INR",
    reservation_expires_at: new Date(Date.now() + 900_000).toISOString(),
  },
  existingPayments = [],
  paymentRow = { id: "pay-row-1", booking_id: "bk-100", user_id: "user-123", currency: "INR" },
  rpcHandler = null,
} = {}) {
  const seenEvents = new Set();
  const rpcCalls = [];
  const insertedPayments = [];

  return {
    rpcCalls,
    insertedPayments,
    from(table) {
      if (table === "consultation_bookings") {
        return {
          select() {
            return {
              eq() {
                return {
                  maybeSingle: async () => ({ data: bookingRow, error: null }),
                };
              },
            };
          },
        };
      }
      if (table === "consultation_payments") {
        return {
          select() {
            return {
              eq() {
                return {
                  order: async () => ({ data: existingPayments, error: null }),
                  maybeSingle: async () => ({ data: paymentRow, error: null }),
                };
              },
            };
          },
          insert: async (row) => {
            insertedPayments.push(row);
            return { error: null };
          },
        };
      }
      if (table === "consumer_webhook_events") {
        return {
          insert: async (row) => {
            if (seenEvents.has(row.provider_event_id)) {
              return { error: { code: "23505", message: "duplicate key value violates unique constraint" } };
            }
            seenEvents.add(row.provider_event_id);
            return { error: null };
          },
        };
      }
      throw new Error(`Unexpected table query in mock: ${table}`);
    },
    rpc: async (fnName, params) => {
      rpcCalls.push({ fnName, params });
      if (rpcHandler) {
        return rpcHandler(fnName, params);
      }
      return {
        data: {
          id: "bk-100",
          booking_ref: "SORA-CARE-20261209-ABCD",
          status: "confirmed",
          payment_status: "paid",
          confirmed_at: "2026-12-09T09:00:00.000Z",
        },
        error: null,
      };
    },
  };
}

describe("Phase 10 Consumer Care Booking Checkout & Verification APIs", () => {
  const KEY_SECRET = "rzp_test_secret_987654";
  const WH_SECRET = "whsec_test_secret_987654";

  it("rejects unauthenticated checkout and verification requests with 401", async () => {
    const resCheckout = await handleConsultationCheckoutPost(
      makeJsonRequest({ bookingId: "bk-100" }),
      { getConsumerContext: unauthedCtx() }
    );
    assert.equal(resCheckout.status, 401);

    const resVerify = await handleConsultationVerifyPost(
      makeJsonRequest({ bookingId: "bk-100", razorpay_order_id: "o", razorpay_payment_id: "p", razorpay_signature: "s" }),
      { getConsumerContext: unauthedCtx() }
    );
    assert.equal(resVerify.status, 401);
  });

  it("creates authenticated checkout order for owned booking, ignores spoofed userId, and prevents duplicate Razorpay orders", async () => {
    const auth = authedCtx("user-123");
    const supabaseAdmin = createMockSupabaseAdmin();
    let createdOrders = 0;

    const rzpMock = {
      orders: {
        create: async (opts) => {
          createdOrders += 1;
          assert.equal(opts.amount, 150000);
          assert.equal(opts.currency, "INR");
          assert.equal(opts.notes.type, "consultation_booking");
          assert.equal(opts.notes.user_id, "user-123");
          return { id: "order_rzp_new_1" };
        },
      },
    };

    const res = await handleConsultationCheckoutPost(
      makeJsonRequest({
        bookingId: "bk-100",
        userId: "attacker-user", // must be ignored
        payablePaise: 1, // must be ignored
      }),
      {
        getConsumerContext: auth.ctx,
        adminClient: supabaseAdmin,
        razorpayClient: rzpMock,
      }
    );

    assert.equal(res.status, 200);
    assert.equal(auth.cookiesApplied, true);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.equal(json.reusedPending, false);
    assert.equal(json.checkout.razorpayOrderId, "order_rzp_new_1");
    assert.equal(json.checkout.amountPaise, 150000);
    assert.equal(createdOrders, 1);
    assert.equal(supabaseAdmin.insertedPayments[0].user_id, "user-123");

    // Reusing pending order must NOT create a second Razorpay order
    const supabaseReuse = createMockSupabaseAdmin({
      existingPayments: [
        {
          id: "pay-existing",
          booking_id: "bk-100",
          user_id: "user-123",
          status: "created",
          amount_paise: 150000,
          currency: "INR",
          razorpay_order_id: "order_rzp_existing",
        },
      ],
    });
    const reusedRes = await createConsultationCheckoutOrder({
      authenticatedUserId: "user-123",
      bookingId: "bk-100",
      supabaseAdmin: supabaseReuse,
      razorpayClient: {
        orders: {
          create: async () => {
            throw new Error("Should not create duplicate order");
          },
        },
      },
    });
    assert.equal(reusedRes.ok, true);
    assert.equal(reusedRes.reusedPending, true);
    assert.equal(reusedRes.checkout.razorpayOrderId, "order_rzp_existing");
  });

  it("rejects user attempting to pay for another user's booking with 403", async () => {
    const auth = authedCtx("attacker-999");
    const supabaseAdmin = createMockSupabaseAdmin({
      bookingRow: {
        id: "bk-100",
        user_id: "victim-123",
        status: "pending_payment",
        payment_status: "pending",
        payable_paise: 150000,
        currency: "INR",
      },
    });

    const checkoutRes = await handleConsultationCheckoutPost(
      makeJsonRequest({ bookingId: "bk-100" }),
      {
        getConsumerContext: auth.ctx,
        adminClient: supabaseAdmin,
        razorpayClient: { orders: { create: async () => ({ id: "o" }) } },
      }
    );
    assert.equal(checkoutRes.status, 403);

    // Also on verify endpoint: p_expected_user_id = 'attacker-999' triggers RPC ownership rejection
    const validSig = signHmac(KEY_SECRET, "order_rzp_1|pay_rzp_1");
    const supabaseVerify = createMockSupabaseAdmin({
      rpcHandler: (fnName, params) => {
        assert.equal(fnName, "confirm_consultation_booking_payment");
        assert.equal(params.p_expected_user_id, "attacker-999");
        return { data: null, error: { message: "booking_ownership_mismatch" } };
      },
    });
    const verifyRes = await handleConsultationVerifyPost(
      makeJsonRequest({
        bookingId: "bk-100",
        razorpay_order_id: "order_rzp_1",
        razorpay_payment_id: "pay_rzp_1",
        razorpay_signature: validSig,
      }),
      {
        getConsumerContext: auth.ctx,
        adminClient: supabaseVerify,
        keySecret: KEY_SECRET,
        razorpayClient: {
          payments: {
            fetch: async () => ({
              id: "pay_rzp_1",
              order_id: "order_rzp_1",
              status: "captured",
              amount: 150000,
              currency: "INR",
            }),
          },
        },
      }
    );
    assert.equal(verifyRes.status, 403);
    const body = await verifyRes.json();
    assert.doesNotMatch(body.message, /booking_ownership_mismatch/);
  });

  it("verifies valid checkout payment via route, passes p_expected_user_id & hardcoded p_verified_via='signature'", async () => {
    const auth = authedCtx("user-123");
    const supabaseAdmin = createMockSupabaseAdmin();
    const validSig = signHmac(KEY_SECRET, "order_rzp_1|pay_rzp_1");

    const res = await handleConsultationVerifyPost(
      makeJsonRequest({
        bookingId: "bk-100",
        userId: "spoofed-user",
        verifiedVia: "browser_fake",
        razorpay_order_id: "order_rzp_1",
        razorpay_payment_id: "pay_rzp_1",
        razorpay_signature: validSig,
      }),
      {
        getConsumerContext: auth.ctx,
        adminClient: supabaseAdmin,
        keySecret: KEY_SECRET,
        razorpayClient: {
          payments: {
            fetch: async () => ({
              id: "pay_rzp_1",
              order_id: "order_rzp_1",
              status: "captured",
              amount: 150000,
              currency: "INR",
              method: "upi",
            }),
          },
        },
      }
    );

    assert.equal(res.status, 200);
    assert.equal(auth.cookiesApplied, true);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.equal(json.booking.status, "confirmed");
    assert.equal(supabaseAdmin.rpcCalls.length, 1);
    assert.equal(supabaseAdmin.rpcCalls[0].params.p_expected_user_id, "user-123");
    assert.equal(supabaseAdmin.rpcCalls[0].params.p_verified_via, "signature");
  });

  it("rejects invalid signature, uncaptured payment, amount/currency mismatch, and duplicate payment capture", async () => {
    const auth = authedCtx("user-123");
    const validSig = signHmac(KEY_SECRET, "order_rzp_1|pay_rzp_1");

    // Invalid signature
    const sBad = createMockSupabaseAdmin();
    const badRes = await handleConsultationVerifyPost(
      makeJsonRequest({
        bookingId: "bk-100",
        razorpay_order_id: "order_rzp_1",
        razorpay_payment_id: "pay_rzp_1",
        razorpay_signature: "bad_sig",
      }),
      { getConsumerContext: auth.ctx, adminClient: sBad, keySecret: KEY_SECRET }
    );
    assert.equal(badRes.status, 400);
    assert.equal(sBad.rpcCalls.length, 0);

    // Authorized (not captured)
    const authOnlyRes = await handleConsultationVerifyPost(
      makeJsonRequest({
        bookingId: "bk-100",
        razorpay_order_id: "order_rzp_1",
        razorpay_payment_id: "pay_rzp_1",
        razorpay_signature: validSig,
      }),
      {
        getConsumerContext: auth.ctx,
        adminClient: createMockSupabaseAdmin(),
        keySecret: KEY_SECRET,
        razorpayClient: {
          payments: {
            fetch: async () => ({
              id: "pay_rzp_1",
              order_id: "order_rzp_1",
              status: "authorized",
              amount: 150000,
              currency: "INR",
            }),
          },
        },
      }
    );
    assert.equal(authOnlyRes.status, 402);

    // Amount/currency mismatch returned by RPC
    const mismatchRes = await verifyConsultationCheckoutPayment({
      bookingId: "bk-100",
      authenticatedUserId: "user-123",
      razorpayOrderId: "order_rzp_1",
      razorpayPaymentId: "pay_rzp_1",
      razorpaySignature: validSig,
      keySecret: KEY_SECRET,
      razorpayClient: {
        payments: {
          fetch: async () => ({
            id: "pay_rzp_1",
            order_id: "order_rzp_1",
            status: "captured",
            amount: 100,
            currency: "USD",
          }),
        },
      },
      supabaseAdmin: createMockSupabaseAdmin({
        rpcHandler: () => ({
          data: null,
          error: { message: "payment_amount_or_currency_mismatch" },
        }),
      }),
    });
    assert.equal(mismatchRes.ok, false);
    assert.equal(mismatchRes.status, 400);

    // Duplicate capture conflict returned by RPC
    const dupRes = await verifyConsultationCheckoutPayment({
      bookingId: "bk-100",
      authenticatedUserId: "user-123",
      razorpayOrderId: "order_rzp_1",
      razorpayPaymentId: "pay_rzp_1",
      razorpaySignature: validSig,
      keySecret: KEY_SECRET,
      razorpayClient: {
        payments: {
          fetch: async () => ({
            id: "pay_rzp_1",
            order_id: "order_rzp_1",
            status: "captured",
            amount: 150000,
            currency: "INR",
          }),
        },
      },
      supabaseAdmin: createMockSupabaseAdmin({
        rpcHandler: () => ({
          data: null,
          error: { message: "duplicate_payment_capture_conflict" },
        }),
      }),
    });
    assert.equal(dupRes.ok, false);
    assert.equal(dupRes.status, 409);
  });

  it("processes consultation_booking webhooks idempotently, passes p_verified_via='webhook', and handles out-of-order/refund events", async () => {
    const supabaseAdmin = createMockSupabaseAdmin();
    const rawBody = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_wh_1",
            order_id: "order_rzp_1",
            amount: 150000,
            currency: "INR",
            status: "captured",
            notes: { type: "consultation_booking", booking_id: "bk-100", user_id: "user-123" },
          },
        },
      },
    });
    const sig = signHmac(WH_SECRET, rawBody);
    assert.equal(verifyRazorpayWebhookSignature({ rawBody, signature: sig, webhookSecret: WH_SECRET }), true);

    const first = await processConsultationWebhookEvent({
      eventId: "evt_care_1",
      eventType: "payment.captured",
      paymentEntity: JSON.parse(rawBody).payload.payment.entity,
      supabaseAdmin,
    });
    assert.equal(first.ok, true);
    assert.equal(first.duplicate, false);
    assert.equal(supabaseAdmin.rpcCalls[0].fnName, "confirm_consultation_booking_payment");
    assert.equal(supabaseAdmin.rpcCalls[0].params.p_verified_via, "webhook");
    assert.equal(supabaseAdmin.rpcCalls[0].params.p_expected_user_id, "user-123");

    const dup = await processConsultationWebhookEvent({
      eventId: "evt_care_1",
      eventType: "payment.captured",
      paymentEntity: JSON.parse(rawBody).payload.payment.entity,
      supabaseAdmin,
    });
    assert.equal(dup.ok, true);
    assert.equal(dup.duplicate, true);
    assert.equal(supabaseAdmin.rpcCalls.length, 1);

    // Out-of-order payment.failed webhook routes to record_failed_consultation_payment
    const failed = await processConsultationWebhookEvent({
      eventId: "evt_care_fail_1",
      eventType: "payment.failed",
      paymentEntity: {
        id: "pay_wh_fail",
        order_id: "order_rzp_1",
        error_description: "insufficient_funds",
        notes: { type: "consultation_booking", booking_id: "bk-100" },
      },
      supabaseAdmin,
    });
    assert.equal(failed.ok, true);
    assert.equal(supabaseAdmin.rpcCalls[1].fnName, "record_failed_consultation_payment");
    assert.equal(supabaseAdmin.rpcCalls[1].params.p_cancel_reservation, false);

    // Refund webhook routes to record_consultation_refund
    const refunded = await processConsultationWebhookEvent({
      eventId: "evt_care_ref_1",
      eventType: "payment.refunded",
      paymentEntity: { id: "pay_wh_1", amount_refunded: 150000, currency: "INR" },
      refundEntity: { id: "rfnd_wh_1", payment_id: "pay_wh_1", amount: 150000, currency: "INR", status: "processed" },
      supabaseAdmin,
    });
    assert.equal(refunded.ok, true);
    assert.equal(supabaseAdmin.rpcCalls[2].fnName, "record_consultation_refund");
    assert.equal(supabaseAdmin.rpcCalls[2].params.p_razorpay_refund_id, "rfnd_wh_1");
  });

  it("wires consultation_booking in /api/billing/razorpay/webhook before digital-commerce fallback and enforces TIME(0) in SQL", () => {
    const careIdx = webhookRouteSrc.indexOf('notes?.type === "consultation_booking"');
    const commerceIdx = webhookRouteSrc.indexOf('notes?.type === "consumer_digital_product"');
    assert.ok(careIdx > 0);
    assert.ok(commerceIdx > careIdx);
    assert.match(webhookRouteSrc, /verifyRazorpayWebhookSignature\(\{/);
    assert.match(webhookRouteSrc, /request\.text\(\)/);
    assert.match(sql, /start_time\s+TIME\(0\)\s+NOT\s+NULL/);
    assert.match(sql, /end_time\s+TIME\(0\)\s+NOT\s+NULL/);
  });
});
