import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "@/app/lib/superadminAuth";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import { getSuperadminVerificationDocUrl } from "@/lib/care/superadminClinicians";

export async function GET(request, context) {
  const auth = await authorizeSuperadminRequest(request);
  if (!auth.ok) return auth.response;

  const params = await context?.params;
  const documentId = params?.docId || "";

  const result = await getSuperadminVerificationDocUrl({
    supabaseAdmin,
    documentId,
  });

  if (!result.ok) {
    return NextResponse.json(
      { success: false, message: result.message },
      { status: result.status || 400 }
    );
  }

  return NextResponse.json({
    success: true,
    signedUrl: result.signedUrl,
    expiresInSeconds: result.expiresInSeconds,
  });
}
