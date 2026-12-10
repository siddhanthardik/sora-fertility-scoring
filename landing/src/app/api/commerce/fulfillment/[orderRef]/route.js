import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import { checkDownloadRateLimit, recordDownloadLog } from "@/lib/commerce/downloads";
import { DEFAULT_PRODUCT_COVER, resolveProductCover } from "@/lib/commerce/cover";
import { getProtectedFulfillment } from "@/lib/commerce/service";

export async function GET(request, { params }) {
  try {
    const { orderRef } = await params;
    const { searchParams } = new URL(request.url);
    const authHeader = request.headers.get("authorization") || "";
    const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    const rawToken = bearerToken || searchParams.get("token") || "";

    const rl = checkDownloadRateLimit(`guest:${orderRef}`);
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, message: "Too many download requests. Please wait a moment and try again." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }

    const result = await getProtectedFulfillment({ orderRef, rawToken });

    if (!result.ok) {
      return NextResponse.json(
        { success: false, message: result.message },
        { status: result.status || 403 }
      );
    }

    const rawItems = Array.isArray(result.fulfillment.items) && result.fulfillment.items.length > 0
      ? result.fulfillment.items
      : [
          {
            title: result.fulfillment.productTitle,
            slug: null,
            productId: result.fulfillment.productId || null,
            description: result.fulfillment.description,
            intendedAudience: result.fulfillment.intendedAudience,
            whatYouReceive: result.fulfillment.whatYouReceive,
            storageBucket: result.fulfillment.storageBucket || "consumer-products",
            storageObjectPath: result.fulfillment.storageObjectPath,
          },
        ];

    const resolvedItems = [];
    for (const item of rawItems) {
      let itemUrl = null;
      if (item.storageObjectPath && supabaseAdmin) {
        const bucket = item.storageBucket || "consumer-products";
        const { data } = await supabaseAdmin.storage
          .from(bucket)
          .createSignedUrl(item.storageObjectPath, 300);
        itemUrl = data?.signedUrl || null;
      }
      resolvedItems.push({
        title: item.title,
        slug: item.slug,
        productType: item.productType || "digital_guide",
        coverImageUrl: resolveProductCover(item),
        shortDescription: item.shortDescription || "",
        description: item.description,
        intendedAudience: item.intendedAudience,
        whatYouReceive: item.whatYouReceive,
        downloadUrl: itemUrl,
      });
    }

    if (resolvedItems.some((item) => Boolean(item.downloadUrl))) {
      await recordDownloadLog({
        entitlementId: result.fulfillment.primaryEntitlementId || null,
        orderId: result.fulfillment.orderId || null,
        productId: result.fulfillment.productId || null,
        userId: result.fulfillment.userId || null,
        customerEmail: result.fulfillment.customerEmail || "",
        accessChannel: "guest_token",
        request,
      });
    }

    const primaryItem = resolvedItems[0] || {};

    return NextResponse.json(
      {
        success: true,
        fulfillment: {
          orderRef: result.fulfillment.orderRef,
          productTitle: result.fulfillment.productTitle,
          productType: primaryItem.productType || result.fulfillment.productType || "digital_guide",
          coverImageUrl:
            primaryItem.coverImageUrl ||
            result.fulfillment.coverImageUrl ||
            DEFAULT_PRODUCT_COVER,
          shortDescription: primaryItem.shortDescription ?? result.fulfillment.shortDescription ?? "",
          description: primaryItem.description ?? result.fulfillment.description,
          intendedAudience: primaryItem.intendedAudience ?? result.fulfillment.intendedAudience,
          whatYouReceive: primaryItem.whatYouReceive ?? result.fulfillment.whatYouReceive,
          downloadUrl: primaryItem.downloadUrl || null,
          items: resolvedItems,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Fulfillment error:", error);
    return NextResponse.json(
      { success: false, message: "Unable to retrieve digital product." },
      { status: 500 }
    );
  }
}
