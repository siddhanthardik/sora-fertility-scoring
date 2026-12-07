const TITLE = "BMI Fertility Calculator – Understand BMI & Reproductive Health | SORA";
const DESCRIPTION =
  "Calculate your Body Mass Index (BMI) in metric or imperial units and understand how BMI relates to ovulation, fertility, and pregnancy planning—along with its limitations.";
const CANONICAL_URL = "https://www.sorafertility.com/tools/bmi-calculator";

export const metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: CANONICAL_URL,
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: CANONICAL_URL,
    type: "website",
    images: [
      {
        url: "https://www.sorafertility.com/bmi-hero.jpg",
        alt: "Woman sitting calmly in natural daylight preparing fresh fruit and herbal tea",
      },
    ],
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
