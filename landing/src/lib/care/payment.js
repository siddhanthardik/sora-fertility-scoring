import crypto from "node:crypto";
import { verifyRazorpayCheckoutSignature } from "../commerce/security.js";
import { getRazorpayServerClient } from "../commerce/service.js";

/**
 * Server-side Razorpay checkout, order creation & webhook handler for Phase 10 Consultation Bookings.
 * - Never trusts client-supplied user_id, prices, `verifiedVia`, or payment status.
 * - Always passes `p_expected_user_id` from trusted server context to `confirm_consultation_booking_payment`.
 * - Calls `service_role` RPCs on `supabaseAdmin` only (never exposed to browser).
 */

function mapCarePaymentRpcError(rawMessage = "") {
  const msg = String(rawMessage || "");
  if (/booking_ownership_mismatch|payment_user_mismatch/.test(msg)) {
    return { status: 403, message: "You are not authorized to access this booking." };
  }
  if (/booking_not_found|payment_order_record_not_found/.test(msg)) {
    return { status: 404, message: "Consultation booking or payment order not found." };
  }
  if (/duplicate_payment_capture_conflict/.test(msg)) {
    return { status: 409, message: "This booking payment has already been captured." };
  }
  if (/payment_amount_or_currency_mismatch|payment_order_amount_or_currency_mismatch/.test(msg)) {
    return { status: 400, message: "Payment amount or currency does not match booking total." };
  }
  if (/zero_payable_booking_cannot_capture_payment/.test(msg)) {
    return { status: 400, message: "Zero-payable bookings do not require payment capture." };
  }
  if (/booking_not_confirmable_from_status/.test(msg)) {
    return { status: 409, message: "Booking is no longer in a payable state." };
  }
  if (/exclusion_violation_overlapping_slot/.test(msg)) {
    return { status: 409, message: "This consultation slot is no longer available." };
  }
  if (/clinician_not_available|consultation_service_inactive|clinician_service_assignment_inactive/.test(msg)) {
    return { status: 404, message: "Selected clinician or consultation service is unavailable." };
  }
  if (/slot_/.test(msg)) {
    return { status: 400, message: "Selected slot is outside clinician availability or notice rules." };
  }
  if (/stale_or_manipulated_pricing_rejected|pricing_snapshot_mismatch|currency_mismatch/.test(msg)) {
    return { status: 409, message: "Consultation pricing changed. Please refresh and try again." };
  }
  return { status: 400, message: "Unable to process consultation payment request." };
}

function generateCareBookingRef() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const rand = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `SORA-CARE-${datePart}-${rand}`;
}

