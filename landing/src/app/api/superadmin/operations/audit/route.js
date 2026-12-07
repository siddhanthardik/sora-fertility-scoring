import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "@/app/lib/superadminAuth";
import { supabaseAdmin } from "@/app/lib/supabaseClient";

export async function GET(request) {
  const auth = await authorizeSuperadminRequest(request);
  if (!auth.ok) return auth.response;

  if (!supabaseAdmin) {
    return NextResponse.json(
      { success: false, message: "Database client is not configured." },
      { status: 503 }
    );
  }

  try {
    const [{ data: adminEvents }, { data: membershipEvents }, { data: products }] =
      await Promise.all([
        supabaseAdmin
          .from("sora_events")
          .select("id, metadata, created_at")
          .eq("event_name", "admin_audit")
          .order("created_at", { ascending: false })
          .limit(60),
        supabaseAdmin
          .from("membership_events")
          .select("id, user_id, event_type, actor_type, actor_id, details, created_at")
          .order("created_at", { ascending: false })
          .limit(40),
        supabaseAdmin
          .from("consumer_products")
          .select("id, slug, title, status, updated_at")
          .order("updated_at", { ascending: false })
          .limit(20),
      ]);

    const logs = [];

    for (const ev of adminEvents || []) {
      const m = ev.metadata || {};
      logs.push({
        id: `audit-${ev.id}`,
        action: m.action || "admin_action",
        adminIdentity: m.adminIdentity || "superadmin",
        targetType: m.targetType || "platform",
        targetId: m.targetId || "-",
        summary: m.summary || {},
        timestamp: ev.created_at,
      });
    }

    for (const me of membershipEvents || []) {
      logs.push({
        id: `mem-${me.id}`,
        action: `membership_${me.event_type}`,
        adminIdentity: me.actor_id || me.actor_type || "superadmin",
        targetType: "user_membership",
        targetId: me.user_id,
        summary: { plan_slug: me.details?.plan_slug || null },
        timestamp: me.created_at,
      });
    }

    for (const p of products || []) {
      logs.push({
        id: `prod-${p.id}`,
        action: `product_status_${p.status}`,
        adminIdentity: "superadmin",
        targetType: "consumer_product",
        targetId: p.id,
        summary: { title: p.title, slug: p.slug, status: p.status },
        timestamp: p.updated_at,
      });
    }

    logs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    return NextResponse.json(
      { success: true, logs: logs.slice(0, 100) },
      { status: 200 }
    );
  } catch (error) {
    console.error("Superadmin audit GET error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load operational audit history." },
      { status: 500 }
    );
  }
}
