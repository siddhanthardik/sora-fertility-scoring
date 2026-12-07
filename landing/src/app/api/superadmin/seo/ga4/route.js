import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "../../../../lib/superadminAuth";
import { getGa4DashboardData } from "../../../../../lib/seo-command/ga4-client";

export async function GET(request) {
  const auth = await authorizeSuperadminRequest(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const days = searchParams.get("days") || "28";
  const startDate = searchParams.get("startDate") || undefined;
  const endDate = searchParams.get("endDate") || undefined;

  const ga4 = await getGa4DashboardData({ days, startDate, endDate });
  return NextResponse.json({ success: true, ga4 });
}
