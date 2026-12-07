import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "@/app/lib/superadminAuth";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import { buildCustomerDirectory } from "@/lib/operations";

async function listAllAuthUsers(authAdmin) {
  const seen = new Set();
  const users = [];
  let page = 1;
  while (page <= 50) {
    const { data, error } = await authAdmin.listUsers({ page, perPage: 100 });
    if (error) return { ok: false, message: error.message };
    const batch = Array.isArray(data?.users) ? data.users : [];
    for (const u of batch) {
      if (!u?.id || seen.has(u.id)) continue;
      seen.add(u.id);
      users.push(u);
    }
    if (batch.length < 100 && !data?.nextPage) break;
    page = data?.nextPage || page + 1;
  }
  return { ok: true, users };
}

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
    const { searchParams } = new URL(request.url);
    const search = String(searchParams.get("search") || "").trim().toLowerCase();
    const period = String(searchParams.get("period") || "all").trim();
    const membershipStatus = String(searchParams.get("membershipStatus") || "all").trim().toLowerCase();
    const purchaseFilter = String(searchParams.get("purchaseActivity") || "all").trim().toLowerCase();
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "25", 10) || 25));

    const [usersRes, profilesRes, ordersRes, membershipsRes] = await Promise.all([
      listAllAuthUsers(supabaseAdmin.auth.admin),
      supabaseAdmin
        .from("consumer_profiles")
        .select("user_id, display_name, deletion_requested_at, created_at, updated_at"),
      supabaseAdmin
        .from("consumer_orders")
        .select("id, user_id, status, total_paise, created_at")
        .not("user_id", "is", null),
      supabaseAdmin
        .from("user_memberships")
        .select("id, user_id, status, expires_at, revoked_at, created_at, membership_plans(id, slug, name)")
        .order("created_at", { ascending: false }),
    ]);

    if (!usersRes.ok) {
      return NextResponse.json(
        { success: false, message: "Unable to load customer accounts." },
        { status: 502 }
      );
    }

    const directory = buildCustomerDirectory({
      authUsers: usersRes.users,
      profiles: profilesRes.data || [],
      orders: ordersRes.data || [],
      memberships: membershipsRes.data || [],
    });

    let cutoff = null;
    if (period === "7d") cutoff = new Date(Date.now() - 7 * 86400_000);
    else if (period === "30d") cutoff = new Date(Date.now() - 30 * 86400_000);

    const filtered = directory
      .filter((c) => {
        if (search) {
          const hay = `${c.name} ${c.email}`.toLowerCase();
          if (!hay.includes(search)) return false;
        }
        if (cutoff && c.registeredAt && new Date(c.registeredAt) < cutoff) return false;
        if (membershipStatus !== "all" && c.membershipStatus !== membershipStatus) return false;
        if (purchaseFilter === "purchased" && c.oneTimePurchaseCount === 0) return false;
        if (purchaseFilter === "none" && c.oneTimePurchaseCount > 0) return false;
        return true;
      })
      .sort((a, b) => new Date(b.registeredAt || 0) - new Date(a.registeredAt || 0));

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const offset = (safePage - 1) * limit;

    return NextResponse.json(
      {
        success: true,
        customers: filtered.slice(offset, offset + limit),
        pagination: { page: safePage, limit, total, totalPages },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Superadmin customers GET error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load customer directory." },
      { status: 500 }
    );
  }
}
