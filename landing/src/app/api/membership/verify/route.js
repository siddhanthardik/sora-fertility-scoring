import { NextResponse } from "next/server";
import { getConsumerSession } from "@/lib/consumer-auth";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import { verifyMembershipSubscriptionPayment } from "@/lib/membership/subscriptions";

export async function POST(request) {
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
    const body = await request.json().catch(() => null);
    const rawInterval = body?.interval === undefined || body?.interval === null ? "monthly" : body.interval;
    if (!["monthly", "quarterly"].includes(rawInterval)) {
      return NextResponse.json(
        { success: false, message: "Billing interval must be monthly or quarterly." },
        { status: 400 }
      );
    }
    const result = await verifyMembershipSubscriptionPayment({
      userId: session.user.id,
      userEmail: session.user.email || "",
      planSlug: body?.planSlug,
      interval: rawInterval,
      razorpayPaymentId: body?.razorpay_payment_id,
      razorpaySubscriptionId: body?.razorpay_subscription_id,
      razorpaySignature: body?.razorpay_signature,
      supabaseAdmin,
    });

    if (!result.ok) {
      return NextResponse.json(
        { success: false, message: result.message },
        { status: result.status || 400 }
      );
    }

    return NextResponse.json(
      { success: true, membership: result.membership },
      { status: 200 }
    );
  } catch (error) {
    console.error("Membership verify error:", error);
    return NextResponse.json(
      { success: false, message: "Membership payment verification failed." },
      { status: 500 }
    );
  }
}
