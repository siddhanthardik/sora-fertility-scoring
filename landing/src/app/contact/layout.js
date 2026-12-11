import { buildMetadata } from "@/lib/seo";

export async function generateMetadata() {
  return buildMetadata(
    "/contact",
    "Contact SORA Fertility | Support & Clinic Partnerships",
    "Get in touch with the SORA Fertility team for consumer support, reproductive-health guidance inquiries, or IVF clinic partnerships."
  );
}

export default function ContactLayout({ children }) {
  return children;
}
