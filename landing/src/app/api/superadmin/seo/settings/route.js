import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "../../../../lib/superadminAuth";
import { getGoogleConnectionStatusAsync } from "../../../../../lib/seo-command/google-auth";
import {
  getGlobalSeoSettings,
  saveGlobalSeoSettings,
} from "../../../../../lib/seo-command/global-settings";
import { getSeoSupabaseClient, logSeoAction } from "../../../../../lib/seo-command/logger";
import sitemap from "../../../../sitemap";
import robots from "../../../../robots";

export async function GET(request) {
  const auth = await authorizeSuperadminRequest(request);
  if (!auth.ok) return auth.response;

  const supabase = getSeoSupabaseClient();
  const globalSettings = await getGlobalSeoSettings({ supabase });
  const [googleStatus, sitemapEntries, robotsConfig] = await Promise.all([
    getGoogleConnectionStatusAsync({ supabase, globalSettings }),
    sitemap().catch(() => []),
    Promise.resolve(robots()),
  ]);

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

  const canonicalHostname = globalSettings.canonical_domain || "https://www.sorafertility.com";

  return NextResponse.json({
    success: true,
    canonicalHostname,
    globalSettings,
    sitemapStatus: {
      active: globalSettings.sitemap_enabled !== false && sitemapEntries.length > 0,
      urlCount: sitemapEntries.length,
      url: `${canonicalHostname}/sitemap.xml`,
    },
    robotsStatus: {
      active: Boolean(robotsConfig?.rules?.length),
      sitemap: robotsConfig?.sitemap || `${canonicalHostname}/sitemap.xml`,
      host: robotsConfig?.host || canonicalHostname,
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

export async function POST(request) {
  const auth = await authorizeSuperadminRequest(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  const supabase = getSeoSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ success: false, message: "Supabase not configured." }, { status: 500 });
  }

  const body = await request.json().catch(() => ({}));
  const result = await saveGlobalSeoSettings({ input: body, supabase });

  if (!result.ok) {
    return NextResponse.json({ success: false, message: result.message }, { status: 400 });
  }

  await logSeoAction({
    actionType: "update_global_seo_settings",
    module: "settings",
    details: {
      canonical_domain: result.settings.canonical_domain,
      sitemap_enabled: result.settings.sitemap_enabled,
      robots_allow_indexing: result.settings.robots_allow_indexing,
      hasGscSite: Boolean(result.settings.gsc_site_url),
      hasGa4Property: Boolean(result.settings.ga4_property_id),
    },
  });

  const googleStatus = await getGoogleConnectionStatusAsync({
    supabase,
    globalSettings: result.settings,
  });

  return NextResponse.json({
    success: true,
    message: "Global SEO settings saved.",
    globalSettings: result.settings,
    googleStatus,
  });
}