export async function createConsultationCheckoutOrder({
  authenticatedUserId,
  bookingId = null,
  reservationInput = null,
  idempotencyKey = null,
  razorpayClient = getRazorpayServerClient(),
  supabaseAdmin,
  publicKeyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID || "",
  now = new Date().toISOString(),
}) {
  if (!authenticatedUserId) {
    return { ok: false, status: 401, message: "Authentication required." };
  }
  if (!supabaseAdmin) {
    return { ok: false, status: 503, message: "Database service unavailable." };
  }
  if (!razorpayClient?.orders?.create) {
    return { ok: false, status: 503, message: "Payment gateway is not configured." };
  }

  let booking = null;

  if (bookingId) {
    const { data: existingBooking, error: fetchError } = await supabaseAdmin
      .from("consultation_bookings")
      .select("*")
      .eq("id", bookingId)
      .maybeSingle();

    if (fetchError) {
      return { ok: false, status: 500, message: "Unable to load consultation booking." };
    }
    if (!existingBooking) {
      return { ok: false, status: 404, message: "Consultation booking not found." };
    }
    if (existingBooking.user_id !== authenticatedUserId) {
      return { ok: false, status: 403, message: "You are not authorized to pay for this booking." };
    }
    booking = existingBooking;
  } else if (reservationInput && typeof reservationInput === "object") {
    const reserveKey =
      (typeof idempotencyKey === "string" && idempotencyKey.trim().length >= 8
        ? idempotencyKey.trim()
        : `care-res-${crypto.randomUUID()}`);

    const { data: reservedBooking, error: reserveError } = await supabaseAdmin.rpc(
      "reserve_consultation_slot",
      {
        p_idempotency_key: reserveKey,
        p_booking_ref: generateCareBookingRef(),
        p_user_id: authenticatedUserId,
        p_clinician_id: reservationInput.clinicianId,
        p_service_id: reservationInput.serviceId,
        p_care_clinic_id: reservationInput.careClinicId || null,
        p_consultation_mode: reservationInput.consultationMode,
        p_slot_start_at: reservationInput.slotStartAt,
        p_slot_end_at: reservationInput.slotEndAt,
        p_consumer_timezone: reservationInput.consumerTimezone || "Asia/Kolkata",
        p_tax_rate_bps: Number.isInteger(reservationInput.taxRateBps)
          ? reservationInput.taxRateBps
          : 0,
        p_expected_payable_paise: Number.isInteger(reservationInput.expectedPayablePaise)
          ? reservationInput.expectedPayablePaise
          : null,
        p_expected_currency:
          typeof reservationInput.expectedCurrency === "string"
            ? reservationInput.expectedCurrency
            : null,
        p_patient_reason:
          typeof reservationInput.patientReason === "string"
            ? reservationInput.patientReason.trim().slice(0, 1000) || null
            : null,
        p_patient_questions:
          typeof reservationInput.patientQuestions === "string"
            ? reservationInput.patientQuestions.trim().slice(0, 1000) || null
            : null,
      }
    );

    if (reserveError || !reservedBooking) {
      const mapped = mapCarePaymentRpcError(reserveError?.message);
      return { ok: false, status: mapped.status, message: mapped.message };
    }
    booking = reservedBooking;
  } else {
    return {
      ok: false,
      status: 400,
      message: "Either bookingId or valid slot reservation details are required.",
    };
  }

  if (booking.status === "confirmed" || booking.payment_status === "paid") {
    return { ok: false, status: 409, message: "This consultation booking is already paid." };
  }
  if (booking.status !== "pending_payment") {
    return {
      ok: false,
      status: 409,
      message: "Booking is not awaiting payment.",
    };
  }
  if (
    booking.reservation_expires_at &&
    new Date(booking.reservation_expires_at).getTime() <= new Date(now).getTime()
  ) {
    return {
      ok: false,
      status: 409,
      message: "Booking reservation has expired. Please select a slot again.",
    };
  }
  if (!Number.isInteger(booking.payable_paise) || booking.payable_paise <= 0) {
    return {
      ok: false,
      status: 400,
      message: "Zero-payable consultation bookings must be confirmed via SORA+ credit.",
    };
  }

  // Check existing payment records for this booking to prevent duplicate orders or double payment
  const { data: existingPayments, error: payFetchError } = await supabaseAdmin
    .from("consultation_payments")
    .select("*")
    .eq("booking_id", booking.id)
    .order("created_at", { ascending: false });

  if (payFetchError) {
    return { ok: false, status: 500, message: "Unable to check existing payment status." };
  }

  const capturedPayment = (existingPayments || []).find((p) =>
    ["captured", "refunded", "partially_refunded"].includes(p.status)
  );
  if (capturedPayment) {
    return { ok: false, status: 409, message: "This consultation booking is already paid." };
  }

  const reusableOrder = (existingPayments || []).find(
    (p) =>
      p.status === "created" &&
      p.user_id === authenticatedUserId &&
      p.amount_paise === booking.payable_paise &&
      p.currency === booking.currency &&
      p.razorpay_order_id
  );

  if (reusableOrder) {
    return {
      ok: true,
      status: 200,
      reusedPending: true,
      checkout: {
        bookingId: booking.id,
        bookingRef: booking.booking_ref,
        razorpayOrderId: reusableOrder.razorpay_order_id,
        amountPaise: booking.payable_paise,
        currency: booking.currency,
        publicKeyId,
        reservationExpiresAt: booking.reservation_expires_at,
      },
    };
  }

  // Create Razorpay order with strictly server-calculated amount/currency and zero health PII in notes
  const rzpOrder = await razorpayClient.orders.create({
    amount: booking.payable_paise,
    currency: booking.currency,
    receipt: booking.booking_ref,
    notes: {
      type: "consultation_booking",
      booking_id: booking.id,
      booking_ref: booking.booking_ref,
      user_id: authenticatedUserId,
    },
  });

  if (!rzpOrder?.id) {
    return { ok: false, status: 502, message: "Unable to create Razorpay payment order." };
  }

  const paymentIdempotencyKey =
    typeof idempotencyKey === "string" && idempotencyKey.trim().length >= 8
      ? `pay:${idempotencyKey.trim()}`
      : `pay:${booking.id}:${rzpOrder.id}`;

  const { error: insertPayError } = await supabaseAdmin
    .from("consultation_payments")
    .insert({
      booking_id: booking.id,
      user_id: authenticatedUserId,
      provider: "razorpay",
      idempotency_key: paymentIdempotencyKey,
      razorpay_order_id: rzpOrder.id,
      amount_paise: booking.payable_paise,
      currency: booking.currency,
      status: "created",
    });

  if (insertPayError) {
    return { ok: false, status: 500, message: "Unable to record payment order." };
  }

  return {
    ok: true,
    status: 200,
    reusedPending: false,
    checkout: {
      bookingId: booking.id,
      bookingRef: booking.booking_ref,
      razorpayOrderId: rzpOrder.id,
      amountPaise: booking.payable_paise,
      currency: booking.currency,
      publicKeyId,
      reservationExpiresAt: booking.reservation_expires_at,
    },
  };
}

