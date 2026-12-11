import { buildMetadata } from "@/lib/seo";

const TITLE = "BMI Fertility Calculator – Understand BMI & Reproductive Health | SORA";
const DESCRIPTION =
  "Calculate your Body Mass Index (BMI) in metric or imperial units and understand how BMI relates to ovulation, fertility, and pregnancy planning—along with its limitations.";
const CANONICAL_URL = "https://www.sorafertility.com/tools/bmi-calculator";

export async function generateMetadata() {
  return buildMetadata("/tools/bmi-calculator", TITLE, DESCRIPTION, {
    defaultCanonical: CANONICAL_URL,
    defaultOgImage: "https://www.sorafertility.com/bmi-hero.jpg",
  });
}

const JSON_LD = JSON.stringify([
  {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: TITLE,
    description: DESCRIPTION,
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
        name: "BMI Fertility Calculator",
        item: CANONICAL_URL,
      },
    ],
  },
]);

export default function Layout({ children }) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON_LD }}
      />
      {children}
    </>
  );
}
