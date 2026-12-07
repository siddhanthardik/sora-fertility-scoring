import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "@/app/lib/superadminAuth";
import { supabaseAdmin } from "@/app/lib/supabaseClient";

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
    const { data: userData, error: userErr } = await supabaseAdmin.auth.admin.getUserById(id);
    if (userErr || !userData?.user) {
      return NextResponse.json({ success: false, message: "Customer not found." }, { status: 404 });
    }

    const u = userData.user;

    const [
      { data: profile },
      { data: orders },
      { data: entitlements },
      { data: memberships },
      { data: membershipEvents },
    ] = await Promise.all([
      supabaseAdmin
        .from("consumer_profiles")
        .select("user_id, display_name, timezone, locale, consent_accepted_at, deletion_requested_at, created_at, updated_at")
        .eq("user_id", id)
        .maybeSingle(),
      supabaseAdmin
        .from("consumer_orders")
        .select("id, order_ref, status, total_paise, currency, created_at")
        .eq("user_id", id)
        .order("created_at", { ascending: false }),
      supabaseAdmin
        .from("consumer_entitlements")
        .select("id, product_id, order_id, status, access_type, created_at, expires_at, revoked_at, consumer_products(id, title, slug)")
        .eq("user_id", id)
        .not("product_id", "is", null)
        .order("created_at", { ascending: false }),
      supabaseAdmin
        .from("user_memberships")
        .select("id, status, source, starts_at, expires_at, revoked_at, created_at, membership_plans(id, slug, name)")
        .eq("user_id", id)
        .order("created_at", { ascending: false }),
      supabaseAdmin
        .from("membership_events")
        .select("id, event_type, actor_type, created_at")
        .eq("user_id", id)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

    return NextResponse.json(
      {
        success: true,
        customer: {
          id: u.id,
          email: u.email,
          name: profile?.display_name || u.user_metadata?.full_name || "SORA Member",
          registeredAt: u.created_at,
          lastSignInAt: u.last_sign_in_at || null,
          emailConfirmedAt: u.email_confirmed_at || null,
          timezone: profile?.timezone || "Asia/Kolkata",
          deletionRequestedAt: profile?.deletion_requested_at || null,
        },
        orders: orders || [],
        purchasedProducts: (entitlements || []).map((e) => ({
          entitlementId: e.id,
          productId: e.product_id,
          productTitle: e.consumer_products?.title || "Digital Product",
          productSlug: e.consumer_products?.slug || "",
          status: e.status,
          createdAt: e.created_at,
        })),
        memberships: memberships || [],
        membershipEvents: membershipEvents || [],
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Superadmin customer detail GET error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load customer details." },
      { status: 500 }
    );
  }
}
