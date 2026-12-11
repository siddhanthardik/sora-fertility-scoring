import ClientCheckout from "./ClientCheckout";
import {
  getPublishedProductBySlug,
  listPublishedProducts,
  toPublicProductDTO,
} from "@/lib/commerce/catalog";
import { getConsumerSession } from "@/lib/consumer-auth";

export const revalidate = 0;

export const metadata = {
  title: "Checkout | SORA Fertility",
  description: "Secure Razorpay checkout for SORA digital fertility guides and workbooks.",
  robots: { index: false, follow: false },
};

export default async function CheckoutPage({ searchParams }) {
  const params = (await searchParams) || {};
  const slug = typeof params.product === "string" ? params.product : "";
  const cartMode = params.cart === "1" || params.cart === "true";
  const recoverToken = typeof params.recover === "string" ? params.recover.trim() : "";
  const product = slug ? await getPublishedProductBySlug(slug) : null;
  const published = cartMode ? await listPublishedProducts() : [];

  let consumerEmail = "";
  try {
    const session = await getConsumerSession();
    consumerEmail = session?.user?.email || "";
  } catch {
    consumerEmail = "";
  }

  return (
    <ClientCheckout
      product={toPublicProductDTO(product)}
      cartMode={cartMode}
      recoverToken={recoverToken}
      catalogProducts={published.map(toPublicProductDTO)}
      initialEmail={consumerEmail}
    />
  );
}
