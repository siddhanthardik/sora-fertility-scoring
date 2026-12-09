import { NextResponse } from "next/server.js";
import { supabaseAdmin } from "../../../../lib/supabaseClient.js";
import { listConsumerCareBookings } from "../../../../../lib/care/directory.js";
import { requireConsumerContext } from "../../../../../lib/journey/auth-context.js";

export async function handleCareBookingsGet(
  _request,
  {
    getConsumerContext = requireConsumerContext,
    adminClient = supabaseAdmin,
    listBookings = listConsumerCareBookings,
  } = {}
) {
  const ctx = await getConsumerContext();
  if (!ctx.ok) return ctx.response;

  const result = await listBookings({
    supabaseAdmin: adminClient,
    authenticatedUserId: ctx.user.id,
  });

  if (!result.ok) {
    return ctx.applyCookies(
      NextResponse.json(
        {
          success: false,
          unavailable: Boolean(result.unavailable),
          message: result.message,
          bookings: [],
        },
        { status: result.status || 500 }
      )
    );
  }

  return ctx.applyCookies(
    NextResponse.json({
      success: true,
      bookings: result.bookings,
    })
  );
}

export async function GET(request) {
  return handleCareBookingsGet(request);
}
