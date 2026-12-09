import { redirect } from "next/navigation";
import {
  createConsumerAuthedClient,
  getConsumerSession,
} from "@/lib/consumer-auth";
import AssessmentsClient from "./AssessmentsClient";

export const revalidate = 0;

export default async function AssessmentsPage({ searchParams }) {
  const { user, accessToken } = await getConsumerSession();
  if (!user || !accessToken) {
    redirect("/my-account/login?next=/my-journey/assessments");
  }

  const params = await searchParams;
  const initialStart = typeof params?.start === "string" ? params.start : "";
  const initialViewId = typeof params?.view === "string" ? params.view : "";

  const client = createConsumerAuthedClient(accessToken);
  const { data, error } = await client
    .from("consumer_assessment_results")
    .select("*")
    .eq("user_id", user.id)
    .order("completed_at", { ascending: false });

  return (
    <AssessmentsClient
      initialResults={error ? [] : data || []}
      initialStart={initialStart}
      initialViewId={initialViewId}
    />
  );
}
