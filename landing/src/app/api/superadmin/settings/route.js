import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "../../../lib/superadminAuth";
import { getSettings, updateSettings } from "../../../lib/settingsRegistry";
import { supabaseAdmin } from "../../../lib/supabaseClient";
import { recordAdminAuditEvent } from "@/lib/operations";

export async function GET(request) {
  const auth = await authorizeSuperadminRequest(request);
  if (!auth.ok) return auth.response;

  try {
    const settings = await getSettings();
    return NextResponse.json({
      success: true,
      settings: {
        widgetHostUrl: settings.widgetHostUrl || "http://localhost:3000",
        environmentStatus: {
          superadminEmailConfigured: Boolean((process.env.SORA_SUPERADMIN_EMAIL || "").trim()),
          superadminPasswordConfigured: Boolean((process.env.SORA_SUPERADMIN_PASSWORD || "").trim()),
          superadminSessionSecretConfigured: Boolean((process.env.SORA_SUPERADMIN_SESSION_SECRET || "").trim()),
          cronSecretConfigured: Boolean((process.env.CRON_SECRET || "").trim()),
        },
      },
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error.message || "Unable to load platform settings." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  const auth = await authorizeSuperadminRequest(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ success: false, message: "Invalid settings payload." }, { status: 400 });
  }

  if (body.newPassword !== undefined || body.sessionSecret !== undefined || body.superadminEmail !== undefined) {
    return NextResponse.json(
      {
        success: false,
        message:
          "Superadmin credentials (SORA_SUPERADMIN_EMAIL, SORA_SUPERADMIN_PASSWORD, SORA_SUPERADMIN_SESSION_SECRET) are environment-level secrets and must be changed via deployment environment configuration, not runtime file writes.",
      },
      { status: 400 }
    );
  }

  if (!body.widgetHostUrl || typeof body.widgetHostUrl !== "string") {
    return NextResponse.json(
      { success: false, message: "Missing widgetHostUrl in request." },
      { status: 400 }
    );
  }

  try {
    const updated = await updateSettings({
      widgetHostUrl: body.widgetHostUrl.trim(),
    });
    await recordAdminAuditEvent(supabaseAdmin, {
      action: "settings_updated",
      adminIdentity: "superadmin",
      targetType: "sora_settings",
      targetId: "widgetHostUrl",
      summary: { widgetHostUrl: updated.widgetHostUrl },
    });
    return NextResponse.json({ success: true, widgetHostUrl: updated.widgetHostUrl });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error.message || "Unable to save settings." },
      { status: 500 }
    );
  }
}
