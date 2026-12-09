import { NextResponse } from "next/server";
import {
  listPublishedProducts,
  toPublicProductDTO,
} from "@/lib/commerce/catalog";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category") || "All";
    const products = await listPublishedProducts({ category });

    return NextResponse.json(
      {
        success: true,
        products: products.map((p) => {
          const dto = toPublicProductDTO(p);
          return {
            id: dto.id,
            slug: dto.slug,
            title: dto.title,
            subtitle: dto.subtitle,
            short_description: dto.short_description,
            shortDescription: dto.shortDescription,
            category: dto.category,
            product_type: dto.product_type,
            productType: dto.productType,
            price_paise: dto.price_paise,
            priceAmount: dto.priceAmount,
            compare_at_paise: dto.compare_at_paise,
            compareAtAmount: dto.compareAtAmount,
            currency: dto.currency,
            cover_image_url: dto.cover_image_url,
            coverImageUrl: dto.coverImageUrl,
            is_sample: dto.is_sample,
          };
        }),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("List products error:", error);
    return NextResponse.json(
      { success: false, message: "Unable to load products." },
      { status: 500 }
    );
  }
}
