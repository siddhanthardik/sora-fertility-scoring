import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "../../../lib/superadminAuth";
import { getSettings, updateSettings } from "../../../lib/settingsRegistry";

export async function GET(request) {
  const auth = await authorizeSuperadminRequest(request);
  if (!auth.ok) return auth.response;

  try {
    const settings = await getSettings();
    return NextResponse.json({ success: true, widgetHostUrl: settings.widgetHostUrl });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error.message || "Unable to load settings." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  const auth = await authorizeSuperadminRequest(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json().catch(() => null);
    if (!body?.widgetHostUrl || typeof body.widgetHostUrl !== "string") {
      return NextResponse.json(
        { success: false, message: "Missing widgetHostUrl in request." },
        { status: 400 }
      );
    }

    const updated = await updateSettings({
      widgetHostUrl: body.widgetHostUrl.trim(),
    });
    return NextResponse.json({ success: true, widgetHostUrl: updated.widgetHostUrl });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error.message || "Unable to save settings." },
      { status: 500 }
    );
  }
}
