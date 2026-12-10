import { NextResponse } from "next/server";
import {
  createConsumerAuthedClient,
  getSupabaseAnonClient,
  isValidEmail,
  logAuthTiming,
  setConsumerSessionCookies,
  syncConsumerProfileSafe,
} from "@/lib/consumer-auth";
import { claimEligiblePurchasesForUser } from "@/lib/commerce/claiming";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const PROFILE_SYNC_BUDGET_MS = 800;

export async function POST(request) {
  const tStart = Date.now();
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ success: false, message: "Invalid request payload." }, { status: 400 });
    }

    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!isValidEmail(email) || !password) {
      return NextResponse.json(
        { success: false, message: "Email and password are required." },
        { status: 400 }
      );
    }

    const ip = getClientIp(request);
    const rl = checkRateLimit(`auth:login:${ip}:${email}`, {
      maxRequests: 10,
      windowMs: 15 * 60 * 1000,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        {
          success: false,
          code: "rate_limited",
          message: "Too many sign-in attempts. Please wait a few minutes and try again.",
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

    const tAuth = Date.now();
    const { data, error } = await anonClient.auth.signInWithPassword({
      email,
      password,
    });
    logAuthTiming("supabase_signin", tAuth, { ok: Boolean(!error && data?.session?.access_token) });

    if (error || !data?.session?.access_token) {
      const errMsg = String(error?.message || "").toLowerCase();
      if (errMsg.includes("email not confirmed") || errMsg.includes("not confirmed")) {
        logAuthTiming("login_total", tStart, { ok: false, status: 403, unconfirmed: true });
        return NextResponse.json(
          {
            success: false,
            code: "email_not_confirmed",
            message:
              "Please confirm your email address before signing in. You can resend your confirmation link below.",
          },
          { status: 403 }
        );
      }
      logAuthTiming("login_total", tStart, { ok: false, status: 401 });
      return NextResponse.json(
        { success: false, message: "Invalid email or password." },
        { status: 401 }
      );
    }

    // Bounded profile sync: ensure profile exists without stalling sign-in on slow DB roundtrips
    const authed = createConsumerAuthedClient(data.session.access_token);
    if (authed && data.user?.id) {
      const syncPromise = syncConsumerProfileSafe(authed, data.user, {
        includeConsent: false,
        ignoreDuplicates: false,
      });
      await Promise.race([
        syncPromise,
        new Promise((resolve) => setTimeout(resolve, PROFILE_SYNC_BUDGET_MS)),
      ]);
    }

    if (data.user?.id && data.user?.email && (data.user.email_confirmed_at || data.user.confirmed_at)) {
      await Promise.race([
        claimEligiblePurchasesForUser({
          userId: data.user.id,
          email: data.user.email,
          emailVerified: true,
        }).catch(() => null),
        new Promise((resolve) => setTimeout(resolve, PROFILE_SYNC_BUDGET_MS)),
      ]);
    }

    const response = NextResponse.json({
      success: true,
      user: { id: data.user.id, email: data.user.email },
    });
    setConsumerSessionCookies(response, data.session);
    logAuthTiming("login_total", tStart, { ok: true, status: 200 });
    return response;
  } catch (error) {
    console.error("Consumer login error:", error?.message || "unknown");
    logAuthTiming("login_total", tStart, { ok: false, status: 500 });
    return NextResponse.json(
      { success: false, message: "Unable to sign in right now." },
      { status: 500 }
    );
  }
}
