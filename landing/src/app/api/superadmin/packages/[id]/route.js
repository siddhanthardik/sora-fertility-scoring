import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "@/app/lib/superadminAuth";
import { updatePackage } from "@/app/lib/settingsRegistry";

export async function PATCH(request, context) {
  const auth = await authorizeSuperadminRequest(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    if (!id || !body || typeof body !== "object") {
      return NextResponse.json({ success: false, message: "Invalid package update payload." }, { status: 400 });
    }

    const updated = await updatePackage(id, body);
    return NextResponse.json({ success: true, package: updated });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || "Could not update package." }, { status: 400 });
  }
}
