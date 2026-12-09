import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "@/app/lib/superadminAuth";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import {
  associateClinicianWithCareClinic,
  updateClinicianClinicAssociation,
} from "@/lib/care/superadminClinics";

export async function POST(request, context) {
  const auth = await authorizeSuperadminRequest(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  try {
    const params = await context?.params;
    const careClinicId = params?.id || "";
    const body = await request.json();

    const result = await associateClinicianWithCareClinic({
      supabaseAdmin,
      careClinicId,
      clinicianId: body?.clinicianId,
      roleLabel: body?.roleLabel || "Consultant",
      isPrimary: Boolean(body?.isPrimary),
      actorId: "superadmin",
    });

    if (!result.ok) {
      return NextResponse.json(
        { success: false, unavailable: Boolean(result.unavailable), message: result.message },
        { status: result.status || 400 }
      );
    }

    return NextResponse.json({ success: true, association: result.association }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error?.message || "Invalid request payload." },
      { status: 400 }
    );
  }
}

export async function PATCH(request) {
  const auth = await authorizeSuperadminRequest(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const result = await updateClinicianClinicAssociation({
      supabaseAdmin,
      associationId: body?.associationId,
      isActive: body?.isActive,
      roleLabel: body?.roleLabel,
      actorId: "superadmin",
    });

    if (!result.ok) {
      return NextResponse.json(
        { success: false, message: result.message },
        { status: result.status || 400 }
      );
    }

    return NextResponse.json({ success: true, association: result.association }, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error?.message || "Invalid request payload." },
      { status: 400 }
    );
  }
}
