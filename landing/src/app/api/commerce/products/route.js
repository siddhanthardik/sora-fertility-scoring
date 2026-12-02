import { NextResponse } from "next/server";
import { listPublishedProducts } from "@/lib/commerce/catalog";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category") || "All";
    const products = await listPublishedProducts({ category });

    return NextResponse.json({
      success: true,
      products: products.map((p) => ({
        id: p.id,
        slug: p.slug,
        title: p.title,
        short_description: p.short_description,
        category: p.category,
        product_type: p.product_type,
        price_paise: p.price_paise,
        currency: p.currency,
        cover_image_url: p.cover_image_url,
        is_sample: Boolean(p.metadata?.is_sample),
      })),
    });
  } catch (error) {
    console.error("List products error:", error);
    return NextResponse.json(
      { success: false, message: "Unable to load products." },
      { status: 500 }
    );
  }
}
