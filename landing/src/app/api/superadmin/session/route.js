import { NextResponse } from "next/server";
import {
  clearSuperadminSession,
  requireSameOrigin,
  requireSuperadmin,
  setSuperadminSession,
  verifyCredentials,
} from "../../../lib/superadminAuth";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    await requireSuperadmin(request);
    return NextResponse.json(
      { authenticated: true },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch {
    return NextResponse.json(
      { authenticated: false, message: "Superadmin session is missing or expired." },
      { status: 401, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  }
}

export async function POST(request) {
  const originCheck = authorizeSameOrigin(request);
  if (originCheck) return originCheck;

  const { email, password } = await request.json().catch(() => ({}));
  if (!verifyCredentials(email || "", password || "")) {
    return NextResponse.json(
      { success: false, message: "Invalid superadmin email or password." },
      { status: 401 }
    );
  }

  try {
    await setSuperadminSession();
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error.message || "Superadmin session is not configured." },
      { status: 500 }
    );
  }
}

export async function DELETE(request) {
  const originCheck = authorizeSameOrigin(request);
  if (originCheck) return originCheck;

  await clearSuperadminSession();
  return NextResponse.json({ success: true });
}

function authorizeSameOrigin(request) {
  try {
    requireSameOrigin(request);
    return null;
  } catch {
    return NextResponse.json({ success: false, message: "Invalid request origin." }, { status: 403 });
  }
}
