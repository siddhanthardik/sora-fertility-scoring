import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "@/app/lib/superadminAuth";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import {
  createSuperadminConsultationService,
  listSuperadminConsultationServices,
} from "@/lib/care/superadminServices";

export async function GET(request) {
  const auth = await authorizeSuperadminRequest(request);
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const filter = url.searchParams.get("filter") || "all";
  const query = url.searchParams.get("q") || "";

  const result = await listSuperadminConsultationServices({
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
        services: [],
        categories: result.categories || [],
      },
      { status: result.status || 500 }
    );
  }

  return NextResponse.json({
    success: true,
    services: result.services,
    categories: result.categories,
  });
}

export async function POST(request) {
  const auth = await authorizeSuperadminRequest(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const result = await createSuperadminConsultationService({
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

    return NextResponse.json({ success: true, service: result.service }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error?.message || "Invalid request payload." },
      { status: 400 }
    );
  }
}
