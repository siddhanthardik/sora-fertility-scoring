import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import { clearConsumerSessionCookies } from "@/lib/consumer-auth";
import { requireConsumerContext } from "@/lib/journey/auth-context";

export async function DELETE(request) {
  const ctx = await requireConsumerContext();
  if (!ctx.ok) return ctx.response;

  const body = await request.json().catch(() => null);
  if (body?.confirmationText !== "DELETE MY ACCOUNT") {
    return NextResponse.json(
      {
        success: false,
        message: 'Please type "DELETE MY ACCOUNT" to confirm permanent deletion.',
      },
      { status: 400 }
    );
  }

  if (!supabaseAdmin) {
    return NextResponse.json(
      { success: false, message: "Account deletion service is unavailable." },
      { status: 503 }
    );
  }

  // 1. Clean up all private storage objects for this user
  const { data: docs } = await ctx.client
    .from("health_documents")
    .select("storage_object_path")
    .eq("user_id", ctx.user.id);

  const paths = (docs || []).map((d) => d.storage_object_path).filter(Boolean);
  if (paths.length > 0) {
    await supabaseAdmin.storage.from("consumer-health-docs").remove(paths);
  }

  // 2. Delete Supabase Auth user (cascades all 6 consumer_* tables via ON DELETE CASCADE)
  const { error: deleteErr } = await supabaseAdmin.auth.admin.deleteUser(ctx.user.id);
  if (deleteErr) {
    return NextResponse.json(
      { success: false, message: deleteErr.message || "Unable to delete account." },
      { status: 500 }
    );
  }

  const response = NextResponse.json({
    success: true,
    message: "Your account and personal journey records have been permanently deleted.",
  });
  clearConsumerSessionCookies(response);
  return response;
}
