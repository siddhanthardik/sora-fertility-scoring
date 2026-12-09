import { NextResponse } from "next/server.js";
import { supabaseAdmin } from "../../../../lib/supabaseClient.js";
import { createConsultationCheckoutOrder } from "../../../../../lib/care/payment.js";
import { requireConsumerContext } from "../../../../../lib/journey/auth-context.js";

export async function handleConsultationCheckoutPost(
  request,
  {
    getConsumerContext = requireConsumerContext,
    adminClient = supabaseAdmin,
    createCheckoutOrder = createConsultationCheckoutOrder,
    razorpayClient,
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
          { success: false, message: "Invalid checkout request." },
          { status: 400 }
        )
      );
    }

    const bookingId =
      typeof body.bookingId === "string" && body.bookingId.trim()
        ? body.bookingId.trim()
        : null;

    const reservationInput = !bookingId
      ? {
          clinicianId: body.clinicianId,
          serviceId: body.serviceId,
          careClinicId: body.careClinicId || null,
          consultationMode: body.consultationMode,
          slotStartAt: body.slotStartAt,
          slotEndAt: body.slotEndAt,
          consumerTimezone: body.consumerTimezone,
          taxRateBps: body.taxRateBps,
          expectedPayablePaise: body.expectedPayablePaise,
          expectedCurrency: body.expectedCurrency,
          patientReason: body.patientReason,
          patientQuestions: body.patientQuestions,
        }
      : null;

    const result = await createCheckoutOrder({
      authenticatedUserId: ctx.user.id,
      bookingId,
      reservationInput,
      idempotencyKey:
        typeof body.idempotencyKey === "string" ? body.idempotencyKey.trim() : null,
      supabaseAdmin: adminClient,
      ...(razorpayClient ? { razorpayClient } : {}),
    });

    if (!result.ok) {
      return ctx.applyCookies(
        NextResponse.json(
          { success: false, message: result.message },
          { status: result.status || 400 }
        )
      );
    }

    return ctx.applyCookies(
      NextResponse.json(
        {
          success: true,
          reusedPending: Boolean(result.reusedPending),
          checkout: result.checkout,
        },
        { status: 200 }
      )
    );
  } catch (error) {
    console.error("Consultation checkout error:", error);
    return ctx.applyCookies(
      NextResponse.json(
        { success: false, message: "Unable to initiate consultation checkout." },
        { status: 500 }
      )
    );
  }
}

export async function POST(request) {
  return handleConsultationCheckoutPost(request);
}
