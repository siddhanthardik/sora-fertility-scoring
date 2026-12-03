import { NextResponse } from "next/server";
import { requireConsumerContext } from "@/lib/journey/auth-context";

export async function GET(request, { params }) {
  const ctx = await requireConsumerContext();
  if (!ctx.ok) return ctx.response;

  const { id } = await params;
  const { data: doc, error } = await ctx.client
    .from("health_documents")
    .select("id, user_id, storage_bucket, storage_object_path, file_name")
    .eq("id", id)
    .eq("user_id", ctx.user.id)
    .maybeSingle();

  if (error || !doc) {
    return NextResponse.json({ success: false, message: "Document not found." }, { status: 404 });
  }

  // Enforce path prefix ownership check before generating 120s signed URL
  if (!doc.storage_object_path.startsWith(`${ctx.user.id}/`)) {
    return NextResponse.json({ success: false, message: "Access denied." }, { status: 403 });
  }

  const { data: signed, error: signErr } = await ctx.client.storage
    .from(doc.storage_bucket || "consumer-health-docs")
    .createSignedUrl(doc.storage_object_path, 120);

  if (signErr || !signed?.signedUrl) {
    return NextResponse.json(
      { success: false, message: "Unable to generate download link." },
      { status: 500 }
    );
  }

  return ctx.applyCookies(
    NextResponse.json({
      success: true,
      signedUrl: signed.signedUrl,
      fileName: doc.file_name,
    })
  );
}
