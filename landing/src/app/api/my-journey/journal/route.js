import { NextResponse } from "next/server";
import { requireConsumerContext } from "@/lib/journey/auth-context";
import { validateJournalPayload } from "@/lib/journey/validation";

export async function GET() {
  const ctx = await requireConsumerContext();
  if (!ctx.ok) return ctx.response;
  const { data, error } = await ctx.client
    .from("daily_journal_entries")
    .select("*")
    .eq("user_id", ctx.user.id)
    .order("entry_date", { ascending: false });

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }
  return ctx.applyCookies(NextResponse.json({ success: true, entries: data || [] }));
}

export async function POST(request) {
  const ctx = await requireConsumerContext();
  if (!ctx.ok) return ctx.response;

  const body = await request.json().catch(() => null);
  const v = validateJournalPayload(body);
  if (!v.ok) {
    return NextResponse.json({ success: false, message: v.message }, { status: 400 });
  }

  const { data, error } = await ctx.client
    .from("daily_journal_entries")
    .upsert(
      [{ ...v.value, user_id: ctx.user.id, updated_at: new Date().toISOString() }],
      { onConflict: "user_id,entry_date" }
    )
    .select()
    .single();

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }
  return ctx.applyCookies(NextResponse.json({ success: true, entry: data }, { status: 201 }));
}

export async function PATCH(request) {
  const ctx = await requireConsumerContext();
  if (!ctx.ok) return ctx.response;

  const body = await request.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id.trim() : "";
  if (!id) {
    return NextResponse.json({ success: false, message: "Entry ID required." }, { status: 400 });
  }

  const v = validateJournalPayload(body);
  if (!v.ok) {
    return NextResponse.json({ success: false, message: v.message }, { status: 400 });
  }

  const { data, error } = await ctx.client
    .from("daily_journal_entries")
    .update({ ...v.value, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", ctx.user.id)
    .select()
    .maybeSingle();

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }
  if (!data) {
    return NextResponse.json({ success: false, message: "Journal entry not found." }, { status: 404 });
  }
  return ctx.applyCookies(NextResponse.json({ success: true, entry: data }));
}

export async function DELETE(request) {
  const ctx = await requireConsumerContext();
  if (!ctx.ok) return ctx.response;
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ success: false, message: "Entry ID required." }, { status: 400 });
  }

  const { data, error } = await ctx.client
    .from("daily_journal_entries")
    .delete()
    .eq("id", id)
    .eq("user_id", ctx.user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }
  if (!data) {
    return NextResponse.json({ success: false, message: "Journal entry not found." }, { status: 404 });
  }
  return ctx.applyCookies(NextResponse.json({ success: true }));
}
