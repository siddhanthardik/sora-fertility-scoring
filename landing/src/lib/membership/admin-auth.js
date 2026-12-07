import { NextResponse } from "next/server";
import { requireSameOrigin, requireSuperadmin } from "@/app/lib/superadminAuth";

export async function authorizeMembershipAdmin(request, { checkOrigin = false } = {}) {
  try {
    await requireSuperadmin();
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, message: "Unauthorized superadmin session." },
        { status: 401 }
      ),
    };
  }

  if (checkOrigin) {
    try {
      requireSameOrigin(request);
    } catch {
      return {
        ok: false,
        response: NextResponse.json(
          { success: false, message: "Invalid request origin." },
          { status: 403 }
        ),
      };
    }
  }

  return { ok: true };
}
