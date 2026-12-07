import ClientProducts from "./ClientProducts";
import {
  listPublishedProducts,
  toPublicProductDTO,
} from "@/lib/commerce/catalog";
import { buildMetadata } from "@/lib/seo";

export const revalidate = 0;

export async function generateMetadata() {
  const base = await buildMetadata(
    "/products",
    "Digital Guides & Programmes | SORA Fertility",
    "Explore SORA's evidence-aligned digital guides and educational programmes for fertility awareness, PCOS, IVF preparation, and family planning."
  );
  return {
    ...base,
    alternates: {
      canonical: base.alternates?.canonical || "https://www.sorafertility.com/products",
    },
    robots: base.robots || { index: true, follow: true },
  };
}

export default async function ProductsPage() {
  const products = await listPublishedProducts();
  return <ClientProducts initialProducts={products.map(toPublicProductDTO)} />;
}
