import { NextResponse } from "next/server";
import { recordConsumerPaymentFailure } from "@/lib/commerce/service";

/**
 * Records Razorpay Checkout JS `payment.failed` callback diagnostics server-side
 * so failure reasons and attempt history are captured immediately even if the
 * Razorpay webhook is delayed or missed.
 */
export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { success: false, message: "Invalid payment failure payload." },
        { status: 400 }
      );
    }

    const result = await recordConsumerPaymentFailure({
      orderRef: body.orderRef,
      razorpayOrderId: body.razorpay_order_id || body.razorpayOrderId,
      razorpayPaymentId: body.razorpay_payment_id || body.razorpayPaymentId,
      method: body.method || null,
      error: body.error && typeof body.error === "object" ? body.error : null,
    });

    if (!result.ok) {
      return NextResponse.json(
        { success: false, message: result.message },
        { status: result.status || 400 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        ignored: Boolean(result.ignored),
      },
      { status: 200 }
    );
  } catch (err) {
    console.error("Consumer payment failure recording error:", err?.message || "unknown");
    return NextResponse.json(
      { success: false, message: "Unable to record payment failure." },
      { status: 500 }
    );
  }
}
