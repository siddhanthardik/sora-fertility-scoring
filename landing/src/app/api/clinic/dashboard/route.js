import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { supabaseAdmin } from "../../../lib/supabaseClient";
import { getVerifiedClinicId } from "../../../../lib/clinic-session";
import { getClinicDashboardSummary } from "../../../../lib/care/clinicPortal";

export async function GET() {
  try {
    const cookieStore = await cookies();
    const clinicId = await getVerifiedClinicId(cookieStore);
    if (!clinicId) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    const result = await getClinicDashboardSummary({
      supabaseAdmin,
      clinicId,
    });

    if (!result.ok) {
      return NextResponse.json(
        { success: false, unavailable: Boolean(result.unavailable), message: result.message },
        { status: result.status || 500 }
      );
    }

    return NextResponse.json({ success: true, ...result }, { status: 200 });
  } catch (error) {
    console.error("Clinic Dashboard Error:", error);
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
  }
}
