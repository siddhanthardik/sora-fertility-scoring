import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { authorizeSuperadminRequest } from "../../../lib/superadminAuth";

export async function GET(request) {
  const auth = await authorizeSuperadminRequest(request);
  if (!auth.ok) return auth.response;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const supabase = createClient(supabaseUrl, supabaseKey);

  const { data, error } = await supabase
    .from("seo_settings")
    .select("*")
    .order("page_route", { ascending: true });

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, seoSettings: data || [] }, { status: 200 });
}

export async function POST(request) {
  const auth = await authorizeSuperadminRequest(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  try {
    const { 
      page_route, meta_title, meta_description, meta_keywords,
      og_title, og_description, og_image,
      twitter_card, twitter_title, twitter_description, twitter_image,
      canonical_url, noindex, nofollow, structured_data,
      ai_summary, target_entities
    } = await request.json();

    if (!page_route || !meta_title) {
      return NextResponse.json({ success: false, message: "Page route and title are required." }, { status: 400 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { data, error } = await supabase
      .from("seo_settings")
      .upsert({
        page_route,
        meta_title,
        meta_description,
        meta_keywords,
        og_title, 
        og_description, 
        og_image,
        twitter_card: twitter_card || 'summary_large_image', 
        twitter_title, 
        twitter_description, 
        twitter_image,
        canonical_url, 
        noindex: noindex || false, 
        nofollow: nofollow || false, 
        structured_data,
        ai_summary,
        target_entities,
        updated_at: new Date().toISOString()
      }, { onConflict: "page_route" });

    if (error) {
      throw error;
    }

    return NextResponse.json({ success: true, message: "SEO settings saved." }, { status: 200 });
  } catch (error) {
    console.error("SEO Upsert Error:", error);
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
  }
}
