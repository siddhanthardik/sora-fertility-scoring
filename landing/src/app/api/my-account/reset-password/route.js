import { NextResponse } from "next/server";
import {
  createConsumerAuthedClient,
  getConsumerSession,
  getSupabaseAnonClient,
  logAuthTiming,
  setConsumerSessionCookies,
  validatePasswordStrength,
} from "@/lib/consumer-auth";
import { sendAuthSecurityNotification } from "@/lib/email/auth-notifications";

export async function POST(request) {
  const tStart = Date.now();
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ success: false, message: "Invalid payload." }, { status: 400 });
    }

    if (
      typeof body.confirmPassword === "string" &&
      body.password !== body.confirmPassword
    ) {
      return NextResponse.json(
        { success: false, message: "Passwords do not match." },
        { status: 400 }
      );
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

    let accessToken = typeof body.accessToken === "string" ? body.accessToken.trim() : "";
    let sessionToPersist = null;
    let userEmail = "";

    if (!accessToken && typeof body.code === "string" && body.code.trim()) {
      const { data, error } = await anonClient.auth.exchangeCodeForSession(body.code.trim());
      if (error || !data?.session?.access_token) {
        logAuthTiming("reset_password_exchange", tStart, { ok: false, method: "code" });
        return NextResponse.json(
          { success: false, message: "This recovery link is invalid or has expired." },
          { status: 401 }
        );
      }
      accessToken = data.session.access_token;
      sessionToPersist = data.session;
      userEmail = data.user?.email || "";
    } else if (!accessToken && typeof body.tokenHash === "string" && body.tokenHash.trim()) {
      const { data, error } = await anonClient.auth.verifyOtp({
        token_hash: body.tokenHash.trim(),
        type: "recovery",
      });
      if (error || !data?.session?.access_token) {
        logAuthTiming("reset_password_exchange", tStart, { ok: false, method: "token_hash" });
        return NextResponse.json(
          { success: false, message: "This recovery link is invalid or has expired." },
          { status: 401 }
        );
      }
      accessToken = data.session.access_token;
      sessionToPersist = data.session;
      userEmail = data.user?.email || "";
    }

    if (!accessToken) {
      const existing = await getConsumerSession();
      accessToken = existing.accessToken || "";
      userEmail = existing.user?.email || "";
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

    const { data: updateData, error: updateErr } = await authed.auth.updateUser({
      password: body.password,
    });

    if (updateErr) {
      return NextResponse.json(
        { success: false, message: updateErr.message || "Failed to update password." },
        { status: 400 }
      );
    }

    const recipientEmail = updateData?.user?.email || userEmail;
    if (recipientEmail) {
      sendAuthSecurityNotification({
        type: "password_changed",
        toEmail: recipientEmail,
      }).catch(() => null);
    }

    logAuthTiming("reset_password_total", tStart, { ok: true });

    const response = NextResponse.json({
      success: true,
      message: "Your password has been updated. You can now sign in.",
    });
    if (sessionToPersist) {
      setConsumerSessionCookies(response, sessionToPersist);
    }
    return response;
  } catch {
    return NextResponse.json(
      { success: false, message: "Unable to reset password." },
      { status: 500 }
    );
  }
}
