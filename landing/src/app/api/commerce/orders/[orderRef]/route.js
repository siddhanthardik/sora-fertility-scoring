import { NextResponse } from "next/server";
import { getVerifiedOrderSummary } from "@/lib/commerce/service";

export async function GET(request, { params }) {
  try {
    const { orderRef } = await params;
    const { searchParams } = new URL(request.url);
    const authHeader = request.headers.get("authorization") || "";
    const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    const rawToken = bearerToken || searchParams.get("token") || "";

    const result = await getVerifiedOrderSummary({ orderRef, rawToken });

    if (!result.ok) {
      return NextResponse.json(
        { success: false, message: result.message },
        { status: result.status || 401 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        order: result.order,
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
