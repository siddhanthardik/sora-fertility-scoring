import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import { verifyRazorpayWebhookSignature } from "@/lib/commerce/security";
import { processConsumerWebhookEvent } from "@/lib/commerce/service";

export async function POST(request) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-razorpay-signature");
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;

    if (
      !verifyRazorpayWebhookSignature({
        rawBody,
        signature,
        webhookSecret: secret,
      })
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid webhook signature" },
        { status: 400 }
      );
    }

    const payload = JSON.parse(rawBody);
    const eventType = payload.event;
    const payment = payload.payload?.payment?.entity || null;
    const refund = payload.payload?.refund?.entity || null;
    const notes = payment?.notes || refund?.notes || {};

    // 1. Consumer Digital Product Commerce (Phase 2)
    if (
      notes?.type === "consumer_digital_product" ||
      eventType === "refund.created" ||
      eventType === "payment.refunded"
    ) {
      const eventId =
        request.headers.get("x-razorpay-event-id") ||
        `${eventType}:${payment?.id || refund?.id || Date.now()}`;

      const result = await processConsumerWebhookEvent({
        eventId,
        eventType,
        paymentEntity: payment,
        refundEntity: refund,
      });

      if (!result.ok) {
        return NextResponse.json(
          { success: false, message: result.message },
          { status: result.status || 400 }
        );
      }

      return NextResponse.json(
        { success: true, duplicate: Boolean(result.duplicate) },
        { status: 200 }
      );
    }

    // 2. Preserved Legacy Clinic & Widget Handlers
    if (eventType === "payment.captured" && payment && supabaseAdmin) {
      if (notes && notes.type === "consumer_report") {
        await supabaseAdmin
          .from("assessments")
          .update({ payment_status: "verified" })
          .eq("razorpay_order_id", payment.order_id);
      } else if (notes && notes.clinic_id && notes.plan) {
        await supabaseAdmin
          .from("clinic_registry")
          .update({ plan: notes.plan })
          .eq("clinic_id", notes.clinic_id);
      }
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error("Webhook Error:", error);
    return NextResponse.json(
      { success: false, message: "Internal server error" },
      { status: 500 }
    );
  }
}
