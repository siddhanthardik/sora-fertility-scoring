import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import { authorizeMembershipAdmin } from "@/lib/membership/admin-auth";
import {
  adminListPlans,
  adminSavePlan,
  adminTogglePlanActive,
} from "@/lib/membership/service";

export async function GET(request) {
  const auth = await authorizeMembershipAdmin(request);
  if (!auth.ok) return auth.response;

  if (!supabaseAdmin) {
    return NextResponse.json(
      { success: false, message: "Database admin client unavailable." },
      { status: 503 }
    );
  }

  try {
    const plans = await adminListPlans(supabaseAdmin);
    return NextResponse.json({ success: true, plans });
  } catch (err) {
    return NextResponse.json(
      { success: false, message: err.message || "Unable to fetch plans." },
      { status: 500 }
    );
  }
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
  const res = await adminSavePlan(supabaseAdmin, body);
  if (!res.ok) {
    return NextResponse.json({ success: false, message: res.message }, { status: res.status });
  }
  return NextResponse.json({ success: true, plan: res.plan }, { status: 201 });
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
  const res = await adminTogglePlanActive(supabaseAdmin, body || {});
  if (!res.ok) {
    return NextResponse.json({ success: false, message: res.message }, { status: res.status });
  }
  return NextResponse.json({ success: true, plan: res.plan });
}
