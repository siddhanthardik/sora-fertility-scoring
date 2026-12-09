import { NextResponse } from "next/server";
import { requireConsumerContext } from "@/lib/journey/auth-context";
import { buildConsolidatedHealthReport } from "@/lib/journey/assessments";

export async function GET(request) {
  const ctx = await requireConsumerContext();
  if (!ctx.ok) return ctx.response;

  const { searchParams } = new URL(request.url);
  const fromDate = String(searchParams.get("from") || "").trim();
  const toDate = String(searchParams.get("to") || "").trim();
  const sectionsRaw = String(searchParams.get("sections") || "").trim();
  const sections = sectionsRaw
    ? sectionsRaw.split(",").map((s) => s.trim()).filter(Boolean)
    : undefined;

  const [profileRes, assessRes, cyclesRes, journalRes, medsRes, docsRes, apptsRes] =
    await Promise.all([
      ctx.client.from("consumer_profiles").select("*").eq("user_id", ctx.user.id).maybeSingle(),
      ctx.client
        .from("consumer_assessment_results")
        .select("*")
        .eq("user_id", ctx.user.id)
        .order("completed_at", { ascending: false }),
      ctx.client
        .from("cycle_records")
        .select("*")
        .eq("user_id", ctx.user.id)
        .order("period_start", { ascending: false }),
      ctx.client
        .from("daily_journal_entries")
        .select("*")
        .eq("user_id", ctx.user.id)
        .order("entry_date", { ascending: false }),
      ctx.client
        .from("medication_records")
        .select("*")
        .eq("user_id", ctx.user.id)
        .order("start_date", { ascending: false }),
      ctx.client
        .from("health_documents")
        .select("id, file_name, document_type, document_date, notes, created_at")
        .eq("user_id", ctx.user.id)
        .order("created_at", { ascending: false }),
      ctx.client
        .from("consumer_appointments")
        .select("*")
        .eq("user_id", ctx.user.id)
        .order("appointment_at", { ascending: false }),
    ]);

  const report = buildConsolidatedHealthReport({
    profile: profileRes.data || null,
    assessments: assessRes.error ? [] : assessRes.data || [],
    cycles: cyclesRes.data || [],
    journal: journalRes.data || [],
    medications: medsRes.data || [],
    documents: docsRes.data || [],
    appointments: apptsRes.data || [],
    fromDate,
    toDate,
    sections,
  });

  return ctx.applyCookies(NextResponse.json({ success: true, report }));
}
