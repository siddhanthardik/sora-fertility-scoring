import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "@/app/lib/superadminAuth";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import {
  createSuperadminClinicianProfile,
  listSuperadminClinicians,
} from "@/lib/care/superadminClinicians";

export async function GET(request) {
  const auth = await authorizeSuperadminRequest(request);
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const filter = url.searchParams.get("filter") || "all";
  const query = url.searchParams.get("q") || "";

  const result = await listSuperadminClinicians({
    supabaseAdmin,
    filter,
    query,
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        success: false,
        unavailable: Boolean(result.unavailable),
        message: result.message,
        clinicians: [],
        categories: result.categories || [],
        careClinics: result.careClinics || [],
      },
      { status: result.status || 500 }
    );
  }

  return NextResponse.json({
    success: true,
    summary: result.summary,
    clinicians: result.clinicians,
    categories: result.categories,
    careClinics: result.careClinics,
  });
}

export async function POST(request) {
  const auth = await authorizeSuperadminRequest(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const result = await createSuperadminClinicianProfile({
      supabaseAdmin,
      input: body,
      actorId: "superadmin",
    });

    if (!result.ok) {
      return NextResponse.json(
        { success: false, unavailable: Boolean(result.unavailable), message: result.message },
        { status: result.status || 400 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        clinician: result.clinician,
        verificationDocument: result.verificationDocument,
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error?.message || "Invalid request payload." },
      { status: 400 }
    );
  }
}
