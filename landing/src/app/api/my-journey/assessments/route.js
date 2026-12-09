import { NextResponse } from "next/server";
import { requireConsumerContext } from "@/lib/journey/auth-context";
import {
  ALLOWED_ASSESSMENT_TYPES,
  validateAssessmentSavePayload,
} from "@/lib/journey/assessments";

export async function GET(request) {
  const ctx = await requireConsumerContext();
  if (!ctx.ok) return ctx.response;

  const { searchParams } = new URL(request.url);
  const typeParam = String(searchParams.get("type") || "").trim().toLowerCase();

  let query = ctx.client
    .from("consumer_assessment_results")
    .select("*")
    .eq("user_id", ctx.user.id)
    .order("completed_at", { ascending: false });

  if (typeParam && ALLOWED_ASSESSMENT_TYPES.has(typeParam)) {
    query = query.eq("assessment_type", typeParam);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 400 }
    );
  }

  return ctx.applyCookies(
    NextResponse.json({ success: true, results: data || [] })
  );
}

export async function POST(request) {
  const ctx = await requireConsumerContext();
  if (!ctx.ok) return ctx.response;

  const body = await request.json().catch(() => null);
  const validation = validateAssessmentSavePayload(body);
  if (!validation.ok) {
    return NextResponse.json(
      { success: false, message: validation.message },
      { status: 400 }
    );
  }

  // Prevent duplicate submission if submission_key was already saved for this user
  if (validation.value.submission_key) {
    const { data: existing } = await ctx.client
      .from("consumer_assessment_results")
      .select("*")
      .eq("user_id", ctx.user.id)
      .eq("assessment_type", validation.value.assessment_type)
      .eq("submission_key", validation.value.submission_key)
      .maybeSingle();

    if (existing) {
      return ctx.applyCookies(
        NextResponse.json({
          success: true,
          deduplicated: true,
          result: existing,
        })
      );
    }
  }

  const { data, error } = await ctx.client
    .from("consumer_assessment_results")
    .insert([
      {
        ...validation.value,
        user_id: ctx.user.id,
      },
    ])
    .select()
    .single();

  if (error) {
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 400 }
    );
  }

  return ctx.applyCookies(
    NextResponse.json({ success: true, result: data }, { status: 201 })
  );
}
