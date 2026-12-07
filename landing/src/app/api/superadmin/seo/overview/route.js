import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "../../../../lib/superadminAuth";
import { getGoogleConnectionStatus } from "../../../../../lib/seo-command/google-auth";
import { getSearchConsoleDashboardData } from "../../../../../lib/seo-command/gsc-client";
import { getGa4DashboardData } from "../../../../../lib/seo-command/ga4-client";
import { getSeoSupabaseClient } from "../../../../../lib/seo-command/logger";
import sitemap from "../../../../sitemap";

export async function GET(request) {
  const auth = await authorizeSuperadminRequest(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const days = searchParams.get("days") || "28";
  const startDate = searchParams.get("startDate") || undefined;
  const endDate = searchParams.get("endDate") || undefined;

  const googleStatus = getGoogleConnectionStatus();
  const [gsc, ga4, sitemapEntries] = await Promise.all([
    googleStatus.gscConfigured
      ? getSearchConsoleDashboardData({ days, startDate, endDate })
      : Promise.resolve({
          connected: false,
          status: "disconnected",
          reason: "Google Search Console credentials are not configured.",
          data: null,
        }),
    googleStatus.ga4Configured
      ? getGa4DashboardData({ days, startDate, endDate })
      : Promise.resolve({
          connected: false,
          status: "disconnected",
          reason: "GA4 credentials or GA4_PROPERTY_ID are not configured.",
          data: null,
        }),
    sitemap().catch(() => []),
  ]);

  const supabase = getSeoSupabaseClient();
  let latestAudit = null;
  let keywordCount = 0;
  let contentPlansCount = 0;
  let recentActivity = [];

  if (supabase) {
    const [auditRes, kwRes, planRes, logRes] = await Promise.all([
      supabase
        .from("seo_audit_history")
        .select("id, audit_type, target_domain, status, pages_crawled, issues_summary, aeo_summary, completed_at, created_at")
        .order("created_at", { ascending: false })
        .limit(1),
      supabase.from("seo_keyword_projects").select("id", { count: "exact", head: true }),
      supabase.from("seo_content_plans").select("id", { count: "exact", head: true }),
      supabase
        .from("seo_action_log")
        .select("id, action_type, module, status, details, created_at")
        .order("created_at", { ascending: false })
        .limit(10),
    ]);
    latestAudit = auditRes.data?.[0] || null;
    keywordCount = kwRes.count || 0;
    contentPlansCount = planRes.count || 0;
    recentActivity = logRes.data || [];
  }

  return NextResponse.json({
    success: true,
    googleStatus,
    gsc,
    ga4,
    publicIndexablePages: latestAudit?.issues_summary?.indexablePages ?? sitemapEntries.length,
    sitemapRouteCount: sitemapEntries.length,
    latestAudit,
    keywordCount,
    contentPlansCount,
    recentActivity,
  });
}
