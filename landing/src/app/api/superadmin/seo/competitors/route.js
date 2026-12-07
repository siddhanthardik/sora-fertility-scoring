import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "../../../../lib/superadminAuth";
import {
  analyzeCompetitorDomain,
  normalizeCompetitorDomain,
} from "../../../../../lib/seo-command/competitors";
import { getSeoSupabaseClient, logSeoAction } from "../../../../../lib/seo-command/logger";

export async function GET(request) {
  const auth = await authorizeSuperadminRequest(request);
  if (!auth.ok) return auth.response;

  const supabase = getSeoSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ success: true, competitors: [] });
  }

  const { data, error } = await supabase
    .from("seo_competitors")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, competitors: data || [] });
}

export async function POST(request) {
  const auth = await authorizeSuperadminRequest(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  const supabase = getSeoSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ success: false, message: "Supabase not configured." }, { status: 500 });
  }

  const body = await request.json().catch(() => ({}));

  if (body.action === "crawl") {
    try {
      const domain = normalizeCompetitorDomain(body.domain);
      const summary = await analyzeCompetitorDomain(domain, { maxPages: 10, delayMs: 350 });

      const { data, error } = await supabase
        .from("seo_competitors")
        .update({
          last_crawled_at: summary.crawledAt,
          last_crawl_summary: summary,
        })
        .eq("domain", domain)
        .select()
        .single();

      if (error) {
        return NextResponse.json({ success: false, message: error.message }, { status: 500 });
      }

      await logSeoAction({
        actionType: "crawl_competitor_public_pages",
        module: "competitors",
        details: { domain, pagesAnalyzed: summary.pagesAnalyzed },
      });

      return NextResponse.json({ success: true, competitor: data, summary });
    } catch (error) {
      return NextResponse.json(
        { success: false, message: error instanceof Error ? error.message : "Competitor crawl failed." },
        { status: 400 }
      );
    }
  }

  try {
    const domain = normalizeCompetitorDomain(body.domain);
    const { data, error } = await supabase
      .from("seo_competitors")
      .upsert(
        {
          domain,
          label: body.label ? String(body.label).trim().slice(0, 120) : domain,
          notes: body.notes ? String(body.notes).trim().slice(0, 500) : null,
          is_active: true,
        },
        { onConflict: "domain" }
      )
      .select()
      .single();

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }

    await logSeoAction({
      actionType: "add_competitor",
      module: "competitors",
      details: { domain },
    });

    return NextResponse.json({ success: true, competitor: data });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : "Invalid domain." },
      { status: 400 }
    );
  }
}

export async function DELETE(request) {
  const auth = await authorizeSuperadminRequest(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ success: false, message: "Competitor id is required." }, { status: 400 });
  }

  const supabase = getSeoSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ success: false, message: "Supabase not configured." }, { status: 500 });
  }

  const { error } = await supabase.from("seo_competitors").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
