import { NextResponse } from "next/server";
import { requireConsumerContext } from "@/lib/journey/auth-context";
import { validateAppointmentPayload } from "@/lib/journey/validation";

export async function GET() {
  const ctx = await requireConsumerContext();
  if (!ctx.ok) return ctx.response;

  const { data, error } = await ctx.client
    .from("consumer_appointments")
    .select("*")
    .eq("user_id", ctx.user.id)
    .order("appointment_at", { ascending: true });

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }
  return ctx.applyCookies(NextResponse.json({ success: true, appointments: data || [] }));
}

export async function POST(request) {
  const ctx = await requireConsumerContext();
  if (!ctx.ok) return ctx.response;

  const body = await request.json().catch(() => null);
  const v = validateAppointmentPayload(body);
  if (!v.ok) {
    return NextResponse.json({ success: false, message: v.message }, { status: 400 });
  }

  const { data, error } = await ctx.client
    .from("consumer_appointments")
    .insert([{ ...v.value, user_id: ctx.user.id }])
    .select()
    .single();

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }
  return ctx.applyCookies(NextResponse.json({ success: true, appointment: data }, { status: 201 }));
}

export async function PATCH(request) {
  const ctx = await requireConsumerContext();
  if (!ctx.ok) return ctx.response;

  const body = await request.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id.trim() : "";
  if (!id) {
    return NextResponse.json({ success: false, message: "Valid appointment ID required." }, { status: 400 });
  }

  let updates;
  if (body.doctor_or_clinic !== undefined || body.appointment_at !== undefined) {
    const v = validateAppointmentPayload(body);
    if (!v.ok) {
      return NextResponse.json({ success: false, message: v.message }, { status: 400 });
    }
    updates = { ...v.value, updated_at: new Date().toISOString() };
  } else {
    if (!["upcoming", "completed", "cancelled"].includes(body.status)) {
      return NextResponse.json({ success: false, message: "Valid appointment ID and status required." }, { status: 400 });
    }
    updates = { status: body.status, updated_at: new Date().toISOString() };
  }

  const { data, error } = await ctx.client
    .from("consumer_appointments")
    .update(updates)
    .eq("id", id)
    .eq("user_id", ctx.user.id)
    .select()
    .maybeSingle();

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }
  if (!data) {
    return NextResponse.json({ success: false, message: "Appointment not found." }, { status: 404 });
  }
  return ctx.applyCookies(NextResponse.json({ success: true, appointment: data }));
}

export async function DELETE(request) {
  const ctx = await requireConsumerContext();
  if (!ctx.ok) return ctx.response;
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ success: false, message: "Appointment ID required." }, { status: 400 });
  }

  const { data, error } = await ctx.client
    .from("consumer_appointments")
    .delete()
    .eq("id", id)
    .eq("user_id", ctx.user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }
  if (!data) {
    return NextResponse.json({ success: false, message: "Appointment not found." }, { status: 404 });
  }
  return ctx.applyCookies(NextResponse.json({ success: true }));
}
