import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "@/app/lib/superadminAuth";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import {
  assignConsultationServiceToClinician,
  updateClinicianServiceAssignment,
} from "@/lib/care/superadminClinics";

export async function POST(request, context) {
  const auth = await authorizeSuperadminRequest(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  try {
    const params = await context?.params;
    const careClinicId = params?.id || "";
    const body = await request.json();

    const result = await assignConsultationServiceToClinician({
      supabaseAdmin,
      careClinicId,
      clinicianId: body?.clinicianId,
      serviceId: body?.serviceId,
      standardFeePaise: body?.standardFeePaise,
      memberFeePaise: body?.memberFeePaise,
      currency: body?.currency || "INR",
      supportsOnline: body?.supportsOnline,
      supportsInPerson: body?.supportsInPerson,
      durationMinutes: body?.durationMinutes,
      bufferMinutes: body?.bufferMinutes,
      creditEligible: body?.creditEligible,
      actorId: "superadmin",
    });

    if (!result.ok) {
      return NextResponse.json(
        { success: false, unavailable: Boolean(result.unavailable), message: result.message },
        { status: result.status || 400 }
      );
    }

    return NextResponse.json({ success: true, assignment: result.assignment }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error?.message || "Invalid request payload." },
      { status: 400 }
    );
  }
}

export async function PATCH(request, context) {
  const auth = await authorizeSuperadminRequest(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  try {
    const params = await context?.params;
    const careClinicId = params?.id || "";
    const body = await request.json();

    const result = await updateClinicianServiceAssignment({
      supabaseAdmin,
      assignmentId: body?.assignmentId,
      isActive: body?.isActive,
      careClinicId,
      actorId: "superadmin",
    });

    if (!result.ok) {
      return NextResponse.json(
        { success: false, message: result.message },
        { status: result.status || 400 }
      );
    }

    return NextResponse.json({ success: true, assignment: result.assignment }, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error?.message || "Invalid request payload." },
      { status: 400 }
    );
  }
}
