import { NextResponse } from "next/server";
import { requireConsumerContext } from "@/lib/journey/auth-context";

export async function GET() {
  const ctx = await requireConsumerContext();
  if (!ctx.ok) return ctx.response;

  const { data, error } = await ctx.client
    .from("consumer_profiles")
    .select("*")
    .eq("user_id", ctx.user.id)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }

  return ctx.applyCookies(
    NextResponse.json({
      success: true,
      email: ctx.user.email,
      profile: data || {
        user_id: ctx.user.id,
        display_name: ctx.user.user_metadata?.display_name || "",
        timezone: "Asia/Kolkata",
        locale: "en-IN",
      },
    })
  );
}

export async function PATCH(request) {
  const ctx = await requireConsumerContext();
  if (!ctx.ok) return ctx.response;

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ success: false, message: "Invalid profile payload." }, { status: 400 });
  }

  const display_name =
    typeof body.display_name === "string" ? body.display_name.trim().slice(0, 80) || null : null;
  const timezone =
    typeof body.timezone === "string" && body.timezone.trim()
      ? body.timezone.trim().slice(0, 64)
      : "Asia/Kolkata";
  const locale =
    typeof body.locale === "string" && body.locale.trim()
      ? body.locale.trim().slice(0, 20)
      : "en-IN";

  const { data, error } = await ctx.client
    .from("consumer_profiles")
    .upsert(
      [
        {
          user_id: ctx.user.id,
          display_name,
          timezone,
          locale,
          updated_at: new Date().toISOString(),
        },
      ],
      { onConflict: "user_id" }
    )
    .select()
    .single();

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }

  return ctx.applyCookies(NextResponse.json({ success: true, profile: data }));
}
