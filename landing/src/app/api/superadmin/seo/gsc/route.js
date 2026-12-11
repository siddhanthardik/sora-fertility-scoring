import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "../../../../lib/superadminAuth";
import { getGlobalSeoSettings } from "../../../../../lib/seo-command/global-settings";
import {
  getSearchConsoleDashboardData,
  listSearchConsoleSites,
} from "../../../../../lib/seo-command/gsc-client";
import { getSeoSupabaseClient } from "../../../../../lib/seo-command/logger";

export async function GET(request) {
  const auth = await authorizeSuperadminRequest(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const siteUrl = searchParams.get("siteUrl") || undefined;
  const days = searchParams.get("days") || "28";
  const startDate = searchParams.get("startDate") || undefined;
  const endDate = searchParams.get("endDate") || undefined;

  const supabase = getSeoSupabaseClient();
  const globalSettings = await getGlobalSeoSettings({ supabase });

  const [sites, performance] = await Promise.all([
    listSearchConsoleSites({ supabase, globalSettings }),
    getSearchConsoleDashboardData({ siteUrl, days, startDate, endDate, supabase, globalSettings }),
  ]);

  return NextResponse.json({
    success: true,
    sites,
    performance,
  });
}
