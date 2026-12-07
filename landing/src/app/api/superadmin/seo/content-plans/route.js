import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "../../../../lib/superadminAuth";
import { getSeoSupabaseClient, logSeoAction } from "../../../../../lib/seo-command/logger";

const VALID_STATUSES = ["idea", "planned", "drafted", "reviewed", "approved", "published"];

export async function GET(request) {
  const auth = await authorizeSuperadminRequest(request);
  if (!auth.ok) return auth.response;

  const supabase = getSeoSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ success: true, plans: [] });
  }

  const { data, error } = await supabase
    .from("seo_content_plans")
    .select("*")
    .order("updated_at", { ascending: false })
    .limit(100);

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, plans: data || [] });
}

export async function POST(request) {
  const auth = await authorizeSuperadminRequest(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  const supabase = getSeoSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ success: false, message: "Supabase not configured." }, { status: 500 });
  }

  const body = await request.json().catch(() => ({}));
  const topic = String(body.topic || "").trim();
  const primaryQuery = String(body.primary_query || "").trim();
  if (!topic || !primaryQuery) {
    return NextResponse.json({ success: false, message: "Topic and primary_query are required." }, { status: 400 });
  }

  const requestedStatus = VALID_STATUSES.includes(body.status) ? body.status : "idea";
  if (requestedStatus === "approved" || requestedStatus === "published") {
    return NextResponse.json(
      { success: false, message: "New medical content plans cannot bypass review and start as approved or published." },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("seo_content_plans")
    .insert({
      topic,
      primary_query: primaryQuery,
      search_intent: body.search_intent || "informational",
      target_url: body.target_url || null,
      status: requestedStatus,
      content_brief: body.content_brief || null,
      suggested_headings: Array.isArray(body.suggested_headings) ? body.suggested_headings : [],
      required_medical_references: Array.isArray(body.required_medical_references) ? body.required_medical_references : [],
      internal_links: Array.isArray(body.internal_links) ? body.internal_links : [],
      actor_verified_by: "superadmin_session",
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }

  await logSeoAction({
    actionType: "create_content_plan",
    module: "content_planner",
    details: { topic, status: requestedStatus },
  });

  return NextResponse.json({ success: true, plan: data });
}

export async function PATCH(request) {
  const auth = await authorizeSuperadminRequest(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  const supabase = getSeoSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ success: false, message: "Supabase not configured." }, { status: 500 });
  }

  const body = await request.json().catch(() => ({}));
  if (!body.id) {
    return NextResponse.json({ success: false, message: "Plan id is required." }, { status: 400 });
  }

  const updates = { actor_verified_by: "superadmin_session" };
  if (body.status !== undefined) {
    if (!VALID_STATUSES.includes(body.status)) {
      return NextResponse.json({ success: false, message: "Invalid workflow status." }, { status: 400 });
    }
    updates.status = body.status;
    if (body.status === "reviewed") {
      updates.reviewed_by = String(body.reviewed_by || "superadmin").trim();
    }
    if (body.status === "approved") {
      updates.approved_by = String(body.approved_by || "superadmin").trim();
      updates.approved_at = new Date().toISOString();
    }
  }
  if (body.content_brief !== undefined) updates.content_brief = body.content_brief;
  if (body.target_url !== undefined) updates.target_url = body.target_url;
  if (body.published_blog_slug !== undefined) updates.published_blog_slug = body.published_blog_slug;

  const { data, error } = await supabase
    .from("seo_content_plans")
    .update(updates)
    .eq("id", body.id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }

  await logSeoAction({
    actionType: "update_content_plan",
    module: "content_planner",
    details: { id: body.id, status: updates.status },
  });

  return NextResponse.json({ success: true, plan: data });
}
