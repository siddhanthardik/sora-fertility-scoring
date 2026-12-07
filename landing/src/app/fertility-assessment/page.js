import ClientAssessment from "./ClientAssessment";
import { buildMetadata, getStructuredData } from "@/lib/seo";

export const revalidate = 0;

const DEFAULT_TITLE = "Free Online Fertility Assessment for Women | SORA";
const DEFAULT_DESCRIPTION =
  "Explore your reproductive health with SORA's free fertility assessment. Understand relevant fertility factors and prepare for an informed conversation with a specialist.";
const CANONICAL_URL = "https://www.sorafertility.com/fertility-assessment";

export async function generateMetadata() {
  const base = await buildMetadata(
    "/fertility-assessment",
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
                url: "https://www.sorafertility.com/hero-fertility.jpg",
                alt: "Woman reflecting calmly in natural morning light",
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
        name: "Fertility Assessment",
        item: CANONICAL_URL,
      },
    ],
  },
]);

export default async function FertilityAssessment() {
  const customJsonLd = await getStructuredData("/fertility-assessment");
  const jsonLd = customJsonLd || DEFAULT_JSON_LD;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd }}
      />
      <ClientAssessment />
    </>
  );
}
