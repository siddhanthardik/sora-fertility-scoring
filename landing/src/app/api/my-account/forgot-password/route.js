import { NextResponse } from "next/server";
import {
  getConfiguredSiteUrl,
  getSupabaseAnonClient,
  isValidEmail,
  logAuthTiming,
} from "@/lib/consumer-auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(request) {
  const tStart = Date.now();
  try {
    const body = await request.json().catch(() => null);
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";

    if (!isValidEmail(email)) {
      return NextResponse.json(
        { success: false, message: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const ip = getClientIp(request);
    const rl = checkRateLimit(`auth:forgot:${ip}:${email}`, {
      maxRequests: 4,
      windowMs: 15 * 60 * 1000,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        {
          success: false,
          message: "Too many reset requests. Please wait a few minutes before trying again.",
        },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }

    const anonClient = getSupabaseAnonClient();
    if (!anonClient) {
      return NextResponse.json(
        { success: false, message: "Authentication service is not configured." },
        { status: 503 }
      );
    }

    const redirectTo = `${getConfiguredSiteUrl()}/my-account/reset-password`;
    await anonClient.auth.resetPasswordForEmail(email, { redirectTo }).catch(() => null);

    logAuthTiming("forgot_password", tStart, { ok: true });

    // Neutral non-enumerating response
    return NextResponse.json({
      success: true,
      message:
        "If an account exists for that email address, a password reset link has been sent.",
    });
  } catch {
    return NextResponse.json(
      { success: false, message: "Unable to process password reset request." },
      { status: 500 }
    );
  }
}
