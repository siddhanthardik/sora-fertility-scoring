import { NextResponse } from "next/server";
import {
  getLearningContentForAccess,
  requireConsumerFeatureAccess,
} from "@/lib/membership/service";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const scope = searchParams.get("scope") || "free";

  if (scope === "premium") {
    const gate = await requireConsumerFeatureAccess("member_learning_guides");
    if (!gate.ok) return gate.response;

    const content = getLearningContentForAccess(true);
    return gate.applyCookies(
      NextResponse.json({
        success: true,
        tier: gate.decision.effectiveTier,
        guides: content.premiumGuides,
      })
    );
  }

  const content = getLearningContentForAccess(false);
  return NextResponse.json({
    success: true,
    tier: "free",
    freeGuides: content.freeGuides,
    premiumPreviews: content.premiumGuides,
  });
}
