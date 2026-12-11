import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "../../../../lib/superadminAuth";
import { getGlobalSeoSettings } from "../../../../../lib/seo-command/global-settings";
import { getGa4DashboardData } from "../../../../../lib/seo-command/ga4-client";
import { getSeoSupabaseClient } from "../../../../../lib/seo-command/logger";

export async function GET(request) {
  const auth = await authorizeSuperadminRequest(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const days = searchParams.get("days") || "28";
  const startDate = searchParams.get("startDate") || undefined;
  const endDate = searchParams.get("endDate") || undefined;

  const supabase = getSeoSupabaseClient();
  const globalSettings = await getGlobalSeoSettings({ supabase });
  const ga4 = await getGa4DashboardData({ days, startDate, endDate, supabase, globalSettings });
  return NextResponse.json({ success: true, ga4 });
}
