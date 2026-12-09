import { NextResponse } from "next/server";
import { requireConsumerContext } from "@/lib/journey/auth-context";

export async function GET(_request, context) {
  const ctx = await requireConsumerContext();
  if (!ctx.ok) return ctx.response;

  const params = await context.params;
  const id = typeof params?.id === "string" ? params.id.trim() : "";
  if (!id) {
    return NextResponse.json(
      { success: false, message: "Assessment result ID is required." },
      { status: 400 }
    );
  }

  const { data, error } = await ctx.client
    .from("consumer_assessment_results")
    .select("*")
    .eq("id", id)
    .eq("user_id", ctx.user.id)
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 400 }
    );
  }
  if (!data) {
    return NextResponse.json(
      { success: false, message: "Assessment result not found." },
      { status: 404 }
    );
  }

  return ctx.applyCookies(NextResponse.json({ success: true, result: data }));
}
