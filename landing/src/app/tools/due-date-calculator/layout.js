const TITLE = "Pregnancy Due Date Calculator – Estimate Your Due Date | SORA";
const DESCRIPTION =
  "Estimate your pregnancy due date using your last menstrual period or the available date options. Understand how pregnancy dating works with SORA's free calculator.";
const CANONICAL_URL = "https://www.sorafertility.com/tools/due-date-calculator";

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
        url: "https://www.sorafertility.com/due-date-hero.jpg",
        alt: "Expectant mother sitting calmly in natural daylight beside a notebook",
      },
    ],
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
        name: "Due Date Calculator",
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
