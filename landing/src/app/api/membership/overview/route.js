import { NextResponse } from "next/server";
import { requireConsumerContext } from "@/lib/journey/auth-context";
import { getConsumerMembershipState } from "@/lib/membership/service";

export async function GET() {
  const ctx = await requireConsumerContext();
  if (!ctx.ok) return ctx.response;

  const state = await getConsumerMembershipState({
    client: ctx.client,
    userId: ctx.user.id,
  });

  return ctx.applyCookies(
    NextResponse.json({
      success: true,
      user: { id: ctx.user.id, email: ctx.user.email },
      ...state,
    })
  );
}
