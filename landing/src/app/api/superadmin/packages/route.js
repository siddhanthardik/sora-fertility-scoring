import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "@/app/lib/superadminAuth";
import { getPackages, createPackage } from "@/app/lib/settingsRegistry";

export async function GET(request) {
  const auth = await authorizeSuperadminRequest(request);
  if (!auth.ok) return auth.response;

  try {
    const packages = await getPackages();
    return NextResponse.json({ success: true, packages });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || "Unable to fetch packages." }, { status: 500 });
  }
}

export async function POST(request) {
  const auth = await authorizeSuperadminRequest(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ success: false, message: "Invalid package payload." }, { status: 400 });
    }
    const newPackage = await createPackage(body);
    return NextResponse.json({ success: true, package: newPackage });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || "Could not create package." }, { status: 400 });
  }
}
