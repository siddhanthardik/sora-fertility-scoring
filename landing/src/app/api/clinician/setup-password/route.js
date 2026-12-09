import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import { validatePasswordStrength } from "@/lib/consumer-auth";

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

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ success: false, message: "Invalid payload." }, { status: 400 });
    }

    const pwCheck = validatePasswordStrength(body.password);
    if (!pwCheck.ok) {
      return NextResponse.json({ success: false, message: pwCheck.message }, { status: 400 });
    }

    const anonClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    let accessToken = typeof body.accessToken === "string" ? body.accessToken : "";
    let authUserId = "";

    if (!accessToken && typeof body.code === "string" && body.code) {
      const { data, error } = await anonClient.auth.exchangeCodeForSession(body.code);
      if (error || !data?.session?.access_token || !data?.user?.id) {
        return NextResponse.json(
          { success: false, message: "Invitation or reset link is invalid or has expired." },
          { status: 401 }
        );
      }
      accessToken = data.session.access_token;
      authUserId = data.user.id;
    } else if (!accessToken && typeof body.tokenHash === "string" && body.tokenHash) {
      const otpType = body.type === "invite" ? "invite" : "recovery";
      const { data, error } = await anonClient.auth.verifyOtp({
        token_hash: body.tokenHash,
        type: otpType,
      });
      if (error || !data?.session?.access_token || !data?.user?.id) {
        return NextResponse.json(
          { success: false, message: "Invitation or reset token is invalid or has expired." },
          { status: 401 }
        );
      }
      accessToken = data.session.access_token;
      authUserId = data.user.id;
    }

    if (!accessToken) {
      return NextResponse.json(
        { success: false, message: "Missing or expired invitation session." },
        { status: 401 }
      );
    }

    if (!authUserId) {
      const { data: userRes, error: userErr } = await supabaseAdmin.auth.getUser(accessToken);
      if (userErr || !userRes?.user?.id) {
        return NextResponse.json(
          { success: false, message: "Invitation session has expired." },
          { status: 401 }
        );
      }
      authUserId = userRes.user.id;
    }

    const { data: account } = await supabaseAdmin
      .from("clinician_accounts")
      .select("clinician_id, account_status, activated_at")
      .eq("auth_user_id", authUserId)
      .maybeSingle();

    if (!account) {
      return NextResponse.json(
        { success: false, message: "No clinician portal account is linked to this invitation." },
        { status: 403 }
      );
    }
    if (account.account_status === "suspended" || account.account_status === "revoked") {
      return NextResponse.json(
        { success: false, message: "This clinician account has been suspended." },
        { status: 403 }
      );
    }

    const { data: profile } = await supabaseAdmin
      .from("clinician_profiles")
      .select("id, verification_status")
      .eq("id", account.clinician_id)
      .maybeSingle();

    if (!profile || profile.verification_status !== "verified") {
      return NextResponse.json(
        { success: false, message: "Clinician profile must remain verified before activating login." },
        { status: 403 }
      );
    }

    const { error: updatePwErr } = await supabaseAdmin.auth.admin.updateUserById(authUserId, {
      password: body.password,
    });
    if (updatePwErr) {
      return NextResponse.json(
        { success: false, message: updatePwErr.message || "Unable to set clinician password." },
        { status: 400 }
      );
    }

    await supabaseAdmin
      .from("clinician_accounts")
      .update({
        account_status: "active",
        activated_at: account.activated_at || new Date().toISOString(),
      })
      .eq("clinician_id", account.clinician_id);

    return NextResponse.json({
      success: true,
      message: "Password set successfully. You can now sign in to the Clinician Portal.",
    });
  } catch (error) {
    console.error("Clinician setup-password error:", error);
    return NextResponse.json({ success: false, message: "Unable to set password." }, { status: 500 });
  }
}
