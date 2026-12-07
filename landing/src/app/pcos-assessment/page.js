import ClientPcosAssessment from "./ClientPcosAssessment";
import { buildMetadata, getStructuredData } from "@/lib/seo";

export const revalidate = 0;

const DEFAULT_TITLE = "PCOS Symptoms & Risk Assessment – Free Online Tool | SORA";
const DEFAULT_DESCRIPTION =
  "Explore common PCOS symptoms with SORA's free risk assessment. Understand menstrual, hormonal and reproductive health signs and when to seek medical advice.";
const CANONICAL_URL = "https://www.sorafertility.com/pcos-assessment";

export async function generateMetadata() {
  const base = await buildMetadata(
    "/pcos-assessment",
    DEFAULT_TITLE,
    DEFAULT_DESCRIPTION
  );

  return {
    ...base,
    alternates: {
      canonical: base.alternates?.canonical || CANONICAL_URL,
    },
    robots: base.robots || { index: true, follow: true },
    openGraph: {
      title: base.openGraph?.title || base.title || DEFAULT_TITLE,
      description:
        base.openGraph?.description || base.description || DEFAULT_DESCRIPTION,
      url: CANONICAL_URL,
      type: "website",
      images:
        base.openGraph?.images?.length > 0
          ? base.openGraph.images
          : [
              {
                url: "https://www.sorafertility.com/hero-pcos.png",
                alt: "Woman in natural light reflecting on menstrual and hormonal health",
              },
            ],
    },
  };
}

const DEFAULT_JSON_LD = JSON.stringify([
  {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    url: CANONICAL_URL,
    isPartOf: {
      "@type": "WebSite",
      name: "SORA Fertility",
      url: "https://www.sorafertility.com",
    },
  },
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: "https://www.sorafertility.com",
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Fertility Tools",
        item: "https://www.sorafertility.com/tools",
      },
      {
        "@type": "ListItem",
        position: 3,
        name: "PCOS Assessment",
        item: CANONICAL_URL,
      },
    ],
  },
]);

export default async function PcosAssessment() {
  const customJsonLd = await getStructuredData("/pcos-assessment");
  const jsonLd = customJsonLd || DEFAULT_JSON_LD;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd }}
      />
      <ClientPcosAssessment />
    </>
  );
}
