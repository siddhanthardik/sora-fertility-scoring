import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "@/app/lib/superadminAuth";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import {
  initiateClinicianPasswordReset,
  resendClinicianInvitation,
  updateClinicianAccountStatus,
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

export async function POST(request, context) {
  const auth = await authorizeSuperadminRequest(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  try {
    const params = await context?.params;
    const clinicianId = params?.clinicianId || "";
    const body = await request.json().catch(() => ({}));
    const action = String(body?.action || "").trim().toLowerCase();
    const redirectOrigin = resolveSafeRedirectOrigin(request);

    let result;
    if (action === "resend_invite") {
      result = await resendClinicianInvitation({
        supabaseAdmin,
        clinicianId,
        redirectOrigin,
        actorId: "superadmin",
      });
    } else if (action === "reset_password") {
      result = await initiateClinicianPasswordReset({
        supabaseAdmin,
        clinicianId,
        redirectOrigin,
        actorId: "superadmin",
      });
    } else if (action === "suspend" || action === "reactivate") {
      result = await updateClinicianAccountStatus({
        supabaseAdmin,
        clinicianId,
        action,
        actorId: "superadmin",
      });
    } else {
      return NextResponse.json({ success: false, message: "Unsupported clinician account action." }, { status: 400 });
    }

    if (!result.ok) {
      return NextResponse.json({ success: false, message: result.message }, { status: result.status || 400 });
    }

    return NextResponse.json({ success: true, ...result }, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error?.message || "Unable to complete clinician account action." },
      { status: 400 }
    );
  }
}
