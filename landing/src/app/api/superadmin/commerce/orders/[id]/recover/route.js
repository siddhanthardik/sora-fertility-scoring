import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "@/app/lib/superadminAuth";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import { sendPaymentRecoveryEmail } from "@/lib/commerce/recovery";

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
    const siteOrigin = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
    const result = await sendPaymentRecoveryEmail(id, {
      siteOrigin,
      triggerType: "manual_admin",
      forceManual: true,
    });

    if (!result.ok) {
      return NextResponse.json(
        {
          success: false,
          reason: result.reason,
          message: result.message,
          recovery: result.recovery || null,
        },
        { status: result.status || 400 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: result.message,
        messageId: result.messageId,
        recovery: result.recovery,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Superadmin manual recovery error:", error?.message || "unknown");
    return NextResponse.json(
      { success: false, message: "Unable to send recovery email." },
      { status: 500 }
    );
  }
}
