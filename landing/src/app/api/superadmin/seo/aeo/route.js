import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "../../../../lib/superadminAuth";
import {
  analyzePageAeo,
  INITIAL_AEO_TARGET_ROUTES,
} from "../../../../../lib/seo-command/aeo-analyzer";
import {
  DEFAULT_ALLOWED_HOSTNAMES,
  DEFAULT_MAX_HTML_BYTES,
  readResponseTextWithLimit,
  safeFetchWithRedirects,
} from "../../../../../lib/seo-command/crawler";
import { getSeoSupabaseClient, logSeoAction } from "../../../../../lib/seo-command/logger";

export async function GET(request) {
  const auth = await authorizeSuperadminRequest(request);
  if (!auth.ok) return auth.response;

  const supabase = getSeoSupabaseClient();
  let latestAeoAudit = null;
  if (supabase) {
    const { data } = await supabase
      .from("seo_audit_history")
      .select("id, aeo_summary, completed_at, created_at")
      .in("audit_type", ["aeo", "combined"])
      .order("created_at", { ascending: false })
      .limit(1);
    latestAeoAudit = data?.[0] || null;
  }

  return NextResponse.json({
    success: true,
    targetRoutes: INITIAL_AEO_TARGET_ROUTES,
    latestAeoAudit,
    disclaimer: "AEO readiness score is an editorial heuristic and does not predict or guarantee AI search citations.",
  });
}

export async function POST(request) {
  const auth = await authorizeSuperadminRequest(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => ({}));
  const routes = Array.isArray(body.routes) && body.routes.length > 0
    ? body.routes.filter((r) => typeof r === "string" && r.startsWith("/")).slice(0, 12)
    : INITIAL_AEO_TARGET_ROUTES;

  const results = [];
  for (let i = 0; i < routes.length; i++) {
    const route = routes[i];
    const targetUrl = `https://www.sorafertility.com${route}`;
    if (i > 0) {
      await new Promise((r) => setTimeout(r, 250));
    }
    try {
      const { response, finalUrl } = await safeFetchWithRedirects(targetUrl, {
        allowedHostnames: DEFAULT_ALLOWED_HOSTNAMES,
      });
      const html = await readResponseTextWithLimit(response, DEFAULT_MAX_HTML_BYTES);
      const analysis = analyzePageAeo({ url: finalUrl, html });
      results.push({ route, status: response.status, ...analysis });
    } catch (error) {
      results.push({
        route,
        url: targetUrl,
        status: 0,
        score: 0,
        error: error instanceof Error ? error.message : "Fetch failed",
        recommendations: [],
        disclaimer: "AEO readiness score is an editorial heuristic and does not predict or guarantee AI search citations.",
      });
    }
  }

  const avgScore = results.length
    ? Math.round(results.reduce((s, r) => s + (r.score || 0), 0) / results.length)
    : 0;

  const aeoSummary = {
    analyzedAt: new Date().toISOString(),
    averageScore: avgScore,
    pagesAnalyzed: results.length,
    results,
  };

  const supabase = getSeoSupabaseClient();
  if (supabase) {
    await supabase.from("seo_audit_history").insert({
      audit_type: "aeo",
      target_domain: "https://www.sorafertility.com",
      status: "completed",
      pages_crawled: results.length,
      aeo_summary: aeoSummary,
      initiated_by: "superadmin",
      actor_verified_by: "superadmin_session",
      completed_at: aeoSummary.analyzedAt,
    });
  }

  await logSeoAction({
    actionType: "run_aeo_analysis",
    module: "aeo",
    details: { pagesAnalyzed: results.length, averageScore: avgScore },
  });

  return NextResponse.json({ success: true, aeoSummary });
}
