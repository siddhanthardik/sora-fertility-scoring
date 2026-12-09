import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "@/app/lib/superadminAuth";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import {
  createCareNetworkClinicLink,
  listSuperadminCareClinics,
} from "@/lib/care/superadminClinics";

export async function GET(request) {
  const auth = await authorizeSuperadminRequest(request);
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const filter = url.searchParams.get("filter") || "all";
  const query = url.searchParams.get("q") || "";

  const result = await listSuperadminCareClinics({
    supabaseAdmin,
    filter,
    query,
  });

  if (!result.ok) {
    return NextResponse.json(
      { success: false, message: result.message },
      { status: result.status || 500 }
    );
  }

  return NextResponse.json({
    success: true,
    careUnavailable: result.careUnavailable,
    summary: result.summary,
    clinics: result.clinics,
    clinicianCatalog: result.clinicianCatalog || [],
    serviceCatalog: result.serviceCatalog || [],
  });
}

export async function POST(request) {
  const auth = await authorizeSuperadminRequest(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const result = await createCareNetworkClinicLink({
      supabaseAdmin,
      legacyClinicId: body?.legacyClinicId ?? body?.legacy_clinic_id,
      input: body,
      actorId: "superadmin",
    });

    if (!result.ok) {
      return NextResponse.json(
        {
          success: false,
          unavailable: Boolean(result.unavailable),
          message: result.message,
          existingCareClinic: result.existingCareClinic || null,
        },
        { status: result.status || 400 }
      );
    }

    return NextResponse.json({ success: true, careClinic: result.careClinic }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error?.message || "Invalid request payload." },
      { status: 400 }
    );
  }
}
