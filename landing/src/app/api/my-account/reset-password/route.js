import { NextResponse } from "next/server";
import {
  createConsumerAuthedClient,
  getConsumerSession,
  getSupabaseAnonClient,
  setConsumerSessionCookies,
  validatePasswordStrength,
} from "@/lib/consumer-auth";

export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ success: false, message: "Invalid payload." }, { status: 400 });
    }

    const pwCheck = validatePasswordStrength(body.password);
    if (!pwCheck.ok) {
      return NextResponse.json({ success: false, message: pwCheck.message }, { status: 400 });
    }

    const anonClient = getSupabaseAnonClient();
    if (!anonClient) {
      return NextResponse.json(
        { success: false, message: "Authentication service is not configured." },
        { status: 503 }
      );
    }

    let accessToken = typeof body.accessToken === "string" ? body.accessToken : "";
    let sessionToPersist = null;

    if (!accessToken && typeof body.code === "string" && body.code) {
      const { data, error } = await anonClient.auth.exchangeCodeForSession(body.code);
      if (error || !data?.session?.access_token) {
        return NextResponse.json(
          { success: false, message: "Reset link is invalid or has expired." },
          { status: 401 }
        );
      }
      accessToken = data.session.access_token;
      sessionToPersist = data.session;
    }

    if (!accessToken) {
      const existing = await getConsumerSession();
      accessToken = existing.accessToken || "";
    }

    if (!accessToken) {
      return NextResponse.json(
        { success: false, message: "Missing or expired password reset session." },
        { status: 401 }
      );
    }

    const authed = createConsumerAuthedClient(accessToken);
    if (!authed) {
      return NextResponse.json(
        { success: false, message: "Authentication service is not configured." },
        { status: 503 }
      );
    }

    const { error: updateErr } = await authed.auth.updateUser({
      password: body.password,
    });

    if (updateErr) {
      return NextResponse.json(
        { success: false, message: updateErr.message || "Failed to update password." },
        { status: 400 }
      );
    }

    const response = NextResponse.json({
      success: true,
      message: "Your password has been updated. You can now sign in.",
    });
    if (sessionToPersist) {
      setConsumerSessionCookies(response, sessionToPersist);
    }
    return response;
  } catch (error) {
    console.error("Consumer reset-password error:", error);
    return NextResponse.json(
      { success: false, message: "Unable to reset password." },
      { status: 500 }
    );
  }
}
