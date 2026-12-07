import { NextResponse } from "next/server";
import { requireConsumerContext } from "@/lib/journey/auth-context";
import { validateCyclePayload } from "@/lib/journey/validation";

export async function GET() {
  const ctx = await requireConsumerContext();
  if (!ctx.ok) return ctx.response;
  const { data, error } = await ctx.client
    .from("cycle_records")
    .select("*")
    .eq("user_id", ctx.user.id)
    .order("period_start", { ascending: false });

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }
  return ctx.applyCookies(NextResponse.json({ success: true, records: data || [] }));
}

export async function POST(request) {
  const ctx = await requireConsumerContext();
  if (!ctx.ok) return ctx.response;

  const body = await request.json().catch(() => null);
  const v = validateCyclePayload(body);
  if (!v.ok) {
    return NextResponse.json({ success: false, message: v.message }, { status: 400 });
  }

  const { data, error } = await ctx.client
    .from("cycle_records")
    .insert([{ ...v.value, user_id: ctx.user.id }])
    .select()
    .single();

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }
  return ctx.applyCookies(NextResponse.json({ success: true, record: data }, { status: 201 }));
}

export async function PATCH(request) {
  const ctx = await requireConsumerContext();
  if (!ctx.ok) return ctx.response;

  const body = await request.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id.trim() : "";
  if (!id) {
    return NextResponse.json({ success: false, message: "Record ID required." }, { status: 400 });
  }

  const v = validateCyclePayload(body);
  if (!v.ok) {
    return NextResponse.json({ success: false, message: v.message }, { status: 400 });
  }

  const { data, error } = await ctx.client
    .from("cycle_records")
    .update({ ...v.value, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", ctx.user.id)
    .select()
    .maybeSingle();

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }
  if (!data) {
    return NextResponse.json({ success: false, message: "Cycle record not found." }, { status: 404 });
  }
  return ctx.applyCookies(NextResponse.json({ success: true, record: data }));
}

export async function DELETE(request) {
  const ctx = await requireConsumerContext();
  if (!ctx.ok) return ctx.response;
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ success: false, message: "Record ID required." }, { status: 400 });
  }

  const { data, error } = await ctx.client
    .from("cycle_records")
    .delete()
    .eq("id", id)
    .eq("user_id", ctx.user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }
  if (!data) {
    return NextResponse.json({ success: false, message: "Cycle record not found." }, { status: 404 });
  }
  return ctx.applyCookies(NextResponse.json({ success: true }));
}
