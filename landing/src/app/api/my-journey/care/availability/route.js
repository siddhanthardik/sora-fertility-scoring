import { NextResponse } from "next/server.js";
import { supabaseAdmin } from "../../../../lib/supabaseClient.js";
import {
  getClinicianAvailableSlots,
  getClinicianMonthlyAvailability,
} from "../../../../../lib/care/directory.js";
import { requireConsumerContext } from "../../../../../lib/journey/auth-context.js";

export async function handleCareAvailabilityGet(
  request,
  {
    getConsumerContext = requireConsumerContext,
    adminClient = supabaseAdmin,
    getAvailableSlots = getClinicianAvailableSlots,
    getMonthlyAvailability = getClinicianMonthlyAvailability,
  } = {}
) {
  const ctx = await getConsumerContext();
  if (!ctx.ok) return ctx.response;

  const { searchParams } = new URL(request.url);
  const monthIso = searchParams.get("month") || "";
  const dateIso = searchParams.get("date") || "";

  if (monthIso && !dateIso) {
    const monthly = await getMonthlyAvailability({
      supabaseAdmin: adminClient,
      clinicianId: searchParams.get("clinicianId") || "",
      serviceId: searchParams.get("serviceId") || "",
      consultationMode: searchParams.get("mode") || "online",
      careClinicId: searchParams.get("careClinicId") || null,
      monthIso,
    });

    if (!monthly.ok) {
      return ctx.applyCookies(
        NextResponse.json(
          {
            success: false,
            unavailable: Boolean(monthly.unavailable),
            message: monthly.message,
            availableDates: [],
            days: [],
          },
          { status: monthly.status || 400 }
        )
      );
    }

    return ctx.applyCookies(
      NextResponse.json({
        success: true,
        timezone: monthly.timezone,
        month: monthly.month,
        todayDate: monthly.todayDate,
        durationMinutes: monthly.durationMinutes,
        hasConfiguredRules: Boolean(monthly.hasConfiguredRules),
        availableDates: monthly.availableDates,
        days: monthly.days,
      })
    );
  }

  const result = await getAvailableSlots({
    supabaseAdmin: adminClient,
    clinicianId: searchParams.get("clinicianId") || "",
    serviceId: searchParams.get("serviceId") || "",
    consultationMode: searchParams.get("mode") || "online",
    careClinicId: searchParams.get("careClinicId") || null,
    dateIso,
  });

  if (!result.ok) {
    return ctx.applyCookies(
      NextResponse.json(
        {
          success: false,
          unavailable: Boolean(result.unavailable),
          message: result.message,
          slots: [],
        },
        { status: result.status || 400 }
      )
    );
  }

  return ctx.applyCookies(
    NextResponse.json({
      success: true,
      timezone: result.timezone,
      date: result.date,
      durationMinutes: result.durationMinutes,
      slots: result.slots,
    })
  );
}

export async function GET(request) {
  return handleCareAvailabilityGet(request);
}
