const TITLE = "Period Calculator – Estimate Your Next Period Date | SORA";
const DESCRIPTION =
  "Use SORA's free period calculator to estimate your next period date and understand your menstrual cycle. Learn about cycle length, tracking and period changes.";
const CANONICAL_URL = "https://www.sorafertility.com/tools/period-calculator";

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
        url: "https://www.sorafertility.com/hero-fertility.jpg",
        alt: "Woman in natural daylight tracking her menstrual cycle and personal notes",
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
        name: "Period Calculator",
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
