import { NextResponse } from "next/server";
import {
  buildCycleAndAppointmentInsights,
  requireConsumerFeatureAccess,
} from "@/lib/membership/service";

export async function GET() {
  const gate = await requireConsumerFeatureAccess("advanced_cycle_insights");
  if (!gate.ok) return gate.response;

  const { user, client, applyCookies, membershipState } = gate;

  const [cyclesRes, journalRes, medsRes, apptsRes] = await Promise.all([
    client
      .from("cycle_records")
      .select("id, period_start, period_end, flow_intensity")
      .eq("user_id", user.id)
      .order("period_start", { ascending: true })
      .limit(24),
    client
      .from("daily_journal_entries")
      .select("id, entry_date, symptoms, mood, energy_level")
      .eq("user_id", user.id)
      .order("entry_date", { ascending: false })
      .limit(60),
    client
      .from("medication_records")
      .select("id, medication_name, dosage_text, start_date, status")
      .eq("user_id", user.id)
      .order("start_date", { ascending: false })
      .limit(30),
    client
      .from("consumer_appointments")
      .select("id, appointment_at, doctor_or_clinic, location_or_link, status")
      .eq("user_id", user.id)
      .order("appointment_at", { ascending: true })
      .limit(20),
  ]);

  const insights = buildCycleAndAppointmentInsights({
    cycles: cyclesRes.data || [],
    journal: journalRes.data || [],
    medications: medsRes.data || [],
    appointments: apptsRes.data || [],
  });

  return applyCookies(
    NextResponse.json({
      success: true,
      membershipStatus: membershipState.access.effectiveStatus,
      insights,
    })
  );
}
