import { NextResponse } from "next/server";
import { getConsumerSession, setConsumerSessionCookies } from "@/lib/consumer-auth";
import { claimEligiblePurchasesForUser } from "@/lib/commerce/claiming";

export async function POST(request) {
  try {
    const session = await getConsumerSession();
    if (!session.user?.id || !session.user?.email) {
      return NextResponse.json(
        { success: false, message: "Authentication required to claim purchases." },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const orderRef =
      typeof body?.orderRef === "string" && body.orderRef.trim()
        ? body.orderRef.trim()
        : null;

    const emailVerified = Boolean(
      session.user.email_confirmed_at || session.user.confirmed_at
    );

    const claimResult = await claimEligiblePurchasesForUser({
      userId: session.user.id,
      email: session.user.email,
      emailVerified,
      orderRef,
    });

    if (!claimResult.ok) {
      return NextResponse.json(
        { success: false, message: claimResult.message },
        { status: claimResult.status || 403 }
      );
    }

    const res = NextResponse.json(
      {
        success: true,
        claimedOrdersCount: claimResult.claimedOrdersCount,
        claimedEntitlementsCount: claimResult.claimedEntitlementsCount,
      },
      { status: 200 }
    );
    if (session.refreshedSession) {
      setConsumerSessionCookies(res, session.refreshedSession);
    }
    return res;
  } catch (error) {
    console.error("Library claim error:", error);
    return NextResponse.json(
      { success: false, message: "Unable to claim purchases right now." },
      { status: 500 }
    );
  }
}
