import { NextResponse } from "next/server.js";
import { supabaseAdmin } from "../../../../../../lib/supabaseClient.js";
import { cancelConsumerCareBooking } from "../../../../../../../lib/care/directory.js";
import { requireConsumerContext } from "../../../../../../../lib/journey/auth-context.js";

export async function handleCareBookingCancelPost(
  request,
  context,
  {
    getConsumerContext = requireConsumerContext,
    adminClient = supabaseAdmin,
    cancelBooking = cancelConsumerCareBooking,
  } = {}
) {
  const ctx = await getConsumerContext();
  if (!ctx.ok) return ctx.response;

  const resolvedParams = await context?.params;
  const bookingId =
    typeof resolvedParams?.id === "string" ? resolvedParams.id.trim() : "";
  const body = await request.json().catch(() => ({}));

  const result = await cancelBooking({
    supabaseAdmin: adminClient,
    authenticatedUserId: ctx.user.id,
    bookingId,
    reason: typeof body?.reason === "string" ? body.reason : "Cancelled by patient",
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
    NextResponse.json({
      success: true,
      booking: result.booking,
    })
  );
}

export async function POST(request, context) {
  return handleCareBookingCancelPost(request, context);
}
