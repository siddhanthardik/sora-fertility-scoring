import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "@/app/lib/superadminAuth";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import { computeGrowthIntelligence } from "@/lib/operations";

export async function GET(request) {
  const auth = await authorizeSuperadminRequest(request);
  if (!auth.ok) return auth.response;

  if (!supabaseAdmin) {
    return NextResponse.json(
      { success: false, message: "Database client is not configured." },
      { status: 503 }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const range = String(searchParams.get("range") || "all").trim();

    const [
      { data: products },
      { data: orders },
      { data: orderItems },
      { data: plans },
      { data: memberships },
      { data: clinics },
      { data: leads },
      { data: subscribers },
      { data: soraEvents },
      authUsersRes,
    ] = await Promise.all([
      supabaseAdmin.from("consumer_products").select("id, title, slug, status"),
      supabaseAdmin
        .from("consumer_orders")
        .select("id, status, total_paise, currency, customer_email, created_at"),
      supabaseAdmin
        .from("consumer_order_items")
        .select("order_id, product_id, product_title, product_slug, unit_price_paise, quantity"),
      supabaseAdmin.from("membership_plans").select("id, slug, name"),
      supabaseAdmin
        .from("user_memberships")
        .select("id, plan_id, status, expires_at, revoked_at, membership_plans(id, slug, name)"),
      supabaseAdmin.from("clinic_registry").select("clinic_id, status"),
      supabaseAdmin
        .from("leads")
        .select("id, status, consultation_request, created_at"),
      supabaseAdmin.from("subscribers").select("id, status, created_at"),
      supabaseAdmin
        .from("sora_events")
        .select("event_name, created_at")
        .eq("event_name", "tool_completed"),
      supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    ]);

    const growth = computeGrowthIntelligence({
      products: products || [],
      orders: orders || [],
      orderItems: orderItems || [],
      plans: plans || [],
      memberships: memberships || [],
      clinics: clinics || [],
      leads: leads || [],
      subscribers: subscribers || [],
      soraEvents: soraEvents || [],
      authUsers: authUsersRes?.data?.users || [],
      range,
    });

    return NextResponse.json({ success: true, growth }, { status: 200 });
  } catch (error) {
    console.error("Superadmin growth intelligence GET error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load Growth Intelligence." },
      { status: 500 }
    );
  }
}
