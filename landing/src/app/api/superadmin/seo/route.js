import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { authorizeSuperadminRequest } from "../../../lib/superadminAuth";
import {
  ELIGIBLE_PUBLIC_SEO_ROUTES,
  validatePageMetaInput,
} from "@/lib/seo";

function isRouteAppliedToPublicHtml(route) {
  if (!route) return false;
  if (ELIGIBLE_PUBLIC_SEO_ROUTES.includes(route)) return true;
  if (route.startsWith("/blog/") || route.startsWith("/products/")) return true;
  return false;
}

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

  const seoSettings = (data || []).map((row) => ({
    ...row,
    appliedToPublicHtml: isRouteAppliedToPublicHtml(row.page_route),
  }));

  return NextResponse.json(
    {
      success: true,
      seoSettings,
      eligibleRoutes: ELIGIBLE_PUBLIC_SEO_ROUTES,
    },
    { status: 200 }
  );
}

export async function POST(request) {
  const auth = await authorizeSuperadminRequest(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const validated = validatePageMetaInput(body);
    if (!validated.ok) {
      return NextResponse.json({ success: false, message: validated.message }, { status: 400 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { data, error } = await supabase
      .from("seo_settings")
      .upsert(
        {
          ...validated.value,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "page_route" }
      )
      .select()
      .single();

    if (error) {
      throw error;
    }

    const appliedToPublicHtml = isRouteAppliedToPublicHtml(validated.value.page_route);

    return NextResponse.json(
      {
        success: true,
        message: appliedToPublicHtml
          ? `Saved and applied to server-rendered public HTML for ${validated.value.page_route}.`
          : `Saved metadata for ${validated.value.page_route}.`,
        appliedToPublicHtml,
        record: data,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("SEO Upsert Error:", error);
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
  }
}
