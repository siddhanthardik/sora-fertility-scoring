import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "../../../../lib/superadminAuth";
import {
  classifySearchIntent,
  fetchGoogleAutocompleteSuggestions,
  fetchGoogleTrendsRss,
  inferPriority,
  inferTopicClusterAndTarget,
  normalizeKeywordValue,
  upsertKeywordRecord,
} from "../../../../../lib/seo-command/keywords";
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

  return NextResponse.json({
    success: true,
    savedKeywords,
    autocomplete,
    trends,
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

  const keyword = normalizeKeywordValue(body.keyword);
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

  const { data, error } = await upsertKeywordRecord(supabase, payload);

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
