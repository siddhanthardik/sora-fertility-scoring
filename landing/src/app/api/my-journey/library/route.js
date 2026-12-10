import { NextResponse } from "next/server";
import {
  getConsumerSession,
  setConsumerSessionCookies,
} from "@/lib/consumer-auth";
import { claimEligiblePurchasesForUser } from "@/lib/commerce/claiming";
import { resolveProductCover } from "@/lib/commerce/cover";
import { supabaseAdmin } from "@/app/lib/supabaseClient";

export async function GET() {
  const session = await getConsumerSession();
  if (!session.user) {
    return NextResponse.json(
      { success: false, message: "Authentication required." },
      { status: 401 }
    );
  }

  if (!supabaseAdmin) {
    return NextResponse.json(
      { success: false, message: "Database service unavailable." },
      { status: 503 }
    );
  }

  try {
    const userId = session.user.id;
    const userEmail = String(session.user.email || "").trim().toLowerCase();
    const emailVerified = Boolean(
      session.user.email_confirmed_at || session.user.confirmed_at
    );

    if (emailVerified && userEmail) {
      await claimEligiblePurchasesForUser({
        userId,
        email: userEmail,
        emailVerified: true,
      }).catch(() => null);
    }

    const [{ data: byUser }, { data: byEmail }, { data: ordersByUser }, { data: ordersByEmail }] =
      await Promise.all([
        supabaseAdmin
          .from("consumer_entitlements")
          .select("*")
          .eq("user_id", userId)
          .not("product_id", "is", null),
        emailVerified && userEmail
          ? supabaseAdmin
              .from("consumer_entitlements")
              .select("*")
              .ilike("customer_email", userEmail)
              .is("user_id", null)
              .not("product_id", "is", null)
          : Promise.resolve({ data: [] }),
        supabaseAdmin
          .from("consumer_orders")
          .select("id, order_ref, status, total_paise, currency, created_at, updated_at")
          .eq("user_id", userId),
        emailVerified && userEmail
          ? supabaseAdmin
              .from("consumer_orders")
              .select("id, order_ref, status, total_paise, currency, created_at, updated_at")
              .ilike("customer_email", userEmail)
              .is("user_id", null)
          : Promise.resolve({ data: [] }),
      ]);

    const seen = new Set();
    const entitlements = [];
    for (const row of [...(byUser || []), ...(byEmail || [])]) {
      if (seen.has(row.id)) continue;
      seen.add(row.id);
      entitlements.push(row);
    }

    const seenOrderIds = new Set();
    const userOrders = [];
    for (const o of [...(ordersByUser || []), ...(ordersByEmail || [])]) {
      if (seenOrderIds.has(o.id)) continue;
      seenOrderIds.add(o.id);
      userOrders.push(o);
    }
    userOrders.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    const productIds = Array.from(
      new Set(entitlements.map((e) => e.product_id).filter(Boolean))
    );
    const orderIds = Array.from(
      new Set([
        ...entitlements.map((e) => e.order_id).filter(Boolean),
        ...userOrders.map((o) => o.id),
      ])
    );

    const [{ data: products }, { data: orders }, { data: orderItems }] = await Promise.all([
      productIds.length > 0
        ? supabaseAdmin
            .from("consumer_products")
            .select("id, slug, title, short_description, category, product_type, cover_image_url, storage_object_path, metadata")
            .in("id", productIds)
        : Promise.resolve({ data: [] }),
      orderIds.length > 0
        ? supabaseAdmin
            .from("consumer_orders")
            .select("id, order_ref, status, total_paise, currency, created_at")
            .in("id", orderIds)
        : Promise.resolve({ data: [] }),
      orderIds.length > 0
        ? supabaseAdmin
            .from("consumer_order_items")
            .select("order_id, product_title, product_slug, unit_price_paise, quantity")
            .in("order_id", orderIds)
        : Promise.resolve({ data: [] }),
    ]);

    const itemsByOrderId = new Map();
    for (const oi of orderItems || []) {
      if (!itemsByOrderId.has(oi.order_id)) itemsByOrderId.set(oi.order_id, []);
      itemsByOrderId.get(oi.order_id).push(oi);
    }

    const productMap = new Map((products || []).map((p) => [p.id, p]));
    const orderMap = new Map((orders || []).map((o) => [o.id, o]));

    const items = entitlements
      .map((e) => {
        const product = productMap.get(e.product_id);
        const order = e.order_id ? orderMap.get(e.order_id) : null;
        if (order && order.status !== "paid" && e.status === "active") {
          return null;
        }
        const isExpired =
          e.expires_at && new Date(e.expires_at).getTime() <= Date.now();
        const effectiveStatus = isExpired ? "expired" : e.status;

        return {
          entitlementId: e.id,
          productId: e.product_id,
          productSlug: product?.slug || "",
          productTitle: product?.title || "SORA Digital Guide",
          productType: product?.product_type || "digital_guide",
          shortDescription: product?.short_description || "",
          category: product?.category || "Digital Guide",
          coverImageUrl: resolveProductCover(product?.cover_image_url),
          orderRef: order?.order_ref || null,
          purchasedAt: order?.created_at || e.created_at,
          accessStatus: effectiveStatus,
          canDownload:
            effectiveStatus === "active" && Boolean(product?.storage_object_path),
          fileType: product?.metadata?.file_info?.extension?.toUpperCase() || null,
          fileSizeBytes: product?.metadata?.file_info?.sizeBytes || null,
        };
      })
      .filter(Boolean)
      .sort((a, b) => new Date(b.purchasedAt) - new Date(a.purchasedAt));

    const orderHistory = userOrders.map((o) => {
      const oi = itemsByOrderId.get(o.id) || [];
      return {
        id: o.id,
        orderRef: o.order_ref,
        status: o.status,
        totalPaise: o.total_paise,
        currency: o.currency,
        createdAt: o.created_at,
        productTitle: oi.map((x) => x.product_title).join(", ") || "SORA Digital Product",
        productSlug: oi[0]?.product_slug || "",
      };
    });

    const res = NextResponse.json(
      { success: true, items, orders: orderHistory },
      { status: 200 }
    );
    if (session.refreshedSession) {
      setConsumerSessionCookies(res, session.refreshedSession);
    }
    return res;
  } catch (error) {
    console.error("Consumer library GET error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load your purchased library." },
      { status: 500 }
    );
  }
}
