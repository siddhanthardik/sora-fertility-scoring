import { NextResponse } from "next/server";
import { sanitizeCheckoutAnalyticsPayload } from "@/lib/commerce/analytics";
import { createConsumerCheckout } from "@/lib/commerce/service";
import { getConsumerSession } from "@/lib/consumer-auth";

export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { success: false, message: "Invalid checkout request." },
        { status: 400 }
      );
    }

    let userId = null;
    try {
      const session = await getConsumerSession();
      userId = session?.user?.id || null;
    } catch {
      // Guest checkout remains supported when no consumer session is present
    }

    const result = await createConsumerCheckout({
      productIdentifier: body.productSlug || body.productId || body.productIdentifier,
      productIdentifiers: Array.isArray(body.productIdentifiers)
        ? body.productIdentifiers
        : Array.isArray(body.items)
        ? body.items
        : undefined,
      customerEmail: body.customerEmail,
      customerName: body.customerName,
      customerPhone: body.customerPhone,
      customerPhoneCountryCode: body.customerPhoneCountryCode,
      phoneConsent: Boolean(body.phoneConsent),
      attribution: sanitizeCheckoutAnalyticsPayload(body.attribution || {}),
      userId,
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
