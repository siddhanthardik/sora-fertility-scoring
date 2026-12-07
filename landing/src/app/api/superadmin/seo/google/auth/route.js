import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { authorizeSuperadminRequest } from "../../../../../lib/superadminAuth";
import {
  buildGoogleOAuthUrl,
  createOAuthStateToken,
  getGoogleConnectionStatus,
} from "../../../../../../lib/seo-command/google-auth";

const OAUTH_STATE_COOKIE = "sora_google_oauth_state";

export async function GET(request) {
  const auth = await authorizeSuperadminRequest(request);
  if (!auth.ok) return auth.response;

  const status = getGoogleConnectionStatus();
  if (!status.oauthConfigured) {
    return NextResponse.json(
      {
        success: false,
        status: "disconnected",
        message: "Google OAuth client credentials (GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI) are not configured.",
        missingEnvVars: status.missingEnvVars,
      },
      { status: 400 }
    );
  }

  const cookieStore = await cookies();
  const sessionToken = cookieStore.get("sora_superadmin")?.value || "";
  const state = createOAuthStateToken({ sessionToken, ttlSeconds: 600 });
  const authUrl = buildGoogleOAuthUrl({ state });

  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("mode");

  const response =
    mode === "json"
      ? NextResponse.json({ success: true, authUrl })
      : NextResponse.redirect(authUrl);

  response.cookies.set(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 600,
    path: "/api/superadmin/seo/google",
  });

  return response;
}
