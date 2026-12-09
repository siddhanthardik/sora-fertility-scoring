import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "@/app/lib/superadminAuth";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import {
  listClinicianAccountStatuses,
  provisionClinicianAccount,
} from "@/lib/care/superadminClinicianAccounts";

function resolveSafeRedirectOrigin(request) {
  const configured = (process.env.NEXT_PUBLIC_SITE_URL || "").trim();
  if (configured) return configured.replace(/\/+$/, "");
  try {
    return new URL(request.url).origin;
  } catch {
    return "https://www.sorafertility.com";
  }
}

export async function GET(request) {
  const auth = await authorizeSuperadminRequest(request);
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const query = url.searchParams.get("q") || "";

  const result = await listClinicianAccountStatuses({
    supabaseAdmin,
    query,
  });

  if (!result.ok) {
    return NextResponse.json(
      { success: false, unavailable: Boolean(result.unavailable), message: result.message, accounts: [] },
      { status: result.status || 500 }
    );
  }

  return NextResponse.json({ success: true, accounts: result.accounts }, { status: 200 });
}

export async function POST(request) {
  const auth = await authorizeSuperadminRequest(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const result = await provisionClinicianAccount({
      supabaseAdmin,
      clinicianId: body?.clinicianId,
      privateEmail: body?.privateEmail,
      redirectOrigin: resolveSafeRedirectOrigin(request),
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
        account: result.account,
        emailDelivered: result.emailDelivered,
        emailError: result.emailError,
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
