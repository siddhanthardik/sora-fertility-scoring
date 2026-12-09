import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { supabaseAdmin } from "../../../lib/supabaseClient";
import { getVerifiedClinicId } from "../../../../lib/clinic-session";
import {
  getClinicClinicianAvailabilityPreview,
  listClinicClinicians,
  toggleClinicClinicianAssociation,
} from "../../../../lib/care/clinicPortal";

export async function GET(request) {
  try {
    const cookieStore = await cookies();
    const clinicId = await getVerifiedClinicId(cookieStore);
    if (!clinicId) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    const url = new URL(request.url);
    const clinicianId = url.searchParams.get("clinicianId");
    const serviceId = url.searchParams.get("serviceId");
    const date = url.searchParams.get("date");
    const mode = url.searchParams.get("mode") || "in_person";

    if (clinicianId && serviceId && date) {
      const slotsResult = await getClinicClinicianAvailabilityPreview({
        supabaseAdmin,
        clinicId,
        clinicianId,
        serviceId,
        date,
        mode,
      });
      if (!slotsResult.ok) {
        return NextResponse.json(
          { success: false, unavailable: Boolean(slotsResult.unavailable), message: slotsResult.message, slots: [] },
          { status: slotsResult.status || 400 }
        );
      }
      return NextResponse.json({ success: true, ...slotsResult }, { status: 200 });
    }

    const result = await listClinicClinicians({
      supabaseAdmin,
      clinicId,
    });

    if (!result.ok) {
      return NextResponse.json(
        { success: false, unavailable: Boolean(result.unavailable), message: result.message, clinicians: [] },
        { status: result.status || 500 }
      );
    }

    return NextResponse.json({ success: true, ...result }, { status: 200 });
  } catch (error) {
    console.error("Clinic Clinicians Error:", error);
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const cookieStore = await cookies();
    const clinicId = await getVerifiedClinicId(cookieStore);
    if (!clinicId) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const result = await toggleClinicClinicianAssociation({
      supabaseAdmin,
      clinicId,
      associationId: body?.associationId,
      isActive: body?.isActive,
    });

    if (!result.ok) {
      return NextResponse.json(
        { success: false, message: result.message },
        { status: result.status || 400 }
      );
    }

    return NextResponse.json({ success: true, association: result.association }, { status: 200 });
  } catch (error) {
    console.error("Clinic Clinicians Update Error:", error);
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
  }
}
