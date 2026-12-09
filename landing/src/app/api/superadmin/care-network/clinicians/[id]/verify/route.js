import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "@/app/lib/superadminAuth";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import { reviewClinicianVerification } from "@/lib/care/superadminClinicians";

export async function PATCH(request, context) {
  const auth = await authorizeSuperadminRequest(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  try {
    const params = await context?.params;
    const clinicianId = params?.id || "";
    const body = await request.json();

    const result = await reviewClinicianVerification({
      supabaseAdmin,
      clinicianId,
      decision: body?.decision,
      notes: body?.notes || "",
      isPublished: body?.isPublished,
      actorId: "superadmin",
    });

    if (!result.ok) {
      return NextResponse.json(
        { success: false, unavailable: Boolean(result.unavailable), message: result.message },
        { status: result.status || 400 }
      );
    }

    return NextResponse.json({ success: true, clinician: result.clinician }, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error?.message || "Invalid request payload." },
      { status: 400 }
    );
  }
}
