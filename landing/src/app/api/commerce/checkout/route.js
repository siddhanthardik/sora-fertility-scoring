import { NextResponse } from "next/server";
import { createConsumerCheckout } from "@/lib/commerce/service";

export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { success: false, message: "Invalid checkout request." },
        { status: 400 }
      );
    }

    const result = await createConsumerCheckout({
      productIdentifier: body.productSlug || body.productId || body.productIdentifier,
      customerEmail: body.customerEmail,
      customerName: body.customerName,
    });

    if (!result.ok) {
      return NextResponse.json(
        { success: false, message: result.message },
        { status: result.status || 400 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        reusedPending: result.reusedPending,
        checkout: result.checkout,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Consumer checkout error:", error);
    return NextResponse.json(
      { success: false, message: "Unable to initiate checkout." },
      { status: 500 }
    );
  }
}
