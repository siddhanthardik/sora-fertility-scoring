import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "../../../lib/superadminAuth";
import { supabaseAdmin } from "../../../lib/supabaseClient";

const ALLOWED_IMAGE_TYPES = new Map([
  ["image/png", "png"],
  ["image/jpeg", "jpg"],
  ["image/webp", "webp"],
  ["image/gif", "gif"],
]);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(request) {
  const auth = await authorizeSuperadminRequest(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  if (!supabaseAdmin) {
    return NextResponse.json(
      { success: false, message: "Database service unavailable." },
      { status: 503 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || typeof file.arrayBuffer !== "function") {
      return NextResponse.json(
        { success: false, message: "No file provided" },
        { status: 400 }
      );
    }

    const ext = ALLOWED_IMAGE_TYPES.get(file.type);
    if (!ext) {
      return NextResponse.json(
        { success: false, message: "Only PNG, JPG, WEBP, and GIF images are allowed." },
        { status: 400 }
      );
    }

    const buffer = await file.arrayBuffer();
    if (buffer.byteLength === 0 || buffer.byteLength > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { success: false, message: "Image must be between 1 byte and 5 MB." },
        { status: 400 }
      );
    }

    const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}.${ext}`;

    const { error } = await supabaseAdmin.storage
      .from("blog_images")
      .upload(fileName, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (error) {
      console.error("Supabase Storage Error:", error);
      return NextResponse.json(
        { success: false, message: "Upload failed: " + error.message },
        { status: 500 }
      );
    }

    const { data: publicUrlData } = supabaseAdmin.storage
      .from("blog_images")
      .getPublicUrl(fileName);

    return NextResponse.json(
      {
        success: true,
        url: publicUrlData.publicUrl,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Upload Error:", error);
    return NextResponse.json(
      { success: false, message: "Internal server error", error: error.message },
      { status: 500 }
    );
  }
}
