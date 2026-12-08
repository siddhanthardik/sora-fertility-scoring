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
    "Digital Store — Guides, Workbooks & Programmes | SORA Fertility",
    "Explore SORA's evidence-aligned digital fertility guides, PCOS workbooks, egg freezing planners, and educational programmes with instant download access."
  );
  return {
    ...base,
    alternates: {
      canonical: base.alternates?.canonical || "https://www.sorafertility.com/products",
    },
    openGraph: {
      title: "SORA Digital Store — Fertility Guides, Workbooks & Programmes",
      description:
        "Evidence-aligned digital guides, workbooks, and educational programmes for fertility awareness, PCOS, IVF preparation, and family planning.",
      url: "https://www.sorafertility.com/products",
      type: "website",
    },
    robots: base.robots || { index: true, follow: true },
  };
}

export default async function ProductsPage() {
  const products = await listPublishedProducts();
  return <ClientProducts initialProducts={products.map(toPublicProductDTO)} />;
}
