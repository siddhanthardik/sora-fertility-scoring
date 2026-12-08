import { redirect } from "next/navigation";
import {
  createConsumerAuthedClient,
  getConsumerSession,
} from "@/lib/consumer-auth";
import { buildJourneyTimeline } from "@/lib/journey/validation";
import { JourneyPageHeader } from "@/components/journey/JourneyPrimitives";
import TimelineClient from "./TimelineClient";

export const revalidate = 0;

export default async function TimelinePage() {
  const { user, accessToken } = await getConsumerSession();
  if (!user || !accessToken) {
    redirect("/my-account/login");
  }

  const client = createConsumerAuthedClient(accessToken);
  const [cyclesRes, journalRes, medsRes, docsRes, apptsRes] = await Promise.all([
    client.from("cycle_records").select("*").eq("user_id", user.id),
    client.from("daily_journal_entries").select("*").eq("user_id", user.id),
    client.from("medication_records").select("*").eq("user_id", user.id),
    client.from("health_documents").select("id, file_name, document_type, document_date, notes, created_at").eq("user_id", user.id),
    client.from("consumer_appointments").select("*").eq("user_id", user.id),
  ]);

  const timeline = buildJourneyTimeline({
    cycles: cyclesRes.data || [],
    journal: journalRes.data || [],
    medications: medsRes.data || [],
    documents: docsRes.data || [],
    appointments: apptsRes.data || [],
  });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      <JourneyPageHeader
        title="Personal Journey Timeline"
        subtitle="A chronological view of your cycle logs, journal entries, medications, documents, and appointments."
        breadcrumbs={[{ label: "Overview", href: "/my-journey" }, { label: "Timeline" }]}
      />

      <TimelineClient timeline={timeline} />
    </div>
  );
}
