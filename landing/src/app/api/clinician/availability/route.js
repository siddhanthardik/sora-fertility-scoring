import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import { requireClinicianContext } from "@/lib/care/clinicianAuth";
import {
  getClinicianAvailabilityWorkspace,
  saveClinicianWeeklySchedule,
} from "@/lib/care/clinicianAvailability";

export async function GET(request) {
  const ctx = await requireClinicianContext();
  if (!ctx.ok) return ctx.response;

  const url = new URL(request.url);
  const monthIso = url.searchParams.get("month") || "";
  const dateIso = url.searchParams.get("date") || "";

  const result = await getClinicianAvailabilityWorkspace({
    supabaseAdmin,
    clinicianId: ctx.clinicianId,
    monthIso,
    dateIso,
  });

  if (!result.ok) {
    return NextResponse.json(
      { success: false, unavailable: Boolean(result.unavailable), message: result.message },
      { status: result.status || 500 }
    );
  }

  return NextResponse.json({ success: true, ...result }, { status: 200 });
}

export async function PUT(request) {
  const ctx = await requireClinicianContext();
  if (!ctx.ok) return ctx.response;

  try {
    const body = await request.json();
    const result = await saveClinicianWeeklySchedule({
      supabaseAdmin,
      clinicianId: ctx.clinicianId,
      rules: body?.rules || [],
    });

    if (!result.ok) {
      return NextResponse.json(
        { success: false, message: result.message },
        { status: result.status || 400 }
      );
    }

    return NextResponse.json({ success: true, rules: result.rules }, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error?.message || "Invalid schedule payload." },
      { status: 400 }
    );
  }
}
