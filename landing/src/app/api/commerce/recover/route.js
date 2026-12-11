import { NextResponse } from "next/server";
import {
  initiateRecoveryCheckout,
  validateRecoveryToken,
} from "@/lib/commerce/recovery";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const token = searchParams.get("token") || "";
    const result = await validateRecoveryToken({ rawToken: token });

    if (!result.ok) {
      return NextResponse.json(
        { success: false, reason: result.reason, message: result.message },
        { status: result.status || 400 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        recovery: result.recovery,
        order: result.order,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Recovery GET error:", error?.message || "unknown");
    return NextResponse.json(
      { success: false, message: "Unable to load recovery order." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const token = typeof body?.token === "string" ? body.token : "";
    const result = await initiateRecoveryCheckout({ rawToken: token });

    if (!result.ok) {
      return NextResponse.json(
        { success: false, reason: result.reason, message: result.message },
        { status: result.status || 400 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        resumedOriginalOrder: Boolean(result.resumedOriginalOrder),
        recreatedWithCurrentPricing: Boolean(result.recreatedWithCurrentPricing),
        notice: result.notice || null,
        checkout: result.checkout,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Recovery POST error:", error?.message || "unknown");
    return NextResponse.json(
      { success: false, message: "Unable to initiate recovery checkout." },
      { status: 500 }
    );
  }
}
