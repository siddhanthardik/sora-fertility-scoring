import { NextResponse } from "next/server.js";
import { supabaseAdmin } from "../../../../lib/supabaseClient.js";
import { verifyConsultationCheckoutPayment } from "../../../../../lib/care/payment.js";
import { requireConsumerContext } from "../../../../../lib/journey/auth-context.js";

export async function handleConsultationVerifyPost(
  request,
  {
    getConsumerContext = requireConsumerContext,
    adminClient = supabaseAdmin,
    verifyCheckoutPayment = verifyConsultationCheckoutPayment,
    razorpayClient,
    keySecret,
  } = {}
) {
  const ctx = await getConsumerContext();
  if (!ctx.ok) {
    return ctx.response;
  }

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return ctx.applyCookies(
        NextResponse.json(
          { success: false, message: "Invalid payment verification payload." },
          { status: 400 }
        )
      );
    }

    const bookingId =
      typeof body.bookingId === "string" && body.bookingId.trim()
        ? body.bookingId.trim()
        : "";
    const razorpayOrderId =
      typeof (body.razorpay_order_id ?? body.razorpayOrderId) === "string"
        ? String(body.razorpay_order_id ?? body.razorpayOrderId).trim()
        : "";
    const razorpayPaymentId =
      typeof (body.razorpay_payment_id ?? body.razorpayPaymentId) === "string"
        ? String(body.razorpay_payment_id ?? body.razorpayPaymentId).trim()
        : "";
    const razorpaySignature =
      typeof (body.razorpay_signature ?? body.razorpaySignature) === "string"
        ? String(body.razorpay_signature ?? body.razorpaySignature).trim()
        : "";

    const result = await verifyCheckoutPayment({
      bookingId,
      authenticatedUserId: ctx.user.id,
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
      supabaseAdmin: adminClient,
      ...(razorpayClient ? { razorpayClient } : {}),
      ...(keySecret ? { keySecret } : {}),
    });

    if (!result.ok) {
      return ctx.applyCookies(
        NextResponse.json(
          { success: false, message: result.message },
          { status: result.status || 400 }
        )
      );
    }

    const b = result.booking || {};
    return ctx.applyCookies(
      NextResponse.json(
        {
          success: true,
          booking: {
            id: b.id || bookingId,
            bookingRef: b.booking_ref || null,
            status: b.status || "confirmed",
            paymentStatus: b.payment_status || "paid",
            confirmedAt: b.confirmed_at || null,
          },
        },
        { status: 200 }
      )
    );
  } catch (error) {
    console.error("Consultation payment verification error:", error);
    return ctx.applyCookies(
      NextResponse.json(
        { success: false, message: "Payment verification failed." },
        { status: 500 }
      )
    );
  }
}

export async function POST(request) {
  return handleConsultationVerifyPost(request);
}
