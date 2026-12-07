import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "../../../lib/superadminAuth";
import { supabaseAdmin } from "../../../lib/supabaseClient";
import { recordAdminAuditEvent } from "@/lib/operations";

export const dynamic = "force-dynamic";

function csvSafeCell(value) {
  const str = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function GET(request) {
  const auth = await authorizeSuperadminRequest(request);
  if (!auth.ok) return auth.response;

  if (!supabaseAdmin) {
    return NextResponse.json(
      { success: false, message: "Database client is not configured." },
      { status: 503 }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const search = String(searchParams.get("search") || "").trim().toLowerCase();
    const status = String(searchParams.get("status") || "all").trim().toLowerCase();
    const source = String(searchParams.get("source") || "all").trim().toLowerCase();
    const format = String(searchParams.get("format") || "json").trim().toLowerCase();
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "50", 10) || 50));

    const { data, error } = await supabaseAdmin
      .from("subscribers")
      .select("id, email, source, status, created_at, updated_at")
      .order("created_at", { ascending: false });

    if (error) throw error;

    const filtered = (data || []).filter((s) => {
      if (status !== "all" && s.status !== status) return false;
      if (source !== "all" && String(s.source || "").toLowerCase() !== source) return false;
      if (search && !String(s.email || "").toLowerCase().includes(search)) return false;
      return true;
    });

    if (format === "csv") {
      const header = ["email", "source", "status", "created_at"].join(",");
      const rows = filtered
        .filter((s) => s.status === "active")
        .map((s) =>
          [
            csvSafeCell(s.email),
            csvSafeCell(s.source || ""),
            csvSafeCell(s.status),
            csvSafeCell(s.created_at),
          ].join(",")
        );
      return new NextResponse([header, ...rows].join("\n"), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="sora-active-subscribers.csv"',
        },
      });
    }

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const offset = (safePage - 1) * limit;

    return NextResponse.json(
      {
        success: true,
        subscribers: filtered.slice(offset, offset + limit),
        pagination: { page: safePage, limit, total, totalPages },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Fetch Subscribers Error:", error);
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(request) {
  const auth = await authorizeSuperadminRequest(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  if (!supabaseAdmin) {
    return NextResponse.json(
      { success: false, message: "Database client is not configured." },
      { status: 503 }
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    const { subscriberId, action } = body;

    // Never allow silent resubscription from admin panel
    if (!subscriberId || action !== "unsubscribe") {
      return NextResponse.json(
        {
          success: false,
          message: "Only explicit unsubscribe actions are permitted.",
        },
        { status: 400 }
      );
    }

    const { data: updated, error } = await supabaseAdmin
      .from("subscribers")
      .update({ status: "unsubscribed", updated_at: new Date().toISOString() })
      .eq("id", subscriberId)
      .select("id, email, source, status, created_at, updated_at")
      .maybeSingle();

    if (error) throw error;
    if (!updated) {
      return NextResponse.json({ success: false, message: "Subscriber not found." }, { status: 404 });
    }

    await recordAdminAuditEvent(supabaseAdmin, {
      action: "subscriber_unsubscribed",
      adminIdentity: "superadmin",
      targetType: "subscriber",
      targetId: subscriberId,
      summary: { status: "unsubscribed" },
    });

    return NextResponse.json({ success: true, subscriber: updated }, { status: 200 });
  } catch (error) {
    console.error("Update Subscriber Error:", error);
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
  }
}
