import { redirect } from "next/navigation";
import {
  createConsumerAuthedClient,
  getConsumerSession,
} from "@/lib/consumer-auth";
import { formatLocalIsoDate } from "@/lib/journey/analytics";
import InsightsClient from "./InsightsClient";

export const revalidate = 0;

export default async function MyHealthInsightsPage() {
  const { user, accessToken } = await getConsumerSession();
  if (!user || !accessToken) {
    redirect("/my-account/login?next=/my-journey/insights");
  }

  const client = createConsumerAuthedClient(accessToken);
  const [profileRes, cyclesRes, journalRes, assessRes] = await Promise.all([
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
      .limit(90),
    client
      .from("consumer_assessment_results")
      .select("*")
      .eq("user_id", user.id)
      .order("completed_at", { ascending: false })
      .limit(10),
  ]);

  return (
    <InsightsClient
      todayIso={formatLocalIsoDate(new Date())}
      profile={profileRes.data || null}
      cycles={cyclesRes.data || []}
      journal={journalRes.data || []}
      assessments={assessRes.error ? [] : assessRes.data || []}
    />
  );
}
