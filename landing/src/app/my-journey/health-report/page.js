import { redirect } from "next/navigation";
import {
  createConsumerAuthedClient,
  getConsumerSession,
} from "@/lib/consumer-auth";
import { buildConsolidatedHealthReport } from "@/lib/journey/assessments";
import HealthReportClient from "./HealthReportClient";

export const revalidate = 0;

export default async function HealthReportPage() {
  const { user, accessToken } = await getConsumerSession();
  if (!user || !accessToken) {
    redirect("/my-account/login?next=/my-journey/health-report");
  }

  const client = createConsumerAuthedClient(accessToken);
  const [profileRes, assessRes, cyclesRes, journalRes, medsRes, docsRes, apptsRes] =
    await Promise.all([
      client.from("consumer_profiles").select("*").eq("user_id", user.id).maybeSingle(),
      client
        .from("consumer_assessment_results")
        .select("*")
        .eq("user_id", user.id)
        .order("completed_at", { ascending: false }),
      client
        .from("cycle_records")
        .select("*")
        .eq("user_id", user.id)
        .order("period_start", { ascending: false }),
      client
        .from("daily_journal_entries")
        .select("*")
        .eq("user_id", user.id)
        .order("entry_date", { ascending: false }),
      client
        .from("medication_records")
        .select("*")
        .eq("user_id", user.id)
        .order("start_date", { ascending: false }),
      client
        .from("health_documents")
        .select("id, file_name, document_type, document_date, notes, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      client
        .from("consumer_appointments")
        .select("*")
        .eq("user_id", user.id)
        .order("appointment_at", { ascending: false }),
    ]);

  const initialReport = buildConsolidatedHealthReport({
    profile: profileRes.data || null,
    assessments: assessRes.error ? [] : assessRes.data || [],
    cycles: cyclesRes.data || [],
    journal: journalRes.data || [],
    medications: medsRes.data || [],
    documents: docsRes.data || [],
    appointments: apptsRes.data || [],
  });

  return <HealthReportClient initialReport={initialReport} />;
}
