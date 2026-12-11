import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import {
  CHECKOUT_FUNNEL_EVENT_SET,
  sanitizeCheckoutAnalyticsPayload,
} from "@/lib/commerce/analytics";

const CLIENT_ALLOWED_EVENTS = new Set([
  "product_page_viewed",
  "checkout_started",
  "razorpay_order_created",
  "razorpay_checkout_opened",
  "payment_attempted",
  "payment_failed",
]);

/**
 * Records non-sensitive checkout funnel analytics events.
 * Server-authoritative events (`payment_captured`, `purchase_completed`) are rejected
 * from browser callers and emitted exclusively after server-side Razorpay verification.
 */
export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ success: false, message: "Invalid analytics payload." }, { status: 400 });
    }

    const eventName = String(body.event_name || "").trim();
    if (!CHECKOUT_FUNNEL_EVENT_SET.has(eventName) || !CLIENT_ALLOWED_EVENTS.has(eventName)) {
      return NextResponse.json(
        { success: false, message: "Event is not permitted from client analytics." },
        { status: 400 }
      );
    }

    if (!supabaseAdmin) {
      return NextResponse.json({ success: false, message: "Analytics storage unavailable." }, { status: 503 });
    }

    const clean = sanitizeCheckoutAnalyticsPayload(body);
    const row = {
      session_id: typeof clean.session_id === "string" ? clean.session_id.slice(0, 64) : null,
      event_name: eventName,
      order_ref: typeof clean.order_ref === "string" ? clean.order_ref.slice(0, 64) : null,
      product_slug: typeof clean.product_slug === "string" ? clean.product_slug.slice(0, 120) : null,
      utm_source: typeof clean.utm_source === "string" ? clean.utm_source.slice(0, 100) : null,
      utm_medium: typeof clean.utm_medium === "string" ? clean.utm_medium.slice(0, 100) : null,
      utm_campaign: typeof clean.utm_campaign === "string" ? clean.utm_campaign.slice(0, 120) : null,
      utm_content: typeof clean.utm_content === "string" ? clean.utm_content.slice(0, 120) : null,
      landing_page: typeof clean.landing_page === "string" ? clean.landing_page.slice(0, 200) : null,
      referrer_category: typeof clean.referrer_category === "string" ? clean.referrer_category.slice(0, 40) : null,
      device_category: typeof clean.device_category === "string" ? clean.device_category.slice(0, 40) : null,
      browser_category: typeof clean.browser_category === "string" ? clean.browser_category.slice(0, 40) : null,
      is_in_app_browser: Boolean(clean.is_in_app_browser),
      in_app_browser_name:
        typeof clean.in_app_browser_name === "string" ? clean.in_app_browser_name.slice(0, 60) : null,
      amount_paise: Number.isInteger(clean.amount_paise) && clean.amount_paise >= 0 ? clean.amount_paise : null,
      currency: typeof clean.currency === "string" && clean.currency.length === 3 ? clean.currency : "INR",
      event_timestamp: new Date().toISOString(),
    };

    const { error } = await supabaseAdmin.from("consumer_checkout_events").insert([row]);
    if (error) {
      return NextResponse.json({ success: false, message: "Unable to persist analytics event." }, { status: 500 });
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (err) {
    console.error("Commerce analytics POST error:", err?.message || "unknown");
    return NextResponse.json({ success: false, message: "Analytics error." }, { status: 500 });
  }
}
