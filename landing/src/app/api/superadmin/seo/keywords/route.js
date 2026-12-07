import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "../../../../lib/superadminAuth";
import {
  classifySearchIntent,
  fetchGoogleAutocompleteSuggestions,
  fetchGoogleTrendsRss,
  inferPriority,
  inferTopicClusterAndTarget,
} from "../../../../../lib/seo-command/keywords";
import { getSearchConsoleDashboardData } from "../../../../../lib/seo-command/gsc-client";
import { getGoogleConnectionStatus } from "../../../../../lib/seo-command/google-auth";
import { getSeoSupabaseClient, logSeoAction } from "../../../../../lib/seo-command/logger";

export async function GET(request) {
  const auth = await authorizeSuperadminRequest(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const suggestQuery = searchParams.get("suggest");
  const loadTrends = searchParams.get("trends") === "1";

  const supabase = getSeoSupabaseClient();
  let savedKeywords = [];
  if (supabase) {
    const { data } = await supabase
      .from("seo_keyword_projects")
      .select("*")
      .order("updated_at", { ascending: false })
      .limit(100);
    savedKeywords = data || [];
  }

  let autocomplete = null;
  if (suggestQuery) {
    autocomplete = await fetchGoogleAutocompleteSuggestions(suggestQuery, { country: "in", language: "en" });
  }

  let trends = null;
  if (loadTrends) {
    trends = await fetchGoogleTrendsRss({ geo: "IN" });
  }

  const gscStatus = getGoogleConnectionStatus();

  return NextResponse.json({
    success: true,
    savedKeywords,
    autocomplete,
    trends,
    gscConnected: gscStatus.gscConfigured,
    disclaimer: "Search intent and topic clusters are rule-based inferences. Paid search volume, CPC, and keyword difficulty are not used or fabricated.",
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

  // Optional: import actual queries from GSC when connected
  if (body.action === "sync_gsc") {
    const gsc = await getSearchConsoleDashboardData({ days: 28 });
    if (!gsc.connected) {
      return NextResponse.json({ success: false, status: "disconnected", message: gsc.reason }, { status: 400 });
    }
    const rows = (gsc.data?.queries || []).slice(0, 30).map((q) => {
      const intent = classifySearchIntent(q.query);
      const { topicCluster, targetUrl } = inferTopicClusterAndTarget(q.query);
      return {
        keyword: q.query,
        source: "gsc",
        search_intent: intent,
        topic_cluster: topicCluster,
        target_url: targetUrl,
        gsc_clicks: q.clicks,
        gsc_impressions: q.impressions,
        gsc_ctr: Number((q.ctr || 0).toFixed(4)),
        gsc_position: Number((q.position || 0).toFixed(2)),
        priority: inferPriority({ impressions: q.impressions, ctr: q.ctr, position: q.position, intent }),
      };
    });

    if (rows.length > 0) {
      const { error } = await supabase.from("seo_keyword_projects").upsert(rows, { onConflict: "keyword" });
      if (error) {
        return NextResponse.json({ success: false, message: error.message }, { status: 500 });
      }
    }

    await logSeoAction({
      actionType: "sync_gsc_keywords",
      module: "keywords",
      details: { importedCount: rows.length },
    });

    return NextResponse.json({ success: true, importedCount: rows.length });
  }

  const keyword = String(body.keyword || "").trim();
  if (!keyword) {
    return NextResponse.json({ success: false, message: "Keyword is required." }, { status: 400 });
  }

  const intent = body.search_intent || classifySearchIntent(keyword);
  const inferred = inferTopicClusterAndTarget(keyword);

  const payload = {
    keyword,
    source: body.source || "manual",
    search_intent: intent,
    topic_cluster: body.topic_cluster || inferred.topicCluster,
    target_url: body.target_url || inferred.targetUrl,
    related_questions: Array.isArray(body.related_questions) ? body.related_questions.slice(0, 10) : [],
    content_gap_notes: body.content_gap_notes || null,
    priority: body.priority || inferPriority({ intent }),
  };

  const { data, error } = await supabase
    .from("seo_keyword_projects")
    .upsert(payload, { onConflict: "keyword" })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }

  await logSeoAction({
    actionType: "save_keyword",
    module: "keywords",
    details: { keyword, source: payload.source },
  });

  return NextResponse.json({ success: true, keyword: data });
}

export async function DELETE(request) {
  const auth = await authorizeSuperadminRequest(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ success: false, message: "Keyword id is required." }, { status: 400 });
  }

  const supabase = getSeoSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ success: false, message: "Supabase not configured." }, { status: 500 });
  }

  const { error } = await supabase.from("seo_keyword_projects").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
