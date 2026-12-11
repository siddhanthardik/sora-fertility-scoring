import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import { processConsultationWebhookEvent } from "@/lib/care/payment";
import { verifyRazorpayWebhookSignature } from "@/lib/commerce/security";
import { processConsumerWebhookEvent } from "@/lib/commerce/service";
import { processMembershipWebhookEvent } from "@/lib/membership/subscriptions";

export async function POST(request) {
  try {
    // Exact raw HTTP body must be used for HMAC-SHA256 signature verification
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
    const orderEntity = payload.payload?.order?.entity || null;
    const refund = payload.payload?.refund?.entity || null;
    const subscription = payload.payload?.subscription?.entity || null;
    const notes = {
      ...(refund?.notes && typeof refund.notes === "object" ? refund.notes : {}),
      ...(orderEntity?.notes && typeof orderEntity.notes === "object" ? orderEntity.notes : {}),
      ...(payment?.notes && typeof payment.notes === "object" ? payment.notes : {}),
      ...(subscription?.notes && typeof subscription.notes === "object" ? subscription.notes : {}),
    };

    const eventId =
      request.headers.get("x-razorpay-event-id") ||
      `${eventType}:${subscription?.id || payment?.id || orderEntity?.id || refund?.id || Date.now()}`;

    // 1. Razorpay Membership Subscriptions Lifecycle
    if (String(eventType || "").startsWith("subscription.")) {
      const subRes = await processMembershipWebhookEvent({
        eventId,
        eventType,
        subscriptionEntity: subscription,
        paymentEntity: payment,
        supabaseAdmin,
      });
      if (!subRes.ok) {
        return NextResponse.json(
          { success: false, message: subRes.message },
          { status: subRes.status || 400 }
        );
      }
      return NextResponse.json(
        { success: true, duplicate: Boolean(subRes.duplicate) },
        { status: 200 }
      );
    }

    // 1b. Care Booking Consultations (Phase 10) — check before digital-commerce fallback
    let isConsultationRefund = false;
    if (
      notes?.type !== "consultation_booking" &&
      notes?.type !== "consumer_digital_product" &&
      (eventType === "refund.created" || eventType === "payment.refunded") &&
      supabaseAdmin
    ) {
      const refundPayId = refund?.payment_id || payment?.id || null;
      if (refundPayId) {
        const { data: carePay } = await supabaseAdmin
          .from("consultation_payments")
          .select("id")
          .eq("razorpay_payment_id", refundPayId)
          .maybeSingle();
        if (carePay) {
          isConsultationRefund = true;
        }
      }
    }

    if (notes?.type === "consultation_booking" || isConsultationRefund) {
      const paymentOrOrder =
        payment ||
        (orderEntity
          ? {
              order_id: orderEntity.id,
              amount: orderEntity.amount,
              currency: orderEntity.currency,
              notes: orderEntity.notes,
            }
          : null);
      const careRes = await processConsultationWebhookEvent({
        eventId,
        eventType,
        paymentEntity: paymentOrOrder,
        refundEntity: refund,
        supabaseAdmin,
      });

      if (!careRes.ok) {
        return NextResponse.json(
          { success: false, message: careRes.message },
          { status: careRes.status || 400 }
        );
      }

      return NextResponse.json(
        { success: true, duplicate: Boolean(careRes.duplicate) },
        { status: 200 }
      );
    }

    // 2. Consumer Digital Product Commerce (Phase 2 + Phase 17 + Phase 18)
    if (
      notes?.type === "consumer_digital_product" ||
      eventType === "order.paid" ||
      eventType === "payment.failed" ||
      eventType === "refund.created" ||
      eventType === "payment.refunded"
    ) {
      const paymentOrOrder = payment || (orderEntity ? { order_id: orderEntity.id, amount: orderEntity.amount, currency: orderEntity.currency } : null);
      const result = await processConsumerWebhookEvent({
        eventId,
        eventType,
        paymentEntity: paymentOrOrder,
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

    // 3. Preserved Legacy Clinic & Widget Handlers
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
