import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import { getProtectedFulfillment } from "@/lib/commerce/service";

export async function GET(request, { params }) {
  try {
    const { orderRef } = await params;
    const { searchParams } = new URL(request.url);
    const authHeader = request.headers.get("authorization") || "";
    const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    const rawToken = bearerToken || searchParams.get("token") || "";

    const result = await getProtectedFulfillment({ orderRef, rawToken });

    if (!result.ok) {
      return NextResponse.json(
        { success: false, message: result.message },
        { status: result.status || 403 }
      );
    }

    let signedDownloadUrl = null;
    if (result.fulfillment.storageObjectPath && supabaseAdmin) {
      const { data } = await supabaseAdmin.storage
        .from("consumer-products")
        .createSignedUrl(result.fulfillment.storageObjectPath, 300);
      signedDownloadUrl = data?.signedUrl || null;
    }

    return NextResponse.json(
      {
        success: true,
        fulfillment: {
          orderRef: result.fulfillment.orderRef,
          productTitle: result.fulfillment.productTitle,
          description: result.fulfillment.description,
          intendedAudience: result.fulfillment.intendedAudience,
          whatYouReceive: result.fulfillment.whatYouReceive,
          downloadUrl: signedDownloadUrl,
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
