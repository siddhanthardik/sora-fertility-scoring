import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import { requireClinicianContext } from "@/lib/care/clinicianAuth";
import {
  createClinicianBlockedSlot,
  deleteClinicianBlockedSlot,
} from "@/lib/care/clinicianAvailability";

export async function POST(request) {
  const ctx = await requireClinicianContext();
  if (!ctx.ok) return ctx.response;

  try {
    const body = await request.json();
    const result = await createClinicianBlockedSlot({
      supabaseAdmin,
      clinicianId: ctx.clinicianId,
      dateIso: body?.dateIso || body?.date || "",
      startTime: body?.startTime || "00:00",
      endTime: body?.endTime || "23:59",
      reasonType: body?.reasonType || "blocked",
      notes: body?.notes || "",
    });

    if (!result.ok) {
      return NextResponse.json(
        { success: false, message: result.message },
        { status: result.status || 400 }
      );
    }

    return NextResponse.json({ success: true, blockedSlot: result.blockedSlot }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error?.message || "Invalid blocked slot payload." },
      { status: 400 }
    );
  }
}

export async function DELETE(request) {
  const ctx = await requireClinicianContext();
  if (!ctx.ok) return ctx.response;

  const url = new URL(request.url);
  const blockId = url.searchParams.get("id") || "";

  const result = await deleteClinicianBlockedSlot({
    supabaseAdmin,
    clinicianId: ctx.clinicianId,
    blockId,
  });

  if (!result.ok) {
    return NextResponse.json(
      { success: false, message: result.message },
      { status: result.status || 400 }
    );
  }

  return NextResponse.json({ success: true }, { status: 200 });
}
