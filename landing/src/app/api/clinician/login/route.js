import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import {
  CLINICIAN_ACCESS_COOKIE,
  CLINICIAN_REFRESH_COOKIE,
} from "@/lib/care/clinicianAuth";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export async function POST(request) {
  try {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !supabaseAdmin) {
      return NextResponse.json(
        { success: false, message: "Authentication service is not configured." },
        { status: 503 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const email = String(body?.email || "").trim().toLowerCase();
    const password = String(body?.password || "");

    if (!email || !password) {
      return NextResponse.json(
        { success: false, message: "Email and password are required." },
        { status: 400 }
      );
    }

    const authClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: signInData, error: signInErr } = await authClient.auth.signInWithPassword({
      email,
      password,
    });

    if (signInErr || !signInData?.session?.access_token || !signInData?.user?.id) {
      return NextResponse.json(
        { success: false, message: "Invalid clinician email or password." },
        { status: 401 }
      );
    }

    const authUserId = signInData.user.id;
    const { data: account } = await supabaseAdmin
      .from("clinician_accounts")
      .select("clinician_id, account_status")
      .eq("auth_user_id", authUserId)
      .maybeSingle();

    if (!account || account.account_status !== "active") {
      return NextResponse.json(
        { success: false, message: "No active clinician account is linked to this login." },
        { status: 403 }
      );
    }

    const { data: profile } = await supabaseAdmin
      .from("clinician_profiles")
      .select("id, display_name, verification_status")
      .eq("id", account.clinician_id)
      .maybeSingle();

    if (!profile || profile.verification_status !== "verified") {
      return NextResponse.json(
        { success: false, message: "Your clinician profile is pending verification." },
        { status: 403 }
      );
    }

    await supabaseAdmin
      .from("clinician_accounts")
      .update({ last_login_at: new Date().toISOString() })
      .eq("clinician_id", account.clinician_id);

    const response = NextResponse.json({
      success: true,
      clinician: { id: profile.id, displayName: profile.display_name },
    });

    const isProd = process.env.NODE_ENV === "production";
    response.cookies.set(CLINICIAN_ACCESS_COOKIE, signInData.session.access_token, {
      httpOnly: true,
      secure: isProd,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 8,
    });
    if (signInData.session.refresh_token) {
      response.cookies.set(CLINICIAN_REFRESH_COOKIE, signInData.session.refresh_token, {
        httpOnly: true,
        secure: isProd,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });
    }

    return response;
  } catch (error) {
    console.error("Clinician login error:", error);
    return NextResponse.json({ success: false, message: "Unable to sign in." }, { status: 500 });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ success: true });
  response.cookies.delete(CLINICIAN_ACCESS_COOKIE);
  response.cookies.delete(CLINICIAN_REFRESH_COOKIE);
  return response;
}