export async function verifyConsultationCheckoutPayment({
  bookingId,
  authenticatedUserId,
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
  keySecret = process.env.RAZORPAY_KEY_SECRET,
  razorpayClient = getRazorpayServerClient(),
  supabaseAdmin,
  soraFeePaise = 0,
}) {
  if (!authenticatedUserId) {
    return { ok: false, status: 401, message: "Authentication required." };
  }
  if (!supabaseAdmin) {
    return { ok: false, status: 503, message: "Database service unavailable." };
  }
  if (!bookingId || !razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    return { ok: false, status: 400, message: "Missing payment verification fields." };
  }

  const sigValid = verifyRazorpayCheckoutSignature({
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
    keySecret,
  });
  if (!sigValid) {
    return { ok: false, status: 400, message: "Invalid payment signature." };
  }

  if (!razorpayClient?.payments?.fetch) {
    return { ok: false, status: 503, message: "Payment gateway verification client unavailable." };
  }

  const rzpPayment = await razorpayClient.payments.fetch(razorpayPaymentId);
  if (!rzpPayment || rzpPayment.id !== razorpayPaymentId || rzpPayment.order_id !== razorpayOrderId) {
    return { ok: false, status: 400, message: "Payment does not match Razorpay order." };
  }

  if (rzpPayment.status !== "captured") {
    return {
      ok: false,
      status: rzpPayment.status === "authorized" ? 402 : 400,
      message:
        rzpPayment.status === "authorized"
          ? "Payment is authorized and awaiting capture."
          : "Payment was not captured.",
    };
  }

  const { data: booking, error } = await supabaseAdmin.rpc(
    "confirm_consultation_booking_payment",
    {
      p_booking_id: bookingId,
      p_razorpay_order_id: razorpayOrderId,
      p_razorpay_payment_id: razorpayPaymentId,
      p_amount_paise: Number(rzpPayment.amount),
      p_currency: String(rzpPayment.currency || "").toUpperCase(),
      p_verified_via: "signature",
      p_expected_user_id: authenticatedUserId,
      p_raw_summary: {
        status: rzpPayment.status,
        method: rzpPayment.method || null,
      },
      p_sora_fee_paise: soraFeePaise,
    }
  );

  if (error) {
    const mapped = mapCarePaymentRpcError(error.message);
    return { ok: false, status: mapped.status, message: mapped.message };
  }

  return { ok: true, status: 200, booking };
}

/**
 * Processes a pre-verified Razorpay webhook event for `notes.type === "consultation_booking"`.
 * Assumes `verifyRazorpayWebhookSignature` has already passed on the raw HTTP body in `/api/billing/razorpay/webhook`.
 */
