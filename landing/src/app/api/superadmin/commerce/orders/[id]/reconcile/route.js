import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "@/app/lib/superadminAuth";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import { reconcileConsumerOrder } from "@/lib/commerce/service";

export async function POST(request, { params }) {
  const auth = await authorizeSuperadminRequest(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  if (!supabaseAdmin) {
    return NextResponse.json(
      { success: false, message: "Database client is not configured." },
      { status: 503 }
    );
  }

  try {
    const { id } = await params;
    const { data: order } = await supabaseAdmin
      .from("consumer_orders")
      .select("order_ref")
      .eq("id", id)
      .maybeSingle();

    if (!order) {
      return NextResponse.json({ success: false, message: "Order not found." }, { status: 404 });
    }

    const result = await reconcileConsumerOrder({ orderRef: order.order_ref });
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
    console.error("Superadmin order reconcile error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to reconcile order." },
      { status: 500 }
    );
  }
}
