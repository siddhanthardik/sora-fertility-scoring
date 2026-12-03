import crypto from "crypto";
import { NextResponse } from "next/server";
import { requireConsumerContext } from "@/lib/journey/auth-context";
import {
  ALLOWED_DOC_MIME_TYPES,
  ALLOWED_DOC_TYPES,
  isValidIsoDate,
  MAX_DOC_SIZE_BYTES,
  sanitizeFileName,
} from "@/lib/journey/validation";

const BUCKET = "consumer-health-docs";

export async function GET() {
  const ctx = await requireConsumerContext();
  if (!ctx.ok) return ctx.response;

  const { data, error } = await ctx.client
    .from("health_documents")
    .select("id, file_name, mime_type, file_size_bytes, document_type, document_date, notes, created_at")
    .eq("user_id", ctx.user.id)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }
  return ctx.applyCookies(NextResponse.json({ success: true, documents: data || [] }));
}

export async function POST(request) {
  const ctx = await requireConsumerContext();
  if (!ctx.ok) return ctx.response;

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ success: false, message: "Invalid multipart upload." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!file || typeof file.arrayBuffer !== "function") {
    return NextResponse.json({ success: false, message: "Please select a file to upload." }, { status: 400 });
  }

  if (!ALLOWED_DOC_MIME_TYPES.has(file.type)) {
    return NextResponse.json(
      { success: false, message: "Only PDF, JPEG, PNG, and WebP files are permitted." },
      { status: 400 }
    );
  }

  if (file.size <= 0 || file.size > MAX_DOC_SIZE_BYTES) {
    return NextResponse.json(
      { success: false, message: "File size must be between 1 byte and 10 MB." },
      { status: 400 }
    );
  }

  const docTypeRaw = String(formData.get("document_type") || "lab_report");
  const document_type = ALLOWED_DOC_TYPES.has(docTypeRaw) ? docTypeRaw : "other";
  const docDateRaw = String(formData.get("document_date") || "").trim();
  const document_date = isValidIsoDate(docDateRaw) ? docDateRaw : null;
  const notesRaw = String(formData.get("notes") || "").trim().slice(0, 1000) || null;

  const safeName = sanitizeFileName(file.name);
  const docId = crypto.randomUUID();
  const storagePath = `${ctx.user.id}/${docId}_${safeName}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadError } = await ctx.client.storage
    .from(BUCKET)
    .upload(storagePath, buffer, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    return NextResponse.json(
      { success: false, message: uploadError.message || "Failed to upload document." },
      { status: 400 }
    );
  }

  const { data, error: dbError } = await ctx.client
    .from("health_documents")
    .insert([
      {
        id: docId,
        user_id: ctx.user.id,
        storage_bucket: BUCKET,
        storage_object_path: storagePath,
        file_name: safeName,
        mime_type: file.type,
        file_size_bytes: file.size,
        document_type,
        document_date,
        notes,
      },
    ])
    .select("id, file_name, mime_type, file_size_bytes, document_type, document_date, notes, created_at")
    .single();

  if (dbError) {
    await ctx.client.storage.from(BUCKET).remove([storagePath]);
    return NextResponse.json({ success: false, message: dbError.message }, { status: 400 });
  }

  return ctx.applyCookies(NextResponse.json({ success: true, document: data }, { status: 201 }));
}

export async function DELETE(request) {
  const ctx = await requireConsumerContext();
  if (!ctx.ok) return ctx.response;
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ success: false, message: "Document ID required." }, { status: 400 });
  }

  const { data: doc } = await ctx.client
    .from("health_documents")
    .select("id, storage_object_path")
    .eq("id", id)
    .eq("user_id", ctx.user.id)
    .maybeSingle();

  if (!doc) {
    return NextResponse.json({ success: false, message: "Document not found." }, { status: 404 });
  }

  await ctx.client.storage.from(BUCKET).remove([doc.storage_object_path]);

  const { error } = await ctx.client
    .from("health_documents")
    .delete()
    .eq("id", id)
    .eq("user_id", ctx.user.id);

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }
  return ctx.applyCookies(NextResponse.json({ success: true }));
}
