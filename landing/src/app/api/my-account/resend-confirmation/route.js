import { NextResponse } from "next/server";
import {
  getConfiguredSiteUrl,
  getSupabaseAnonClient,
  isValidEmail,
  logAuthTiming,
  sanitizeConsumerRedirectPath,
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
    const rl = checkRateLimit(`auth:resend:${ip}:${email}`, {
      maxRequests: 3,
      windowMs: 10 * 60 * 1000,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        {
          success: false,
          message: "Please wait a few minutes before requesting another confirmation email.",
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

    const safeNext =
      typeof body?.next === "string" && body.next.trim()
        ? sanitizeConsumerRedirectPath(body.next, "/my-journey")
        : null;
    const emailRedirectTo = safeNext
      ? `${getConfiguredSiteUrl()}/my-account/confirm?next=${encodeURIComponent(safeNext)}`
      : `${getConfiguredSiteUrl()}/my-account/confirm`;

    await anonClient.auth
      .resend({
        type: "signup",
        email,
        options: { emailRedirectTo },
      })
      .catch(() => null);

    logAuthTiming("resend_confirmation", tStart, { ok: true });

    // Neutral non-enumerating response
    return NextResponse.json({
      success: true,
      message:
        "If an unconfirmed account exists for that email address, a new confirmation link has been sent.",
    });
  } catch {
    return NextResponse.json(
      { success: false, message: "Unable to resend confirmation email right now." },
      { status: 500 }
    );
  }
}
