import { NextResponse } from "next/server";
import { verifyCronAuthorization } from "@/lib/cron-auth";
import { processScheduledRecoveries } from "@/lib/commerce/recovery";
import { supabaseAdmin } from "@/app/lib/supabaseClient";

export async function GET(request) {
  try {
    const authHeader = request.headers.get("authorization");
    const auth = verifyCronAuthorization(authHeader, process.env.CRON_SECRET);
    if (!auth.ok) {
      return NextResponse.json(
        { success: false, message: auth.message },
        { status: auth.status }
      );
    }

    if (!supabaseAdmin) {
      return NextResponse.json(
        { success: false, message: "Supabase connection is not configured." },
        { status: 503 }
      );
    }

    const siteOrigin = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
    const summary = await processScheduledRecoveries({ siteOrigin });

    return NextResponse.json(
      {
        success: true,
        ...summary,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Payment Recovery Cron Error:", error?.message || "unknown");
    return NextResponse.json(
      { success: false, message: "Internal server error" },
      { status: 500 }
    );
  }
}
