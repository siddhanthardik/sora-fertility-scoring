import { NextResponse } from "next/server";
import { requireConsumerContext } from "@/lib/journey/auth-context";
import { buildJourneyTimeline } from "@/lib/journey/validation";

export async function GET() {
  const ctx = await requireConsumerContext();
  if (!ctx.ok) return ctx.response;

  const { user, client, applyCookies } = ctx;

  const [profileRes, cyclesRes, journalRes, medsRes, docsRes, apptsRes] =
    await Promise.all([
      client.from("consumer_profiles").select("*").eq("user_id", user.id).maybeSingle(),
      client
        .from("cycle_records")
        .select("*")
        .eq("user_id", user.id)
        .order("period_start", { ascending: false })
        .limit(24),
      client
        .from("daily_journal_entries")
        .select("*")
        .eq("user_id", user.id)
        .order("entry_date", { ascending: false })
        .limit(30),
      client
        .from("medication_records")
        .select("*")
        .eq("user_id", user.id)
        .order("start_date", { ascending: false })
        .limit(30),
      client
        .from("health_documents")
        .select("id, file_name, mime_type, file_size_bytes, document_type, document_date, notes, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(30),
      client
        .from("consumer_appointments")
        .select("*")
        .eq("user_id", user.id)
        .order("appointment_at", { ascending: true })
        .limit(30),
    ]);

  const cycles = cyclesRes.data || [];
  const journal = journalRes.data || [];
  const medications = medsRes.data || [];
  const documents = docsRes.data || [];
  const appointments = apptsRes.data || [];

  const timeline = buildJourneyTimeline({
    cycles,
    journal,
    medications,
    documents,
    appointments,
  });

  return applyCookies(
    NextResponse.json({
      success: true,
      user: { id: user.id, email: user.email },
      profile: profileRes.data || null,
      cycles,
      journal,
      medications,
      documents,
      appointments,
      timeline,
    })
  );
}
