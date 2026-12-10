import { NextResponse } from "next/server";
import {
  createConsumerAuthedClient,
  getConfiguredSiteUrl,
  getConsumerSession,
  isValidEmail,
  setConsumerSessionCookies,
  validatePasswordStrength,
} from "@/lib/consumer-auth";
import { sendAuthSecurityNotification } from "@/lib/email/auth-notifications";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(request) {
  try {
    const session = await getConsumerSession();
    if (!session.user?.id || !session.accessToken) {
      return NextResponse.json(
        { success: false, message: "Authentication required." },
        { status: 401 }
      );
    }

    const ip = getClientIp(request);
    const rl = checkRateLimit(`auth:security:${session.user.id}:${ip}`, {
      maxRequests: 6,
      windowMs: 15 * 60 * 1000,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, message: "Too many security requests. Please wait a few minutes." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }

    const body = await request.json().catch(() => null);
    const action = typeof body?.action === "string" ? body.action.trim() : "";
    const authed = createConsumerAuthedClient(session.accessToken);
    if (!authed) {
      return NextResponse.json(
        { success: false, message: "Authentication service is not configured." },
        { status: 503 }
      );
    }

    if (action === "change_password") {
      if (body.newPassword !== body.confirmPassword) {
        return NextResponse.json(
          { success: false, message: "New passwords do not match." },
          { status: 400 }
        );
      }
      const pwCheck = validatePasswordStrength(body.newPassword);
      if (!pwCheck.ok) {
        return NextResponse.json({ success: false, message: pwCheck.message }, { status: 400 });
      }

      const { error } = await authed.auth.updateUser({ password: body.newPassword });
      if (error) {
        return NextResponse.json(
          { success: false, message: error.message || "Unable to update password." },
          { status: 400 }
        );
      }

      if (session.user.email) {
        sendAuthSecurityNotification({
          type: "password_changed",
          toEmail: session.user.email,
        }).catch(() => null);
      }

      const res = NextResponse.json({
        success: true,
        message: "Your password has been updated successfully.",
      });
      if (session.refreshedSession) {
        setConsumerSessionCookies(res, session.refreshedSession);
      }
      return res;
    }

    if (action === "change_email") {
      const newEmail = typeof body?.newEmail === "string" ? body.newEmail.trim().toLowerCase() : "";
      if (!isValidEmail(newEmail)) {
        return NextResponse.json(
          { success: false, message: "Please enter a valid new email address." },
          { status: 400 }
        );
      }
      if (newEmail === String(session.user.email || "").trim().toLowerCase()) {
        return NextResponse.json(
          { success: false, message: "Please enter a different email address." },
          { status: 400 }
        );
      }

      const emailRedirectTo = `${getConfiguredSiteUrl()}/my-account/confirm?next=${encodeURIComponent(
        "/my-journey/settings"
      )}`;
      const { error } = await authed.auth.updateUser(
        { email: newEmail },
        { emailRedirectTo }
      );
      if (error) {
        return NextResponse.json(
          { success: false, message: error.message || "Unable to request email change." },
          { status: 400 }
        );
      }

      if (session.user.email) {
        sendAuthSecurityNotification({
          type: "email_changed",
          toEmail: session.user.email,
        }).catch(() => null);
      }

      const res = NextResponse.json({
        success: true,
        message:
          "Confirmation email sent. Please confirm the link sent to your new email address to complete the change.",
      });
      if (session.refreshedSession) {
        setConsumerSessionCookies(res, session.refreshedSession);
      }
      return res;
    }

    return NextResponse.json(
      { success: false, message: "Unsupported security action." },
      { status: 400 }
    );
  } catch {
    return NextResponse.json(
      { success: false, message: "Unable to process security request." },
      { status: 500 }
    );
  }
}
