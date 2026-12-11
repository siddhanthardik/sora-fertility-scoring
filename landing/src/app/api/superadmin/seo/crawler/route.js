import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "../../../../lib/superadminAuth";
import { runTechnicalCrawl } from "../../../../../lib/seo-command/crawler";
import { getSeoSupabaseClient, logSeoAction } from "../../../../../lib/seo-command/logger";

export async function GET(request) {
  const auth = await authorizeSuperadminRequest(request);
  if (!auth.ok) return auth.response;

  const supabase = getSeoSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ success: true, audits: [] });
  }

  const { data, error } = await supabase
    .from("seo_audit_history")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(10);

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, audits: data || [] });
}

export async function POST(request) {
  const auth = await authorizeSuperadminRequest(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  let body = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const maxPages = Math.min(Math.max(1, Number(body.maxPages) || 100), 150);
  const checkImages = Boolean(body.checkImages);

  try {
    const crawl = await runTechnicalCrawl({
      baseUrl: "https://www.sorafertility.com",
      maxPages,
      delayMs: 350,
      checkImages,
    });

    const compactPages = (crawl.pages || []).map((p) => ({
      url: p.url,
      pathname: p.pathname,
      status: p.status,
      redirectCount: p.redirectCount,
      title: p.title,
      metaDescription: p.metaDescription,
      canonical: p.canonical,
      canonicalMismatch: Boolean(p.canonicalMismatch),
      indexable: p.indexable,
      inSitemap: p.inSitemap,
      h1Count: p.h1Count,
      wordCount: p.wordCount,
      missingAltCount: p.missingAltCount,
      inlinks: p.inlinks,
      isOrphan: p.isOrphan,
      jsonLdCount: p.jsonLdCount,
      seoScore: p.seoScore,
      scoreBreakdown: p.scoreBreakdown || [],
      issues: p.issues,
    }));

    const supabase = getSeoSupabaseClient();
    let savedAudit = null;
    if (supabase) {
      const { data, error } = await supabase
        .from("seo_audit_history")
        .insert({
          audit_type: "technical",
          target_domain: crawl.targetDomain,
          status: "completed",
          pages_crawled: crawl.summary.pagesCrawled,
          issues_summary: crawl.summary,
          pages_data: compactPages,
          initiated_by: "superadmin",
          actor_verified_by: "superadmin_session",
          completed_at: crawl.crawledAt,
        })
        .select()
        .single();
      if (!error) savedAudit = data;
    }

    await logSeoAction({
      actionType: "manual_technical_crawl",
      module: "crawler",
      status: "success",
      details: { pagesCrawled: crawl.summary.pagesCrawled, brokenLinks: crawl.summary.brokenLinksCount },
    });

    return NextResponse.json({
      success: true,
      crawl: { ...crawl, pages: compactPages },
      savedAudit,
    });
  } catch (error) {
    await logSeoAction({
      actionType: "manual_technical_crawl",
      module: "crawler",
      status: "error",
      details: { message: error instanceof Error ? error.message : "Crawl failed" },
    });
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : "Crawl failed." },
      { status: 500 }
    );
  }
}
