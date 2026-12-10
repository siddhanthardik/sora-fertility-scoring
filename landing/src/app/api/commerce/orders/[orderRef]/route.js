import { NextResponse } from "next/server";
import { getVerifiedOrderSummary } from "@/lib/commerce/service";
import { getConsumerSession } from "@/lib/consumer-auth";

export async function GET(request, { params }) {
  try {
    const { orderRef } = await params;
    const { searchParams } = new URL(request.url);
    const authHeader = request.headers.get("authorization") || "";
    const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    const rawToken = bearerToken || searchParams.get("token") || "";

    const [result, session] = await Promise.all([
      getVerifiedOrderSummary({ orderRef, rawToken }),
      getConsumerSession().catch(() => ({ user: null })),
    ]);

    if (!result.ok) {
      return NextResponse.json(
        { success: false, message: result.message },
        { status: result.status || 401 }
      );
    }

    const viewerEmail = String(session?.user?.email || "").trim().toLowerCase();
    const orderEmail = String(result.order?.customerEmail || "").trim().toLowerCase();

    return NextResponse.json(
      {
        success: true,
        order: result.order,
        viewer: {
          authenticated: Boolean(session?.user?.id),
          matchesOrderEmail: Boolean(viewerEmail && orderEmail && viewerEmail === orderEmail),
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Order lookup error:", error);
    return NextResponse.json(
      { success: false, message: "Unable to load order." },
      { status: 500 }
    );
  }
}
