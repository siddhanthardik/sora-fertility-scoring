import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { supabaseAdmin } from "../../../lib/supabaseClient";
import { getVerifiedClinicId } from "../../../../lib/clinic-session";
import { listClinicCareBookings } from "../../../../lib/care/clinicPortal";

export async function GET(request) {
  try {
    const cookieStore = await cookies();
    const clinicId = await getVerifiedClinicId(cookieStore);
    if (!clinicId) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    const url = new URL(request.url);
    const filter = url.searchParams.get("filter") || "upcoming";

    const result = await listClinicCareBookings({
      supabaseAdmin,
      clinicId,
      filter,
    });

    if (!result.ok) {
      return NextResponse.json(
        {
          success: false,
          unavailable: Boolean(result.unavailable),
          message: result.message,
          bookings: [],
          counts: result.counts || { upcoming: 0, pending: 0, completed: 0, cancelled: 0 },
        },
        { status: result.status || 500 }
      );
    }

    return NextResponse.json({ success: true, ...result }, { status: 200 });
  } catch (error) {
    console.error("Clinic Appointments Error:", error);
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
  }
}
