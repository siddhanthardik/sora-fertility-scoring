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
    const [
      { data: entitlements, error: entErr },
      { data: products },
      { data: orders },
      { data: tokens },
    ] = await Promise.all([
      supabaseAdmin
        .from("consumer_entitlements")
        .select("*")
        .not("product_id", "is", null)
        .order("created_at", { ascending: false }),
      supabaseAdmin.from("consumer_products").select("id, title, slug, storage_object_path"),
      supabaseAdmin.from("consumer_orders").select("id, order_ref, status, customer_email, created_at"),
      supabaseAdmin
        .from("consumer_access_tokens")
        .select("id, order_id, expires_at, last_accessed_at, revoked_at, created_at")
        .order("created_at", { ascending: false }),
    ]);

    if (entErr) {
      return NextResponse.json({ success: false, message: entErr.message }, { status: 500 });
    }

    const productMap = new Map((products || []).map((p) => [p.id, p]));
    const orderMap = new Map((orders || []).map((o) => [o.id, o]));
    const tokensByOrder = new Map();
    for (const t of tokens || []) {
      if (!tokensByOrder.has(t.order_id)) tokensByOrder.set(t.order_id, []);
      tokensByOrder.get(t.order_id).push(t);
    }

    const deliveries = (entitlements || []).map((e) => {
      const product = productMap.get(e.product_id);
      const order = e.order_id ? orderMap.get(e.order_id) : null;
      const orderTokens = e.order_id ? tokensByOrder.get(e.order_id) || [] : [];
      const latestAccess = orderTokens.find((t) => t.last_accessed_at)?.last_accessed_at || null;
      const hasFile = Boolean(product?.storage_object_path);

      return {
        entitlementId: e.id,
        orderId: e.order_id,
        orderRef: order?.order_ref || "Direct",
        paymentStatus: order?.status || "unknown",
        customerEmail: e.customer_email,
        productId: e.product_id,
        productTitle: product?.title || "Digital Product",
        productSlug: product?.slug || "",
        hasFile,
        entitlementStatus: e.status,
        deliveryStatus:
          e.status !== "active"
            ? "revoked"
            : hasFile
            ? latestAccess
              ? "downloaded"
              : "ready"
            : "awaiting_file",
        tokenCount: orderTokens.length,
        lastActivityAt: latestAccess || e.updated_at || e.created_at,
        createdAt: e.created_at,
      };
    });

    return NextResponse.json({ success: true, deliveries }, { status: 200 });
  } catch (error) {
    console.error("Superadmin delivery GET error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load delivery records." },
      { status: 500 }
    );
  }
}

export async function PATCH(request) {
  const auth = await authorizeSuperadminRequest(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  if (!supabaseAdmin) {
    return NextResponse.json(
      { success: false, message: "Database client is not configured." },
      { status: 503 }
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    const { entitlementId, action } = body;

    if (!entitlementId || !["revoke", "restore"].includes(action)) {
      return NextResponse.json(
        { success: false, message: "Valid entitlementId and action (revoke/restore) are required." },
        { status: 400 }
      );
    }

    const { data: existing } = await supabaseAdmin
      .from("consumer_entitlements")
      .select("*")
      .eq("id", entitlementId)
      .not("product_id", "is", null)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json(
        { success: false, message: "Digital product entitlement not found." },
        { status: 404 }
      );
    }

    const now = new Date().toISOString();
    const updateFields =
      action === "revoke"
        ? { status: "revoked", revoked_at: now, updated_at: now }
        : { status: "active", revoked_at: null, updated_at: now };

    const { data: updated, error: updateErr } = await supabaseAdmin
      .from("consumer_entitlements")
      .update(updateFields)
      .eq("id", entitlementId)
      .select()
      .single();

    if (updateErr) {
      return NextResponse.json({ success: false, message: updateErr.message }, { status: 500 });
    }

    // Revoke active guest access tokens when revoking entitlement
    if (action === "revoke" && existing.order_id) {
      await supabaseAdmin
        .from("consumer_access_tokens")
        .update({ revoked_at: now })
        .eq("order_id", existing.order_id)
        .is("revoked_at", null);
    }

    return NextResponse.json(
      {
        success: true,
        entitlement: updated,
        message:
          action === "revoke"
            ? "Entitlement and active guest access tokens revoked."
            : "Entitlement restored to active.",
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Superadmin delivery PATCH error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to update entitlement." },
      { status: 500 }
    );
  }
}
