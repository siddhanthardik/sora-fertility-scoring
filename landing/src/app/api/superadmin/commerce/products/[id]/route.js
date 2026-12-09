import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "@/app/lib/superadminAuth";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import {
  mapDbProductToAdminDTO,
  resolveUiStatus,
  validateProductPayload,
} from "@/lib/commerce/admin";
import { recordAdminAuditEvent } from "@/lib/operations";

export const dynamic = "force-dynamic";

export async function GET(request, { params }) {
  const auth = await authorizeSuperadminRequest(request);
  if (!auth.ok) return auth.response;

  if (!supabaseAdmin) {
    return NextResponse.json(
      { success: false, message: "Database client is not configured." },
      { status: 503 }
    );
  }

  try {
    const { id } = await params;
    const { data: product, error } = await supabaseAdmin
      .from("consumer_products")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }
    if (!product) {
      return NextResponse.json({ success: false, message: "Product not found." }, { status: 404 });
    }

    return NextResponse.json(
      { success: true, product: mapDbProductToAdminDTO(product) },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Superadmin product GET error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load product." },
      { status: 500 }
    );
  }
}

export async function PATCH(request, { params }) {
  const auth = await authorizeSuperadminRequest(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  if (!supabaseAdmin) {
    return NextResponse.json(
      { success: false, message: "Database client is not configured." },
      { status: 503 }
    );
  }

  try {
    const { id } = await params;
    const { data: existing, error: fetchErr } = await supabaseAdmin
      .from("consumer_products")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (fetchErr) {
      return NextResponse.json({ success: false, message: fetchErr.message }, { status: 500 });
    }
    if (!existing) {
      return NextResponse.json({ success: false, message: "Product not found." }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const validated = validateProductPayload(body, {
      isUpdate: true,
      existingMetadata: existing.metadata || {},
    });

    if (!validated.ok) {
      return NextResponse.json(
        { success: false, message: validated.errors[0], errors: validated.errors },
        { status: 400 }
      );
    }

    if (validated.data.slug && validated.data.slug !== existing.slug) {
      const { data: conflict } = await supabaseAdmin
        .from("consumer_products")
        .select("id")
        .eq("slug", validated.data.slug)
        .neq("id", id)
        .maybeSingle();

      if (conflict) {
        return NextResponse.json(
          { success: false, message: "Another product already uses this slug." },
          { status: 409 }
        );
      }
    }

    const { data: updated, error: updateErr } = await supabaseAdmin
      .from("consumer_products")
      .update({
        ...validated.data,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select()
      .single();

    if (updateErr) {
      return NextResponse.json({ success: false, message: updateErr.message }, { status: 500 });
    }

    const dto = mapDbProductToAdminDTO(updated);
    const prevUiStatus = resolveUiStatus(existing);
    if (dto.status !== prevUiStatus) {
      await recordAdminAuditEvent(supabaseAdmin, {
        action: `product_${dto.status}`,
        adminIdentity: "superadmin",
        targetType: "consumer_product",
        targetId: id,
        summary: { slug: dto.slug, fromStatus: prevUiStatus, toStatus: dto.status },
      });
    }

    return NextResponse.json(
      { success: true, product: dto },
      { status: 200 }
    );
  } catch (error) {
    console.error("Superadmin product PATCH error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to update product." },
      { status: 500 }
    );
  }
}

export async function PUT(request, context) {
  return PATCH(request, context);
}

export async function DELETE(request, { params }) {
  const auth = await authorizeSuperadminRequest(request, { checkOrigin: true });
  if (!auth.ok) return auth.response;

  if (!supabaseAdmin) {
    return NextResponse.json(
      { success: false, message: "Database client is not configured." },
      { status: 503 }
    );
  }

  try {
    const { id } = await params;
    const { data: existing, error: fetchErr } = await supabaseAdmin
      .from("consumer_products")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (fetchErr) {
      return NextResponse.json({ success: false, message: fetchErr.message }, { status: 500 });
    }
    if (!existing) {
      return NextResponse.json({ success: false, message: "Product not found." }, { status: 404 });
    }

    const [{ count: orderRefCount }, { count: entitlementRefCount }] = await Promise.all([
      supabaseAdmin
        .from("consumer_order_items")
        .select("id", { count: "exact", head: true })
        .eq("product_id", id),
      supabaseAdmin
        .from("consumer_entitlements")
        .select("id", { count: "exact", head: true })
        .eq("product_id", id),
    ]);

    const hasReferences = Number(orderRefCount || 0) > 0 || Number(entitlementRefCount || 0) > 0;

    if (hasReferences) {
      const nextMeta = {
        ...(existing.metadata && typeof existing.metadata === "object" ? existing.metadata : {}),
        archived: true,
        is_available: false,
      };
      const { data: archivedRow, error: archErr } = await supabaseAdmin
        .from("consumer_products")
        .update({
          status: "archived",
          metadata: nextMeta,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .select()
        .single();

      if (archErr) {
        return NextResponse.json({ success: false, message: archErr.message }, { status: 500 });
      }

      await recordAdminAuditEvent(supabaseAdmin, {
        action: "product_archived",
        adminIdentity: "superadmin",
        targetType: "consumer_product",
        targetId: id,
        summary: {
          slug: existing.slug,
          reason: "Preserved historical orders and entitlements",
          orderRefCount: Number(orderRefCount || 0),
        },
      });

      return NextResponse.json(
        {
          success: true,
          mode: "archived",
          message: "Product archived because it has existing orders or customer entitlements.",
          product: mapDbProductToAdminDTO(archivedRow),
        },
        { status: 200 }
      );
    }

    const { error: deleteErr } = await supabaseAdmin
      .from("consumer_products")
      .delete()
      .eq("id", id);

    if (deleteErr) {
      return NextResponse.json({ success: false, message: deleteErr.message }, { status: 500 });
    }

    await recordAdminAuditEvent(supabaseAdmin, {
      action: "product_deleted",
      adminIdentity: "superadmin",
      targetType: "consumer_product",
      targetId: id,
      summary: { slug: existing.slug, title: existing.title },
    });

    return NextResponse.json(
      {
        success: true,
        mode: "deleted",
        message: "Product permanently deleted.",
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Superadmin product DELETE error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to delete product." },
      { status: 500 }
    );
  }
}
