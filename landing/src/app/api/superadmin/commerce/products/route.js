import { NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "@/app/lib/superadminAuth";
import { supabaseAdmin } from "@/app/lib/supabaseClient";
import {
  mapDbProductToAdminDTO,
  resolveUiStatus,
  validateProductPayload,
} from "@/lib/commerce/admin";

export const dynamic = "force-dynamic";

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
    const category = String(searchParams.get("category") || "").trim();
    const status = String(searchParams.get("status") || "").trim().toLowerCase();
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "20", 10) || 20));

    const { data: products, error: prodErr } = await supabaseAdmin
      .from("consumer_products")
      .select("*")
      .order("updated_at", { ascending: false });

    if (prodErr) {
      return NextResponse.json(
        { success: false, message: prodErr.message },
        { status: 500 }
      );
    }

    const { data: paidOrders } = await supabaseAdmin
      .from("consumer_orders")
      .select("id")
      .eq("status", "paid");

    const paidOrderIds = new Set((paidOrders || []).map((o) => o.id));
    const statsByProductId = new Map();

    if (paidOrderIds.size > 0) {
      const { data: items } = await supabaseAdmin
        .from("consumer_order_items")
        .select("product_id, quantity, unit_price_paise, order_id");

      for (const item of items || []) {
        if (!paidOrderIds.has(item.order_id)) continue;
        const prev = statsByProductId.get(item.product_id) || {
          salesCount: 0,
          revenuePaise: 0,
        };
        const qty = Number(item.quantity) || 1;
        prev.salesCount += qty;
        prev.revenuePaise += (Number(item.unit_price_paise) || 0) * qty;
        statsByProductId.set(item.product_id, prev);
      }
    }

    const filtered = (products || []).filter((p) => {
      if (category && category !== "all" && p.category !== category) return false;
      const uiStatus = resolveUiStatus(p);
      if (status && status !== "all" && uiStatus !== status) return false;
      if (search) {
        const hay = `${p.title || ""} ${p.slug || ""} ${p.category || ""}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const offset = (safePage - 1) * limit;
    const paged = filtered
      .slice(offset, offset + limit)
      .map((p) => mapDbProductToAdminDTO(p, statsByProductId.get(p.id)));

    return NextResponse.json(
      {
        success: true,
        products: paged,
        pagination: { page: safePage, limit, total, totalPages },
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Superadmin commerce products GET error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load digital products." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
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
    const validated = validateProductPayload(body, { isUpdate: false });
    if (!validated.ok) {
      return NextResponse.json(
        { success: false, message: validated.errors[0], errors: validated.errors },
        { status: 400 }
      );
    }

    const { data: existingSlug } = await supabaseAdmin
      .from("consumer_products")
      .select("id")
      .eq("slug", validated.data.slug)
      .maybeSingle();

    if (existingSlug) {
      return NextResponse.json(
        { success: false, message: "A product with this slug already exists." },
        { status: 409 }
      );
    }

    const { data: created, error } = await supabaseAdmin
      .from("consumer_products")
      .insert([
        {
          ...validated.data,
          storage_bucket: "consumer-products",
        },
      ])
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        product: mapDbProductToAdminDTO(created),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Superadmin commerce products POST error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to create digital product." },
      { status: 500 }
    );
  }
}
