const TITLE = "Egg Freezing Planner – Understand Your Options | SORA";
const DESCRIPTION =
  "Explore the factors involved in planning egg freezing, understand the process and use SORA's free egg freezing planner to organise your next steps.";
const CANONICAL_URL = "https://www.sorafertility.com/tools/egg-freezing-planner";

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
        url: "https://www.sorafertility.com/egg-freezing-hero.jpg",
        alt: "Woman sitting calmly by a sunlit window with a notebook and tea",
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
        name: "Egg Freezing Planner",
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
