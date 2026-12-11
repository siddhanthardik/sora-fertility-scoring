import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "../../../../../lib/superadminAuth";
import { disconnectGoogleCredential } from "../../../../../../lib/seo-command/google-auth";
import { getSeoSupabaseClient, logSeoAction } from "../../../../../../lib/seo-command/logger";

export async function POST(request) {
  const auth = await authorizeSuperadminRequest(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  const supabase = getSeoSupabaseClient();
  const result = await disconnectGoogleCredential({ supabase });

  if (!result.ok) {
    return NextResponse.json({ success: false, message: result.message }, { status: 500 });
  }

  await logSeoAction({
    actionType: "google_oauth_disconnect",
    module: "google_auth",
    status: "success",
    details: { disconnected: true },
  });

  return NextResponse.json({
    success: true,
    message: "Google OAuth credential disconnected.",
  });
}
