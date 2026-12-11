import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "@/app/lib/superadminAuth";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import { buildOrderDiagnosticsSummary } from "@/lib/commerce/diagnostics";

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
    const { data: order, error: orderErr } = await supabaseAdmin
      .from("consumer_orders")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (orderErr) {
      return NextResponse.json({ success: false, message: orderErr.message }, { status: 500 });
    }
    if (!order) {
      return NextResponse.json({ success: false, message: "Order not found." }, { status: 404 });
    }

    const [
      { data: items },
      { data: payments },
      { data: entitlements },
      { data: accessTokens },
      { data: webhookEvents },
      { data: recovery },
    ] = await Promise.all([
      supabaseAdmin.from("consumer_order_items").select("*").eq("order_id", id),
      supabaseAdmin
        .from("consumer_payments")
        .select("*")
        .eq("order_id", id)
        .order("attempt_number", { ascending: false })
        .order("created_at", { ascending: false }),
      supabaseAdmin.from("consumer_entitlements").select("*").eq("order_id", id),
      supabaseAdmin
        .from("consumer_access_tokens")
        .select("id, order_id, customer_email, expires_at, last_accessed_at, revoked_at, created_at")
        .eq("order_id", id)
        .order("created_at", { ascending: false }),
      order.razorpay_order_id
        ? supabaseAdmin
            .from("consumer_webhook_events")
            .select("*")
            .eq("razorpay_order_id", order.razorpay_order_id)
            .order("processed_at", { ascending: false })
        : Promise.resolve({ data: [] }),
      supabaseAdmin
        .from("consumer_payment_recoveries")
        .select(
          "id, order_id, customer_email, trigger_type, recovery_status, failed_payment_ids, failure_reason, eligible_after, token_expires_at, email_sent_at, resend_message_id, resend_delivery_status, recovered_at, retry_count, last_error, created_at, updated_at"
        )
        .eq("order_id", id)
        .maybeSingle(),
    ]);

    const diagnostics = buildOrderDiagnosticsSummary({
      order,
      payments: payments || [],
      webhookEvents: webhookEvents || [],
      recovery: recovery || null,
    });

    return NextResponse.json(
      {
        success: true,
        order,
        items: items || [],
        payments: payments || [],
        entitlements: entitlements || [],
        accessTokens: accessTokens || [],
        webhookEvents: webhookEvents || [],
        recovery: recovery || null,
        diagnostics,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Superadmin order detail GET error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load order details." },
      { status: 500 }
    );
  }
}
