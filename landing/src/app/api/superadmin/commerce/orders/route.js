import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "@/app/lib/superadminAuth";
import { supabaseAdmin } from "@/app/lib/supabaseClient";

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
    const statusFilter = String(searchParams.get("status") || "all").trim().toLowerCase();
    const emailFilter = String(searchParams.get("email") || "").trim().toLowerCase();
    const productIdFilter = String(searchParams.get("productId") || "").trim();
    const fromFilter = String(searchParams.get("from") || "").trim();
    const toFilter = String(searchParams.get("to") || "").trim();
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "25", 10) || 25));

    const [{ data: orders, error: ordersErr }, { data: items }, { data: payments }, { data: entitlements }] =
      await Promise.all([
        supabaseAdmin
          .from("consumer_orders")
          .select("*")
          .order("created_at", { ascending: false }),
        supabaseAdmin.from("consumer_order_items").select("*"),
        supabaseAdmin.from("consumer_payments").select("*").order("created_at", { ascending: false }),
        supabaseAdmin
          .from("consumer_entitlements")
          .select("id, order_id, product_id, status, access_type")
          .not("product_id", "is", null),
      ]);

    if (ordersErr) {
      return NextResponse.json({ success: false, message: ordersErr.message }, { status: 500 });
    }

    const itemsByOrder = new Map();
    for (const item of items || []) {
      if (!itemsByOrder.has(item.order_id)) itemsByOrder.set(item.order_id, []);
      itemsByOrder.get(item.order_id).push(item);
    }

    const paymentByOrder = new Map();
    for (const p of payments || []) {
      if (!paymentByOrder.has(p.order_id)) paymentByOrder.set(p.order_id, p);
    }

    const entitlementsByOrder = new Map();
    for (const e of entitlements || []) {
      if (!e.order_id) continue;
      if (!entitlementsByOrder.has(e.order_id)) entitlementsByOrder.set(e.order_id, []);
      entitlementsByOrder.get(e.order_id).push(e);
    }

    const filtered = (orders || []).filter((o) => {
      if (statusFilter && statusFilter !== "all" && o.status !== statusFilter) return false;
      if (emailFilter && !String(o.customer_email || "").toLowerCase().includes(emailFilter)) {
        return false;
      }
      if (fromFilter && new Date(o.created_at) < new Date(fromFilter)) return false;
      if (toFilter) {
        const toEnd = new Date(toFilter);
        toEnd.setHours(23, 59, 59, 999);
        if (new Date(o.created_at) > toEnd) return false;
      }
      if (productIdFilter && productIdFilter !== "all") {
        const orderItems = itemsByOrder.get(o.id) || [];
        if (!orderItems.some((i) => i.product_id === productIdFilter)) return false;
      }
      return true;
    });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const offset = (safePage - 1) * limit;

    const enriched = filtered.slice(offset, offset + limit).map((o) => {
      const orderItems = itemsByOrder.get(o.id) || [];
      const latestPayment = paymentByOrder.get(o.id) || null;
      const orderEntitlements = entitlementsByOrder.get(o.id) || [];
      return {
        id: o.id,
        orderRef: o.order_ref,
        customerEmail: o.customer_email,
        customerName: o.customer_name || null,
        amountPaise: o.total_paise,
        currency: o.currency,
        orderStatus: o.status,
        paymentStatus: latestPayment?.status || (o.status === "paid" ? "captured" : o.status),
        provider: o.provider,
        razorpayOrderId: o.razorpay_order_id || null,
        razorpayPaymentId: latestPayment?.razorpay_payment_id || null,
        createdAt: o.created_at,
        paidAt: latestPayment?.created_at || (o.status === "paid" ? o.updated_at : null),
        products: orderItems.map((i) => ({
          productId: i.product_id,
          title: i.product_title,
          slug: i.product_slug,
          unitPricePaise: i.unit_price_paise,
          quantity: i.quantity,
        })),
        entitlementStatus: orderEntitlements[0]?.status || "none",
      };
    });

    return NextResponse.json(
      {
        success: true,
        orders: enriched,
        pagination: { page: safePage, limit, total, totalPages },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Superadmin orders GET error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load digital commerce orders." },
      { status: 500 }
    );
  }
}
