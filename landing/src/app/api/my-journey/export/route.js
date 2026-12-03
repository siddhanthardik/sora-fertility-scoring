import { NextResponse } from "next/server";
import { requireConsumerContext } from "@/lib/journey/auth-context";

export async function GET() {
  const ctx = await requireConsumerContext();
  if (!ctx.ok) return ctx.response;

  const { user, client } = ctx;

  const [profileRes, cyclesRes, journalRes, medsRes, docsRes, apptsRes] =
    await Promise.all([
      client.from("consumer_profiles").select("*").eq("user_id", user.id).maybeSingle(),
      client.from("cycle_records").select("*").eq("user_id", user.id).order("period_start", { ascending: false }),
      client.from("daily_journal_entries").select("*").eq("user_id", user.id).order("entry_date", { ascending: false }),
      client.from("medication_records").select("*").eq("user_id", user.id).order("start_date", { ascending: false }),
      client.from("health_documents").select("id, file_name, mime_type, file_size_bytes, document_type, document_date, notes, created_at").eq("user_id", user.id).order("created_at", { ascending: false }),
      client.from("consumer_appointments").select("*").eq("user_id", user.id).order("appointment_at", { ascending: false }),
    ]);

  const exportPayload = {
    exported_at: new Date().toISOString(),
    account: { id: user.id, email: user.email },
    profile: profileRes.data || null,
    cycle_records: cyclesRes.data || [],
    daily_journal_entries: journalRes.data || [],
    medication_records: medsRes.data || [],
    health_documents: docsRes.data || [],
    appointments: apptsRes.data || [],
  };

  return new NextResponse(JSON.stringify(exportPayload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="sora-fertility-journey-export-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
