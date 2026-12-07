import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "@/app/lib/superadminAuth";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import { computeAssessmentAnalytics } from "@/lib/operations";

export async function GET(request) {
  const auth = await authorizeSuperadminRequest(request);
  if (!auth.ok) return auth.response;

  if (!supabaseAdmin) {
    return NextResponse.json(
      { success: false, message: "Database client is not configured." },
      { status: 503 }
    );
  }

  try {
    // Select ONLY non-identifying aggregate fields (never patient_name, patient_email, patient_phone, or raw payload)
    const [{ data: assessments }, { data: soraEvents }, { data: leads }] =
      await Promise.all([
        supabaseAdmin
          .from("assessments")
          .select("id, risk_band, status, created_at"),
        supabaseAdmin
          .from("sora_events")
          .select("event_name, tool_name, created_at")
          .eq("event_name", "tool_completed"),
        supabaseAdmin
          .from("leads")
          .select("id, consultation_request, created_at"),
      ]);

    const analytics = computeAssessmentAnalytics({
      assessments: assessments || [],
      soraEvents: soraEvents || [],
      leads: leads || [],
      minGroupThreshold: 3,
    });

    return NextResponse.json({ success: true, analytics }, { status: 200 });
  } catch (error) {
    console.error("Superadmin assessment analytics GET error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load assessment analytics." },
      { status: 500 }
    );
  }
}
