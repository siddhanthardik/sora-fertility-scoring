const TITLE = "Free Fertility Tools & Cycle Calculators | SORA Fertility";
const DESCRIPTION =
  "Explore SORA's free, browser-private fertility tools: Period Calculator, Ovulation Calculator, Due Date Calculator, Egg Freezing Planner, BMI Calculator, and Fertility & PCOS Assessments.";
const CANONICAL_URL = "https://www.sorafertility.com/tools";

export const metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: CANONICAL_URL,
  },
  robots: { index: true, follow: true },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: CANONICAL_URL,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
};

const JSON_LD = JSON.stringify([
  {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: TITLE,
    description: DESCRIPTION,
    url: CANONICAL_URL,
    isPartOf: { "@type": "WebSite", name: "SORA Fertility", url: "https://www.sorafertility.com" },
  },
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "https://www.sorafertility.com" },
      { "@type": "ListItem", position: 2, name: "Fertility Tools", item: CANONICAL_URL },
    ],
  },
]);

export default function Layout({ children }) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />
      {children}
    </>
  );
}
