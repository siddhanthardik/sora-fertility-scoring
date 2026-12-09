import { redirect } from "next/navigation";
import {
  createConsumerAuthedClient,
  getConsumerSession,
} from "@/lib/consumer-auth";
import { formatLocalIsoDate } from "@/lib/journey/analytics";
import FertilityOnboardingWizard from "./FertilityOnboardingWizard";

export const revalidate = 0;

export default async function FertilityOnboardingPage() {
  const { user, accessToken } = await getConsumerSession();
  if (!user || !accessToken) {
    redirect("/my-account/login?next=/my-journey/onboarding");
  }

  const client = createConsumerAuthedClient(accessToken);
  const [profileRes, cyclesRes] = await Promise.all([
    client.from("consumer_profiles").select("*").eq("user_id", user.id).maybeSingle(),
    client
      .from("cycle_records")
      .select("id, period_start")
      .eq("user_id", user.id)
      .order("period_start", { ascending: false })
      .limit(1),
  ]);

  const todayIso = formatLocalIsoDate(new Date());

  return (
    <FertilityOnboardingWizard
      initialProfile={profileRes.data || null}
      latestCycle={cyclesRes.data?.[0] || null}
      todayIso={todayIso}
    />
  );
}
