import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "@/app/lib/superadminAuth";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import {
  buildSafeStoragePath,
  mapDbProductToAdminDTO,
  validateCoverImageUpload,
} from "@/lib/commerce/admin";

export const dynamic = "force-dynamic";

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
        { success: false, message: "No cover image file provided." },
        { status: 400 }
      );
    }

    const buffer = new Uint8Array(await file.arrayBuffer());
    const validation = validateCoverImageUpload({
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
      prefix: "product-covers",
    });

    const { error: uploadErr } = await supabaseAdmin.storage
      .from("blog_images")
      .upload(objectPath, buffer, {
        contentType: validation.contentType,
        upsert: false,
      });

    if (uploadErr) {
      return NextResponse.json(
        { success: false, message: "Cover upload failed: " + uploadErr.message },
        { status: 500 }
      );
    }

    const { data: publicUrlData } = supabaseAdmin.storage
      .from("blog_images")
      .getPublicUrl(objectPath);

    const { data: updated, error: updateErr } = await supabaseAdmin
      .from("consumer_products")
      .update({
        cover_image_url: publicUrlData.publicUrl,
        updated_at: new Date().toISOString(),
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
        coverUrl: publicUrlData.publicUrl,
        product: mapDbProductToAdminDTO(updated),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Superadmin product cover upload error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to upload cover image." },
      { status: 500 }
    );
  }
}
