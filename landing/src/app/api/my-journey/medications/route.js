import { NextResponse } from "next/server";
import { requireConsumerContext } from "@/lib/journey/auth-context";
import { validateMedicationPayload } from "@/lib/journey/validation";

export async function GET() {
  const ctx = await requireConsumerContext();
  if (!ctx.ok) return ctx.response;
  const { data, error } = await ctx.client
    .from("medication_records")
    .select("*")
    .eq("user_id", ctx.user.id)
    .order("start_date", { ascending: false });

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }
  return ctx.applyCookies(NextResponse.json({ success: true, records: data || [] }));
}

export async function POST(request) {
  const ctx = await requireConsumerContext();
  if (!ctx.ok) return ctx.response;

  const body = await request.json().catch(() => null);
  const v = validateMedicationPayload(body);
  if (!v.ok) {
    return NextResponse.json({ success: false, message: v.message }, { status: 400 });
  }

  const { data, error } = await ctx.client
    .from("medication_records")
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
    return NextResponse.json({ success: false, message: "Valid record ID required." }, { status: 400 });
  }

  let updates;
  if (body.medication_name !== undefined || body.start_date !== undefined) {
    const v = validateMedicationPayload(body);
    if (!v.ok) {
      return NextResponse.json({ success: false, message: v.message }, { status: 400 });
    }
    updates = { ...v.value, updated_at: new Date().toISOString() };
  } else {
    if (!["active", "completed"].includes(body.status)) {
      return NextResponse.json({ success: false, message: "Valid record ID and status required." }, { status: 400 });
    }
    updates = { status: body.status, updated_at: new Date().toISOString() };
  }

  const { data, error } = await ctx.client
    .from("medication_records")
    .update(updates)
    .eq("id", id)
    .eq("user_id", ctx.user.id)
    .select()
    .maybeSingle();

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }
  if (!data) {
    return NextResponse.json({ success: false, message: "Medication record not found." }, { status: 404 });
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
    .from("medication_records")
    .delete()
    .eq("id", id)
    .eq("user_id", ctx.user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }
  if (!data) {
    return NextResponse.json({ success: false, message: "Medication record not found." }, { status: 404 });
  }
  return ctx.applyCookies(NextResponse.json({ success: true }));
}
