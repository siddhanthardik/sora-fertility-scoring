import { NextResponse } from "next/server";
import { verifyConsumerPayment } from "@/lib/commerce/service";

export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { success: false, message: "Invalid verification payload." },
        { status: 400 }
      );
    }

    const host = request.headers.get("host") || "sorafertility.com";
    const proto = host.includes("localhost") || host.includes("127.0.0.1") ? "http" : "https";

    const result = await verifyConsumerPayment({
      orderRef: body.orderRef,
      razorpayOrderId: body.razorpay_order_id,
      razorpayPaymentId: body.razorpay_payment_id,
      razorpaySignature: body.razorpay_signature,
      siteOrigin: `${proto}://${host}`,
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
        orderRef: result.orderRef,
        accessToken: result.accessToken,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Consumer payment verification error:", error);
    return NextResponse.json(
      { success: false, message: "Payment verification failed." },
      { status: 500 }
    );
  }
}
