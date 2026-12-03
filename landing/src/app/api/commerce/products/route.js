import { NextResponse } from "next/server";
import {
  listPublishedProducts,
  toPublicProductDTO,
} from "@/lib/commerce/catalog";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category") || "All";
    const products = await listPublishedProducts({ category });

    return NextResponse.json({
      success: true,
      products: products.map((p) => {
        const dto = toPublicProductDTO(p);
        return {
          id: dto.id,
          slug: dto.slug,
          title: dto.title,
          short_description: dto.short_description,
          category: dto.category,
          product_type: dto.product_type,
          price_paise: dto.price_paise,
          currency: dto.currency,
          cover_image_url: dto.cover_image_url,
          is_sample: dto.is_sample,
        };
      }),
    });
  } catch (error) {
    console.error("List products error:", error);
    return NextResponse.json(
      { success: false, message: "Unable to load products." },
      { status: 500 }
    );
  }
}
