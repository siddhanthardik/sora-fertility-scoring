import { NextResponse } from "next/server";
import {
  getConsumerSession,
  setConsumerSessionCookies,
} from "@/lib/consumer-auth";
import { checkDownloadRateLimit, recordDownloadLog } from "@/lib/commerce/downloads";
import { supabaseAdmin } from "@/app/lib/supabaseClient";

export async function GET(request, { params }) {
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
    const { entitlementId } = await params;
    const { data: entitlement } = await supabaseAdmin
      .from("consumer_entitlements")
      .select("*")
      .eq("id", entitlementId)
      .not("product_id", "is", null)
      .maybeSingle();

    if (!entitlement) {
      return NextResponse.json(
        { success: false, message: "Purchased product entitlement not found." },
        { status: 404 }
      );
    }

    const userEmail = String(session.user.email || "").trim().toLowerCase();
    const ownsById = entitlement.user_id && entitlement.user_id === session.user.id;
    const ownsByEmail =
      userEmail &&
      String(entitlement.customer_email || "").trim().toLowerCase() === userEmail;

    if (!ownsById && !ownsByEmail) {
      return NextResponse.json(
        { success: false, message: "Access denied for this digital product." },
        { status: 403 }
      );
    }

    if (
      entitlement.status !== "active" ||
      entitlement.revoked_at ||
      (entitlement.expires_at && new Date(entitlement.expires_at).getTime() <= Date.now())
    ) {
      return NextResponse.json(
        { success: false, message: "Your access to this product has expired or been revoked." },
        { status: 403 }
      );
    }

    if (entitlement.order_id) {
      const { data: order } = await supabaseAdmin
        .from("consumer_orders")
        .select("status")
        .eq("id", entitlement.order_id)
        .maybeSingle();

      if (!order || order.status !== "paid") {
        return NextResponse.json(
          { success: false, message: "Order payment is not verified." },
          { status: 403 }
        );
      }
    }

    const { data: product } = await supabaseAdmin
      .from("consumer_products")
      .select("id, title, storage_bucket, storage_object_path")
      .eq("id", entitlement.product_id)
      .maybeSingle();

    if (!product || !product.storage_object_path) {
      return NextResponse.json(
        { success: false, message: "Downloadable file is not yet attached to this product." },
        { status: 404 }
      );
    }

    const rl = checkDownloadRateLimit(`user:${session.user.id}:${entitlementId}`);
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, message: "Too many download requests. Please wait a moment and try again." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }

    const bucket = product.storage_bucket || "consumer-products";
    const { data, error } = await supabaseAdmin.storage
      .from(bucket)
      .createSignedUrl(product.storage_object_path, 300);

    if (error || !data?.signedUrl) {
      return NextResponse.json(
        { success: false, message: "Unable to generate secure download link." },
        { status: 500 }
      );
    }

    await recordDownloadLog({
      entitlementId: entitlement.id,
      orderId: entitlement.order_id || null,
      productId: product.id,
      userId: session.user.id,
      customerEmail: userEmail || entitlement.customer_email || "",
      accessChannel: "library",
      request,
    });

    const res = NextResponse.json(
      {
        success: true,
        downloadUrl: data.signedUrl,
        expiresInSeconds: 300,
        productTitle: product.title,
      },
      { status: 200 }
    );
    if (session.refreshedSession) {
      setConsumerSessionCookies(res, session.refreshedSession);
    }
    return res;
  } catch (error) {
    console.error("Consumer library download error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to prepare download." },
      { status: 500 }
    );
  }
}
