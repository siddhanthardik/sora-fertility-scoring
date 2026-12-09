import { NextResponse } from "next/server";
import {
  createConsumerAuthedClient,
  getConfiguredSiteUrl,
  getSupabaseAnonClient,
  isValidEmail,
  logAuthTiming,
  setConsumerSessionCookies,
  syncConsumerProfileSafe,
  validatePasswordStrength,
} from "@/lib/consumer-auth";

export async function POST(request) {
  const tStart = Date.now();
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ success: false, message: "Invalid request payload." }, { status: 400 });
    }

    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = body.password;
    const displayName =
      typeof body.displayName === "string" ? body.displayName.trim().slice(0, 80) : "";
    const consentAccepted = body.consentAccepted === true;

    if (!isValidEmail(email)) {
      return NextResponse.json(
        { success: false, message: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const pwCheck = validatePasswordStrength(password);
    if (!pwCheck.ok) {
      return NextResponse.json({ success: false, message: pwCheck.message }, { status: 400 });
    }

    if (!consentAccepted) {
      return NextResponse.json(
        {
          success: false,
          message: "Please confirm you understand SORA's privacy policy and terms before registering.",
        },
        { status: 400 }
      );
    }

    const anonClient = getSupabaseAnonClient();
    if (!anonClient) {
      return NextResponse.json(
        { success: false, message: "Authentication service is not configured." },
        { status: 503 }
      );
    }

    const emailRedirectTo = `${getConfiguredSiteUrl()}/my-account/confirm`;

    const { data, error } = await anonClient.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo,
        data: {
          display_name: displayName || null,
        },
      },
    });

    if (error) {
      return NextResponse.json(
        { success: false, message: error.message || "Registration failed." },
        { status: 400 }
      );
    }

    if (data?.session?.access_token && data?.user?.id) {
      const authed = createConsumerAuthedClient(data.session.access_token);
      if (authed) {
        await syncConsumerProfileSafe(
          authed,
          {
            ...data.user,
            user_metadata: {
              ...(data.user.user_metadata || {}),
              display_name: displayName || data.user.user_metadata?.display_name || null,
            },
          },
          { includeConsent: true, ignoreDuplicates: false }
        );
      }

      const response = NextResponse.json({
        success: true,
        requiresEmailConfirmation: false,
        user: { id: data.user.id, email: data.user.email },
      });
      setConsumerSessionCookies(response, data.session);
      logAuthTiming("register_total", tStart, { ok: true, requiresEmailConfirmation: false });
      return response;
    }

    logAuthTiming("register_total", tStart, { ok: true, requiresEmailConfirmation: true });

    return NextResponse.json({
      success: true,
      requiresEmailConfirmation: true,
      message: "Account created. Please check your email to confirm your address before signing in.",
    });
  } catch (error) {
    console.error("Consumer register error:", error);
    return NextResponse.json(
      { success: false, message: "Unable to complete registration." },
      { status: 500 }
    );
  }
}
