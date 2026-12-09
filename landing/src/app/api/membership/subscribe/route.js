import { NextResponse } from "next/server";
import { getConsumerSession } from "@/lib/consumer-auth";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import { createMembershipSubscription } from "@/lib/membership/subscriptions";

export async function POST(request) {
  const session = await getConsumerSession();
  if (!session.user) {
    return NextResponse.json(
      { success: false, message: "Please sign in to subscribe to a membership plan." },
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
    const planSlug = typeof body?.planSlug === "string" ? body.planSlug.trim() : "";
    const rawInterval = body?.interval === undefined || body?.interval === null ? "monthly" : body.interval;
    if (!["monthly", "quarterly"].includes(rawInterval)) {
      return NextResponse.json(
        { success: false, message: "Billing interval must be monthly or quarterly." },
        { status: 400 }
      );
    }
    const interval = rawInterval;

    if (!planSlug) {
      return NextResponse.json({ success: false, message: "Plan slug is required." }, { status: 400 });
    }

    const { data: plan } = await supabaseAdmin
      .from("membership_plans")
      .select("*")
      .eq("slug", planSlug)
      .eq("is_active", true)
      .maybeSingle();

    if (!plan) {
      return NextResponse.json({ success: false, message: "Active membership plan not found." }, { status: 404 });
    }

    const result = await createMembershipSubscription({
      plan,
      interval,
      user: session.user,
      supabaseAdmin,
    });

    if (!result.ok) {
      return NextResponse.json(
        { success: false, message: result.message },
        { status: result.status || 400 }
      );
    }

    return NextResponse.json({ success: true, subscription: result.subscription }, { status: 200 });
  } catch (error) {
    console.error("Membership subscribe error:", error);
    return NextResponse.json(
      { success: false, message: "Unable to initiate membership subscription." },
      { status: 500 }
    );
  }
}
