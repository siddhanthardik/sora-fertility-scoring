import ClientCheckout from "./ClientCheckout";
import {
  getPublishedProductBySlug,
  toPublicProductDTO,
} from "@/lib/commerce/catalog";

export const revalidate = 0;

export const metadata = {
  title: "Checkout | SORA Fertility",
  description: "Secure Razorpay checkout for SORA digital fertility guides.",
  robots: { index: false, follow: false },
};

export default async function CheckoutPage({ searchParams }) {
  const params = (await searchParams) || {};
  const slug = typeof params.product === "string" ? params.product : "";
  const product = slug ? await getPublishedProductBySlug(slug) : null;

  return <ClientCheckout product={toPublicProductDTO(product)} />;
}
