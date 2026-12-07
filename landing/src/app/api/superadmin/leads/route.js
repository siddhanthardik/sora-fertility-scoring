import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../lib/supabaseClient";
import { authorizeSuperadminRequest } from "../../../lib/superadminAuth";
import { recordAdminAuditEvent } from "@/lib/operations";

const ALLOWED_LEAD_STATUSES = ["new", "contacted", "consultation_booked", "archived"];

export async function GET(request) {
  const auth = await authorizeSuperadminRequest(request);
  if (!auth.ok) return auth.response;

  try {
    if (!supabaseAdmin) {
      return NextResponse.json(
        { success: false, message: "Supabase connection is not configured." },
        { status: 503 }
      );
    }

    const { searchParams } = new URL(request.url);
    const search = String(searchParams.get("search") || "").trim().toLowerCase();
    const status = String(searchParams.get("status") || "all").trim().toLowerCase();
    const clinicId = String(searchParams.get("clinicId") || "all").trim();
    const consultation = String(searchParams.get("consultation") || "all").trim().toLowerCase();
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "50", 10) || 50));

    const [{ data, error }, { data: clinics }] = await Promise.all([
      supabaseAdmin.from("leads").select("*").order("created_at", { ascending: false }),
      supabaseAdmin.from("clinic_registry").select("clinic_id, name, status").order("name", { ascending: true }),
    ]);

    if (error) {
      console.error("Error fetching leads:", error);
      return NextResponse.json(
        { success: false, message: "Failed to fetch leads." },
        { status: 500 }
      );
    }

    const filtered = (data || []).filter((l) => {
      if (status !== "all" && l.status !== status) return false;
      if (clinicId !== "all" && l.clinic_id !== clinicId) return false;
      if (consultation === "yes" && !l.consultation_request) return false;
      if (consultation === "no" && l.consultation_request) return false;
      if (search) {
        const hay = `${l.name || ""} ${l.email || ""} ${l.phone || ""}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const offset = (safePage - 1) * limit;

    return NextResponse.json({
      success: true,
      data: filtered.slice(offset, offset + limit),
      clinics: clinics || [],
      pagination: { page: safePage, limit, total, totalPages },
    });
  } catch (error) {
    console.error("Superadmin Leads Error:", error);
    return NextResponse.json(
      { success: false, message: "Internal server error." },
      { status: 500 }
    );
  }
}

export async function PATCH(request) {
  const auth = await authorizeSuperadminRequest(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  if (!supabaseAdmin) {
    return NextResponse.json(
      { success: false, message: "Supabase connection is not configured." },
      { status: 503 }
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    const { leadId, clinicId, status, adminNote } = body;

    if (!leadId) {
      return NextResponse.json({ success: false, message: "leadId is required." }, { status: 400 });
    }

    const { data: existing, error: findErr } = await supabaseAdmin
      .from("leads")
      .select("*")
      .eq("id", leadId)
      .maybeSingle();

    if (findErr || !existing) {
      return NextResponse.json({ success: false, message: "Lead not found." }, { status: 404 });
    }

    const updates = { updated_at: new Date().toISOString() };
    const auditActions = [];

    if (clinicId !== undefined && clinicId !== existing.clinic_id) {
      if (clinicId) {
        const { data: targetClinic } = await supabaseAdmin
          .from("clinic_registry")
          .select("clinic_id, name")
          .eq("clinic_id", clinicId)
          .maybeSingle();
        if (!targetClinic) {
          return NextResponse.json(
            { success: false, message: "Target clinic does not exist." },
            { status: 400 }
          );
        }
      }
      auditActions.push(existing.clinic_id ? "lead_transferred" : "lead_assigned");
      updates.clinic_id = clinicId || null;
    }

    if (status !== undefined && status !== existing.status) {
      if (!ALLOWED_LEAD_STATUSES.includes(status)) {
        return NextResponse.json(
          { success: false, message: "Invalid lead status." },
          { status: 400 }
        );
      }
      auditActions.push("lead_status_changed");
      updates.status = status;
    }

    const existingPayload =
      existing.payload && typeof existing.payload === "object" && !Array.isArray(existing.payload)
        ? { ...existing.payload }
        : {};
    const history = Array.isArray(existingPayload.audit_history)
      ? [...existingPayload.audit_history]
      : [];

    if (auditActions.length > 0) {
      history.unshift({
        actions: auditActions,
        fromClinicId: existing.clinic_id || null,
        toClinicId: updates.clinic_id !== undefined ? updates.clinic_id : existing.clinic_id,
        fromStatus: existing.status,
        toStatus: updates.status || existing.status,
        at: updates.updated_at,
      });
    }

    if (typeof adminNote === "string" && adminNote.trim()) {
      const notes = Array.isArray(existingPayload.admin_notes)
        ? [...existingPayload.admin_notes]
        : [];
      notes.unshift({
        note: adminNote.trim().slice(0, 500),
        at: updates.updated_at,
      });
      existingPayload.admin_notes = notes.slice(0, 25);
      auditActions.push("lead_note_added");
    }

    existingPayload.audit_history = history.slice(0, 30);
    updates.payload = existingPayload;

    const { data: updated, error: updateErr } = await supabaseAdmin
      .from("leads")
      .update(updates)
      .eq("id", leadId)
      .select()
      .single();

    if (updateErr) {
      return NextResponse.json({ success: false, message: updateErr.message }, { status: 500 });
    }

    await recordAdminAuditEvent(supabaseAdmin, {
      action: auditActions[0] || "lead_updated",
      adminIdentity: "superadmin",
      targetType: "lead",
      targetId: leadId,
      summary: {
        fromClinicId: existing.clinic_id || null,
        toClinicId: updated.clinic_id || null,
        status: updated.status,
      },
    });

    return NextResponse.json({ success: true, lead: updated }, { status: 200 });
  } catch (error) {
    console.error("Superadmin Leads PATCH Error:", error);
    return NextResponse.json(
      { success: false, message: "Internal server error." },
      { status: 500 }
    );
  }
}
