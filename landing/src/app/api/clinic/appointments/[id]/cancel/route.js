import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { supabaseAdmin } from "../../../../../lib/supabaseClient";
import { getVerifiedClinicId } from "../../../../../../lib/clinic-session";
import { cancelClinicCareBooking } from "../../../../../../lib/care/clinicPortal";

export async function POST(request, context) {
  try {
    const cookieStore = await cookies();
    const clinicId = await getVerifiedClinicId(cookieStore);
    if (!clinicId) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    const params = await context?.params;
    const bookingId = params?.id || "";
    const body = await request.json().catch(() => ({}));

    const result = await cancelClinicCareBooking({
      supabaseAdmin,
      clinicId,
      bookingId,
      reason: body?.reason || "Cancelled by clinic",
    });

    if (!result.ok) {
      return NextResponse.json(
        { success: false, message: result.message },
        { status: result.status || 400 }
      );
    }

    return NextResponse.json({ success: true, booking: result.booking }, { status: 200 });
  } catch (error) {
    console.error("Clinic Cancel Appointment Error:", error);
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
  }
}