export async function processConsultationWebhookEvent({
  eventId,
  eventType,
  paymentEntity,
  refundEntity,
  supabaseAdmin,
  soraFeePaise = 0,
}) {
  if (!supabaseAdmin) {
    return { ok: false, status: 503, message: "Database client unavailable." };
  }
  if (!eventId) {
    return { ok: false, status: 400, message: "Missing webhook event ID." };
  }

  // Deduplicate webhook delivery using existing consumer_webhook_events table
  const { error: dedupError } = await supabaseAdmin
    .from("consumer_webhook_events")
    .insert({
      provider: "razorpay",
      provider_event_id: eventId,
      event_type: eventType,
      razorpay_order_id: paymentEntity?.order_id || null,
      razorpay_payment_id: paymentEntity?.id || refundEntity?.payment_id || null,
      processing_status: "processed",
    });

  if (dedupError) {
    if (dedupError.code === "23505" || /duplicate|unique/i.test(dedupError.message || "")) {
      return { ok: true, status: 200, duplicate: true };
    }
    return { ok: false, status: 500, message: "Failed to record webhook idempotency event." };
  }

  const notes = paymentEntity?.notes || refundEntity?.notes || {};
  const orderId = paymentEntity?.order_id || null;

  // Look up authoritative booking & user_id from server DB (never trust webhook notes blindly)
  let bookingId = notes?.booking_id || null;
  let paymentRow = null;
  if (orderId) {
    const { data: foundPay } = await supabaseAdmin
      .from("consultation_payments")
      .select("id, booking_id, user_id, currency")
      .eq("razorpay_order_id", orderId)
      .maybeSingle();
    if (foundPay) {
      paymentRow = foundPay;
      bookingId = foundPay.booking_id;
    }
  }

  if (eventType === "refund.created" || eventType === "payment.refunded") {
    const targetPaymentId = refundEntity?.payment_id || paymentEntity?.id;
    const { data: payByRzp } = targetPaymentId
      ? await supabaseAdmin
          .from("consultation_payments")
          .select("id, booking_id, currency")
          .eq("razorpay_payment_id", targetPaymentId)
          .maybeSingle()
      : { data: null };

    if (!payByRzp) {
      return { ok: false, status: 404, message: "Payment record not found for refund webhook." };
    }

    const refundAmount = Number(refundEntity?.amount ?? paymentEntity?.amount_refunded ?? 0);
    const { data: refundRow, error } = await supabaseAdmin.rpc("record_consultation_refund", {
      p_booking_id: payByRzp.booking_id,
      p_payment_id: payByRzp.id,
      p_idempotency_key: `wh-refund:${refundEntity?.id || eventId}`,
      p_razorpay_refund_id: refundEntity?.id || null,
      p_amount_paise: refundAmount,
      p_currency: String(refundEntity?.currency || payByRzp.currency || "INR").toUpperCase(),
      p_reason: refundEntity?.notes?.reason || "razorpay_webhook_refund",
      p_policy_outcome: "eligible_window",
      p_initiated_by_actor_type: "webhook",
      p_initiated_by_actor_id: refundEntity?.id || eventId,
      p_status: refundEntity?.status === "failed" ? "failed" : "processed",
      p_raw_summary: { event_type: eventType },
    });
    if (error) {
      const mapped = mapCarePaymentRpcError(error.message);
      return { ok: false, status: mapped.status, message: mapped.message };
    }
    return { ok: true, status: 200, duplicate: false, refund: refundRow };
  }

  if (!bookingId) {
    return { ok: false, status: 404, message: "Consultation booking not found for webhook." };
  }

  if (eventType === "payment.captured" || eventType === "order.paid") {
    if (!paymentEntity?.id || !orderId) {
      return { ok: false, status: 400, message: "Missing payment/order identifiers in webhook." };
    }

    const expectedUserId =
      paymentRow?.user_id ||
      (typeof notes?.user_id === "string" && notes.user_id ? notes.user_id : null);

    if (!expectedUserId) {
      return { ok: false, status: 400, message: "Unable to resolve expected booking owner." };
    }

    const { data: booking, error } = await supabaseAdmin.rpc(
      "confirm_consultation_booking_payment",
      {
        p_booking_id: bookingId,
        p_razorpay_order_id: orderId,
        p_razorpay_payment_id: paymentEntity.id,
        p_amount_paise: Number(paymentEntity.amount),
        p_currency: String(paymentEntity.currency || "").toUpperCase(),
        p_verified_via: "webhook",
        p_expected_user_id: expectedUserId,
        p_raw_summary: {
          event_type: eventType,
          status: paymentEntity.status || "captured",
        },
        p_sora_fee_paise: soraFeePaise,
      }
    );

    if (error) {
      const mapped = mapCarePaymentRpcError(error.message);
      return { ok: false, status: mapped.status, message: mapped.message };
    }
    return { ok: true, status: 200, duplicate: false, booking };
  }

  if (eventType === "payment.failed") {
    if (!orderId) {
      return { ok: false, status: 400, message: "Missing order_id for failed payment webhook." };
    }
    const { data: booking, error } = await supabaseAdmin.rpc(
      "record_failed_consultation_payment",
      {
        p_booking_id: bookingId,
        p_razorpay_order_id: orderId,
        p_failure_reason: paymentEntity?.error_description || "payment_failed",
        p_cancel_reservation: false,
        p_raw_summary: { event_type: eventType },
      }
    );
    if (error) {
      const mapped = mapCarePaymentRpcError(error.message);
      return { ok: false, status: mapped.status, message: mapped.message };
    }
    return { ok: true, status: 200, duplicate: false, booking };
  }

  return { ok: true, status: 200, duplicate: false, ignored: true };
}
