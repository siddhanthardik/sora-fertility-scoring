import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "@/app/lib/superadminAuth";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import {
  buildSafeStoragePath,
  mapDbProductToAdminDTO,
  sanitizeFilename,
  validateProductFileUpload,
} from "@/lib/commerce/admin";

export const dynamic = "force-dynamic";

export async function GET(request, { params }) {
  const auth = await authorizeSuperadminRequest(request);
  if (!auth.ok) return auth.response;

  if (!supabaseAdmin) {
    return NextResponse.json(
      { success: false, message: "Database client is not configured." },
      { status: 503 }
    );
  }

  try {
    const { id } = await params;
    const { data: product } = await supabaseAdmin
      .from("consumer_products")
      .select("id, storage_bucket, storage_object_path, metadata")
      .eq("id", id)
      .maybeSingle();

    if (!product || !product.storage_object_path) {
      return NextResponse.json(
        { success: false, message: "No downloadable file is attached to this product." },
        { status: 404 }
      );
    }

    const bucket = product.storage_bucket || "consumer-products";
    const { data, error } = await supabaseAdmin.storage
      .from(bucket)
      .createSignedUrl(product.storage_object_path, 120);

    if (error || !data?.signedUrl) {
      return NextResponse.json(
        { success: false, message: "Unable to generate signed preview URL." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        signedUrl: data.signedUrl,
        expiresInSeconds: 120,
        fileInfo: product.metadata?.file_info || null,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Superadmin product file GET error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to generate file preview." },
      { status: 500 }
    );
  }
}

export async function POST(request, { params }) {
  const auth = await authorizeSuperadminRequest(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  if (!supabaseAdmin) {
    return NextResponse.json(
      { success: false, message: "Database client is not configured." },
      { status: 503 }
    );
  }

  try {
    const { id } = await params;
    const { data: product, error: findErr } = await supabaseAdmin
      .from("consumer_products")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (findErr || !product) {
      return NextResponse.json(
        { success: false, message: "Product not found." },
        { status: 404 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    if (!file || typeof file.arrayBuffer !== "function") {
      return NextResponse.json(
        { success: false, message: "No product file provided." },
        { status: 400 }
      );
    }

    const buffer = new Uint8Array(await file.arrayBuffer());
    const validation = validateProductFileUpload({
      fileName: file.name,
      mimeType: file.type,
      sizeBytes: file.size ?? buffer.byteLength,
      buffer,
    });

    if (!validation.ok) {
      return NextResponse.json(
        { success: false, message: validation.message },
        { status: validation.status || 400 }
      );
    }

    const objectPath = buildSafeStoragePath({
      productId: id,
      extension: validation.extension,
      prefix: "products",
    });

    const { error: uploadErr } = await supabaseAdmin.storage
      .from("consumer-products")
      .upload(objectPath, buffer, {
        contentType: validation.contentType,
        upsert: false,
      });

    if (uploadErr) {
      return NextResponse.json(
        { success: false, message: "File upload failed: " + uploadErr.message },
        { status: 500 }
      );
    }

    const existingMeta =
      product.metadata && typeof product.metadata === "object" && !Array.isArray(product.metadata)
        ? { ...product.metadata }
        : {};
    const existingVersions = Array.isArray(existingMeta.file_versions)
      ? existingMeta.file_versions
      : [];

    const uploadedAt = new Date().toISOString();
    const fileInfo = {
      fileName: sanitizeFilename(file.name),
      sizeBytes: buffer.byteLength,
      mimeType: validation.contentType,
      extension: validation.extension,
      uploadedAt,
      version: existingVersions.length + 1,
    };

    const nextVersions = [fileInfo, ...existingVersions].slice(0, 20);
    existingMeta.file_info = fileInfo;
    existingMeta.file_versions = nextVersions;

    const { data: updated, error: updateErr } = await supabaseAdmin
      .from("consumer_products")
      .update({
        storage_bucket: "consumer-products",
        storage_object_path: objectPath,
        metadata: existingMeta,
        updated_at: uploadedAt,
      })
      .eq("id", id)
      .select()
      .single();

    if (updateErr) {
      return NextResponse.json(
        { success: false, message: updateErr.message },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        fileInfo,
        product: mapDbProductToAdminDTO(updated),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Superadmin product file POST error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to upload product file." },
      { status: 500 }
    );
  }
}
