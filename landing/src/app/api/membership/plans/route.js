import { NextResponse } from "next/server";
import { getSupabaseAnonClient } from "@/lib/consumer-auth";
import { getActiveMembershipPlans } from "@/lib/membership/service";

export async function GET() {
  const anon = getSupabaseAnonClient();
  const plans = await getActiveMembershipPlans(anon);
  return NextResponse.json({ success: true, plans });
}
