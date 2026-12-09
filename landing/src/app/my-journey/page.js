import { redirect } from "next/navigation";
import {
  createConsumerAuthedClient,
  getConsumerSession,
} from "@/lib/consumer-auth";
import { buildJourneyTimeline, shouldShowFertilityOnboarding } from "@/lib/journey/validation";
import { formatLocalIsoDate } from "@/lib/journey/analytics";
import JourneyOverviewClient from "./JourneyOverviewClient";

export const revalidate = 0;

export default async function MyJourneyOverviewPage() {
  const { user, accessToken } = await getConsumerSession();
  if (!user || !accessToken) {
    redirect("/my-account/login");
  }

  const client = createConsumerAuthedClient(accessToken);
  const [profileRes, cyclesRes, journalRes, medsRes, docsRes, apptsRes, entitlementsRes, assessRes] =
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
        .limit(90),
      client
        .from("medication_records")
        .select("*")
        .eq("user_id", user.id)
        .order("start_date", { ascending: false })
        .limit(20),
      client
        .from("health_documents")
        .select("id, file_name, document_type, document_date, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(10),
      client
        .from("consumer_appointments")
        .select("*")
        .eq("user_id", user.id)
        .order("appointment_at", { ascending: true })
        .limit(20),
      client
        .from("consumer_entitlements")
        .select("id, product_id, status, granted_at, consumer_products(id, title, slug)")
        .eq("user_id", user.id)
        .eq("status", "active")
        .not("product_id", "is", null)
        .order("granted_at", { ascending: false })
        .limit(6),
      client
        .from("consumer_assessment_results")
        .select("*")
        .eq("user_id", user.id)
        .order("completed_at", { ascending: false })
        .limit(10),
    ]);

  const profile = profileRes.data;
  if (shouldShowFertilityOnboarding(profile)) {
    redirect("/my-journey/onboarding");
  }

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
  }).slice(0, 6);

  const libraryItems = (entitlementsRes.data || []).map((e) => ({
    id: e.id,
    title: e.consumer_products?.title || "SORA Digital Guide",
    slug: e.consumer_products?.slug || "",
  }));

  const greetingName =
    profile?.display_name || user.user_metadata?.display_name || "there";
  const now = new Date();
  const todayIso = formatLocalIsoDate(now);
  const todayFormatted = now.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: profile?.timezone || undefined,
  });

  return (
    <JourneyOverviewClient
      greetingName={greetingName}
      todayFormatted={todayFormatted}
      todayIso={todayIso}
      profile={profile}
      cycles={cycles}
      journal={journal}
      medications={medications}
      documents={documents}
      appointments={appointments}
      timeline={timeline}
      libraryItems={libraryItems}
      assessments={assessRes.error ? [] : assessRes.data || []}
    />
  );
}
