import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "../../../lib/superadminAuth";
import { supabaseAdmin } from "../../../lib/supabaseClient";
import { recordAdminAuditEvent } from "@/lib/operations";

export async function GET(request) {
  const auth = await authorizeSuperadminRequest(request);
  if (!auth.ok) return auth.response;

  if (!supabaseAdmin) {
    return NextResponse.json(
      { success: false, message: "Database service unavailable." },
      { status: 503 }
    );
  }

  const { data, error } = await supabaseAdmin
    .from("blog_posts")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, blogs: data || [] }, { status: 200 });
}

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
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { success: false, message: "Invalid blog payload." },
        { status: 400 }
      );
    }

    const {
      slug,
      title,
      excerpt,
      content,
      author_name,
      cover_image,
      published,
      category,
      meta_title,
      meta_description,
      meta_keywords,
      related_tool,
      faqs,
      published_at,
    } = body;

    if (!slug || !title) {
      return NextResponse.json(
        { success: false, message: "Slug and title are required." },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from("blog_posts")
      .upsert(
        {
          slug: String(slug).trim(),
          title: String(title).trim(),
          excerpt,
          content,
          author_name,
          cover_image,
          published: Boolean(published),
          category,
          meta_title,
          meta_description,
          meta_keywords,
          related_tool,
          faqs: Array.isArray(faqs) ? faqs : [],
          published_at,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "slug" }
      )
      .select()
      .single();

    if (error) {
      throw error;
    }

    await recordAdminAuditEvent(supabaseAdmin, {
      action: "blog_saved",
      adminIdentity: "superadmin",
      targetType: "blog_post",
      targetId: String(data?.id || slug),
      summary: { slug: String(slug).trim(), published: Boolean(published) },
    });

    return NextResponse.json(
      { success: true, message: "Blog saved successfully.", blog: data },
      { status: 200 }
    );
  } catch (error) {
    console.error("Blog Upsert Error:", error);
    return NextResponse.json(
      { success: false, message: "Internal server error", error: error.message },
      { status: 500 }
    );
  }
}
