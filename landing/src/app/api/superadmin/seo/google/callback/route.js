import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { authorizeSuperadminRequest } from "../../../../../lib/superadminAuth";
import {
  exchangeOAuthCodeForTokens,
  sanitizeGoogleError,
  verifyOAuthStateToken,
} from "../../../../../../lib/seo-command/google-auth";
import { logSeoAction } from "../../../../../../lib/seo-command/logger";

const OAUTH_STATE_COOKIE = "sora_google_oauth_state";

export async function GET(request) {
  const auth = await authorizeSuperadminRequest(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const oauthError = searchParams.get("error");

  const cookieStore = await cookies();
  const expectedState = cookieStore.get(OAUTH_STATE_COOKIE)?.value || "";
  const sessionToken = cookieStore.get("sora_superadmin")?.value || "";

  if (oauthError) {
    await logSeoAction({
      actionType: "google_oauth_callback",
      module: "google_auth",
      status: "error",
      details: { error: String(oauthError).slice(0, 120) },
    });
    const res = NextResponse.redirect(new URL("/superadmin/seo?tab=settings&oauth=denied", request.url));
    res.cookies.delete({ name: OAUTH_STATE_COOKIE, path: "/api/superadmin/seo/google" });
    return res;
  }

  const verified = verifyOAuthStateToken(state, expectedState, { sessionToken, consumeNonce: true });
  if (!verified.valid) {
    await logSeoAction({
      actionType: "google_oauth_callback",
      module: "google_auth",
      status: "blocked",
      details: { reason: verified.reason },
    });
    const res = NextResponse.json({ success: false, message: verified.reason }, { status: 403 });
    res.cookies.delete({ name: OAUTH_STATE_COOKIE, path: "/api/superadmin/seo/google" });
    return res;
  }

  try {
    const tokens = await exchangeOAuthCodeForTokens({ code });
    // Never expose tokens in logs, URLs, or response bodies.
    await logSeoAction({
      actionType: "google_oauth_callback",
      module: "google_auth",
      status: "success",
      details: {
        hasRefreshToken: Boolean(tokens.refreshToken),
        scopeGranted: Boolean(tokens.scope),
      },
    });
    const res = NextResponse.redirect(
      new URL(
        `/superadmin/seo?tab=settings&oauth=${tokens.refreshToken ? "authorized_needs_env" : "authorized"}`,
        request.url
      )
    );
    res.cookies.delete({ name: OAUTH_STATE_COOKIE, path: "/api/superadmin/seo/google" });
    return res;
  } catch (error) {
    await logSeoAction({
      actionType: "google_oauth_callback",
      module: "google_auth",
      status: "error",
      details: { message: sanitizeGoogleError(error) },
    });
    const res = NextResponse.json(
      { success: false, message: sanitizeGoogleError(error) },
      { status: 502 }
    );
    res.cookies.delete({ name: OAUTH_STATE_COOKIE, path: "/api/superadmin/seo/google" });
    return res;
  }
}
