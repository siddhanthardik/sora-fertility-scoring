import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "../../../../lib/superadminAuth";
import { getGlobalSeoSettings } from "../../../../../lib/seo-command/global-settings";
import { getSeoSupabaseClient } from "../../../../../lib/seo-command/logger";
import sitemap from "../../../../sitemap";

export async function GET(request) {
  const auth = await authorizeSuperadminRequest(request);
  if (!auth.ok) return auth.response;

  const supabase = getSeoSupabaseClient();
  const [globalSettings, sitemapEntries] = await Promise.all([
    getGlobalSeoSettings({ supabase }),
    sitemap().catch(() => []),
  ]);

  let latestAudit = null;
  let latestAeoAudit = null;
  let keywordCount = 0;
  let contentPlansCount = 0;
  let competitorCount = 0;
  let recentActivity = [];

  if (supabase) {
    const [auditRes, aeoRes, kwRes, planRes, compRes, logRes] = await Promise.all([
      supabase
        .from("seo_audit_history")
        .select("id, audit_type, target_domain, status, pages_crawled, issues_summary, completed_at, created_at")
        .eq("audit_type", "technical_crawl")
        .order("created_at", { ascending: false })
        .limit(1),
      supabase
        .from("seo_audit_history")
        .select("id, audit_type, target_domain, status, pages_crawled, aeo_summary, completed_at, created_at")
        .eq("audit_type", "aeo")
        .order("created_at", { ascending: false })
        .limit(1),
      supabase.from("seo_keyword_projects").select("id", { count: "exact", head: true }),
      supabase.from("seo_content_plans").select("id", { count: "exact", head: true }),
      supabase.from("seo_competitors").select("id", { count: "exact", head: true }),
      supabase
        .from("seo_action_log")
        .select("id, action_type, module, status, details, created_at")
        .order("created_at", { ascending: false })
        .limit(10),
    ]);
    latestAudit = auditRes.data?.[0] || null;
    latestAeoAudit = aeoRes.data?.[0] || null;
    keywordCount = kwRes.count || 0;
    contentPlansCount = planRes.count || 0;
    competitorCount = compRes.count || 0;
    recentActivity = logRes.data || [];
  }

  return NextResponse.json({
    success: true,
    canonicalDomain: globalSettings.canonical_domain || "https://sorafertility.com",
    sitemapEnabled: globalSettings.sitemap_enabled !== false,
    robotsAllowIndexing: globalSettings.robots_allow_indexing !== false,
    publicIndexablePages: latestAudit?.issues_summary?.indexablePages ?? sitemapEntries.length,
    sitemapRouteCount: sitemapEntries.length,
    latestAudit,
    latestAeoAudit,
    keywordCount,
    contentPlansCount,
    competitorCount,
    recentActivity,
  });
}
