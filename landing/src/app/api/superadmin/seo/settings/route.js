import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "../../../../lib/superadminAuth";
import { getGoogleConnectionStatus } from "../../../../../lib/seo-command/google-auth";
import { getSeoSupabaseClient } from "../../../../../lib/seo-command/logger";
import sitemap from "../../../../sitemap";
import robots from "../../../../robots";

export async function GET(request) {
  const auth = await authorizeSuperadminRequest(request);
  if (!auth.ok) return auth.response;

  const googleStatus = getGoogleConnectionStatus();
  const [sitemapEntries, robotsConfig] = await Promise.all([
    sitemap().catch(() => []),
    Promise.resolve(robots()),
  ]);

  const supabase = getSeoSupabaseClient();
  let lastAudit = null;
  let competitorCount = 0;
  if (supabase) {
    const [auditRes, compRes] = await Promise.all([
      supabase
        .from("seo_audit_history")
        .select("id, audit_type, pages_crawled, completed_at, created_at")
        .order("created_at", { ascending: false })
        .limit(1),
      supabase.from("seo_competitors").select("id", { count: "exact", head: true }),
    ]);
    lastAudit = auditRes.data?.[0] || null;
    competitorCount = compRes.count || 0;
  }

  return NextResponse.json({
    success: true,
    canonicalHostname: "https://www.sorafertility.com",
    sitemapStatus: {
      active: sitemapEntries.length > 0,
      urlCount: sitemapEntries.length,
      url: "https://www.sorafertility.com/sitemap.xml",
    },
    robotsStatus: {
      active: Boolean(robotsConfig?.rules?.length),
      sitemap: robotsConfig?.sitemap || "",
      host: robotsConfig?.host || "",
    },
    googleStatus,
    crawlerLimits: {
      maxPagesPerCrawl: 100,
      hardCap: 150,
      minDelayMs: 350,
      maxHtmlBytes: 2097152,
      scheduledCrawlsEnabled: false,
    },
    competitorCount,
    lastAudit,
  });
}
