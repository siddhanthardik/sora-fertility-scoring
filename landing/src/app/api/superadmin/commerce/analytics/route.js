import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "@/app/lib/superadminAuth";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import { computeDigitalSalesMetrics, computeRecoveryAnalytics } from "@/lib/commerce/admin";
import { computeCheckoutFunnelMetrics } from "@/lib/commerce/analytics";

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
    const [{ data: products }, { data: orders }, { data: orderItems }, { data: recoveries }, { data: checkoutEvents }] =
      await Promise.all([
        supabaseAdmin.from("consumer_products").select("id, title, slug, status"),
        supabaseAdmin
          .from("consumer_orders")
          .select("id, status, total_paise, currency, customer_email, created_at"),
        supabaseAdmin
          .from("consumer_order_items")
          .select("order_id, product_id, product_title, product_slug, unit_price_paise, quantity"),
        supabaseAdmin
          .from("consumer_payment_recoveries")
          .select("order_id, recovery_status, email_sent_at, resend_delivery_status, recovered_at"),
        supabaseAdmin
          .from("consumer_checkout_events")
          .select("event_name, is_in_app_browser, event_timestamp")
          .order("event_timestamp", { ascending: false })
          .limit(5000),
      ]);

    const metrics = computeDigitalSalesMetrics({
      products: products || [],
      orders: orders || [],
      orderItems: orderItems || [],
    });
    const recoveryAnalytics = computeRecoveryAnalytics({
      orders: orders || [],
      recoveries: recoveries || [],
    });
    const funnelMetrics = computeCheckoutFunnelMetrics(checkoutEvents || []);

    return NextResponse.json({ success: true, metrics, recoveryAnalytics, funnelMetrics }, { status: 200 });
  } catch (error) {
    console.error("Superadmin commerce analytics GET error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load digital commerce analytics." },
      { status: 500 }
    );
  }
}
