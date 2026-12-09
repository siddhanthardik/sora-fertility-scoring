import { NextResponse } from "next/server.js";
import { supabaseAdmin } from "../../../../lib/supabaseClient.js";
import { listPublishedClinicians } from "../../../../../lib/care/directory.js";
import { requireConsumerContext } from "../../../../../lib/journey/auth-context.js";

export async function handleCareCliniciansGet(
  request,
  {
    getConsumerContext = requireConsumerContext,
    adminClient = supabaseAdmin,
    listClinicians = listPublishedClinicians,
  } = {}
) {
  const ctx = await getConsumerContext();
  if (!ctx.ok) return ctx.response;

  const { searchParams } = new URL(request.url);
  const result = await listClinicians({
    supabaseAdmin: adminClient,
    authenticatedUserId: ctx.user.id,
    categorySlug: searchParams.get("category") || "",
    mode: searchParams.get("mode") || "",
    query: searchParams.get("q") || "",
  });

  if (!result.ok) {
    return ctx.applyCookies(
      NextResponse.json(
        {
          success: false,
          unavailable: Boolean(result.unavailable),
          message: result.message,
          categories: [],
          clinicians: [],
        },
        { status: result.status || 500 }
      )
    );
  }

  return ctx.applyCookies(
    NextResponse.json({
      success: true,
      isActiveMember: result.isActiveMember,
      categories: result.categories,
      clinicians: result.clinicians,
    })
  );
}

export async function GET(request) {
  return handleCareCliniciansGet(request);
}
