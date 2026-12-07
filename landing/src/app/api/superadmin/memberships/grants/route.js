import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import { authorizeMembershipAdmin } from "@/lib/membership/admin-auth";
import {
  adminGrantMembership,
  adminRevokeMembership,
  computeMembershipReport,
} from "@/lib/membership/service";
import { searchAuthUsersPaginated } from "@/lib/membership/user-search";

export async function GET(request) {
  const auth = await authorizeMembershipAdmin(request);
  if (!auth.ok) return auth.response;

  if (!supabaseAdmin) {
    return NextResponse.json(
      { success: false, message: "Database admin client unavailable." },
      { status: 503 }
    );
  }

  const { searchParams } = new URL(request.url);
  const email = (searchParams.get("email") || "").trim().toLowerCase();
  const statusFilter = (searchParams.get("status") || "").trim().toLowerCase();
  const page = Math.max(1, Number.parseInt(searchParams.get("page") || "1", 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(searchParams.get("limit") || "50", 10) || 50));
  const from = (page - 1) * limit;
  const to = from + limit - 1;

  let matchedUsers = [];
  if (email) {
    const searchRes = await searchAuthUsersPaginated(supabaseAdmin.auth.admin, {
      email,
      pageSize: 100,
      maxMatches: 25,
    });
    if (!searchRes.ok) {
      return NextResponse.json(
        { success: false, message: searchRes.message },
        { status: searchRes.status || 502 }
      );
    }
    matchedUsers = searchRes.users;
  }

  const normalizedStatus = statusFilter === "cancelled" ? "revoked" : statusFilter;

  let membershipsQuery = supabaseAdmin
    .from("user_memberships")
    .select("*, membership_plans(id, slug, name, tier_code)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, to);

  if (["active", "expired", "revoked", "pending"].includes(normalizedStatus)) {
    membershipsQuery = membershipsQuery.eq("status", normalizedStatus);
  }
  if (email && matchedUsers.length > 0) {
    membershipsQuery = membershipsQuery.in(
      "user_id",
      matchedUsers.map((u) => u.id)
    );
  }

  const [membershipsRes, eventsRes, allMembershipsRes, plansRes] = await Promise.all([
    membershipsQuery,
    supabaseAdmin
      .from("membership_events")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50),
    supabaseAdmin
      .from("user_memberships")
      .select("id, plan_id, status, expires_at, revoked_at, membership_plans(id, slug, name)"),
    supabaseAdmin.from("membership_plans").select("id, slug, name"),
  ]);

  const totalCount = membershipsRes.count || 0;
  const report = computeMembershipReport({
    memberships: allMembershipsRes.data || [],
    plans: plansRes.data || [],
  });

  return NextResponse.json({
    success: true,
    matchedUsers,
    memberships: membershipsRes.data || [],
    totalMemberships: totalCount,
    page,
    limit,
    pagination: {
      page,
      limit,
      total: totalCount,
      totalPages: Math.max(1, Math.ceil(totalCount / limit)),
    },
    events: eventsRes.data || [],
    report,
  });
}

export async function POST(request) {
  const auth = await authorizeMembershipAdmin(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  if (!supabaseAdmin) {
    return NextResponse.json(
      { success: false, message: "Database admin client unavailable." },
      { status: 503 }
    );
  }

  const body = await request.json().catch(() => null);
  const res = await adminGrantMembership(supabaseAdmin, body, "superadmin");
  if (!res.ok) {
    return NextResponse.json({ success: false, message: res.message }, { status: res.status });
  }
  return NextResponse.json({ success: true, membership: res.membership }, { status: 201 });
}

export async function PATCH(request) {
  const auth = await authorizeMembershipAdmin(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  if (!supabaseAdmin) {
    return NextResponse.json(
      { success: false, message: "Database admin client unavailable." },
      { status: 503 }
    );
  }

  const body = await request.json().catch(() => null);
  const res = await adminRevokeMembership(supabaseAdmin, body || {}, "superadmin");
  if (!res.ok) {
    return NextResponse.json({ success: false, message: res.message }, { status: res.status });
  }
  return NextResponse.json({ success: true, membership: res.membership });
}
