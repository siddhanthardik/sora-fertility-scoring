import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import { resolveIsolatedClinicianSession } from "./foundation.js";

export const CLINICIAN_ACCESS_COOKIE = "sora_clinician_at";
export const CLINICIAN_REFRESH_COOKIE = "sora_clinician_rt";

/**
 * Resolves the authenticated, active, verified clinician strictly from the
 * isolated `sora_clinician_at` cookie. Never accepts consumer or clinic cookies.
 */
export async function requireClinicianContext({
  cookieStoreOverride = null,
  adminClient = supabaseAdmin,
} = {}) {
  if (!adminClient) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, unavailable: true, message: "Authentication service unavailable." },
        { status: 503 }
      ),
    };
  }

  const cookieStore = cookieStoreOverride || (await cookies());
  const session = await resolveIsolatedClinicianSession({
    cookies: cookieStore,
    verifySupabaseJwt: async (token) => {
      const { data, error } = await adminClient.auth.getUser(token);
      if (error || !data?.user) return null;
      return data.user;
    },
    lookupClinicianByAuthUserId: async (authUserId) => {
      const { data: acc, error: accErr } = await adminClient
        .from("clinician_accounts")
        .select("clinician_id, account_status")
        .eq("auth_user_id", authUserId)
        .maybeSingle();

      if (accErr || !acc?.clinician_id) return null;

      const { data: prof, error: profErr } = await adminClient
        .from("clinician_profiles")
        .select("id, display_name, verification_status, scheduling_timezone")
        .eq("id", acc.clinician_id)
        .maybeSingle();

      if (profErr || !prof) return null;

      return {
        clinician_id: acc.clinician_id,
        account_status: acc.account_status,
        verification_status: prof.verification_status,
        display_name: prof.display_name,
        scheduling_timezone: prof.scheduling_timezone,
      };
    },
  });

  if (!session.authenticated) {
    const status = session.reason === "clinician_account_not_active_or_verified" ? 403 : 401;
    const message =
      status === 403
        ? "Only verified and active clinicians may manage availability."
        : "Clinician authentication required.";
    return {
      ok: false,
      response: NextResponse.json({ success: false, message }, { status }),
    };
  }

  return {
    ok: true,
    clinicianId: session.clinicianId,
    authUserId: session.authUserId,
  };
}
