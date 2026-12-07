import { NextResponse } from "next/server";
import { reconcileConsumerOrder } from "@/lib/commerce/service";

export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    const orderRef = typeof body?.orderRef === "string" ? body.orderRef.trim() : "";

    const result = await reconcileConsumerOrder({ orderRef });
    if (!result.ok) {
      return NextResponse.json(
        { success: false, message: result.message },
        { status: result.status || 400 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        orderStatus: result.orderStatus,
        reconciled: result.reconciled,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Order reconciliation error:", error);
    return NextResponse.json(
      { success: false, message: "Unable to reconcile order status." },
      { status: 500 }
    );
  }
}
