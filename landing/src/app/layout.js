import "./globals.css";
import MarketingScripts from "./components/MarketingScripts";
import { getGlobalSeoSettings } from "@/lib/seo-command/global-settings";

export async function generateMetadata() {
  const globalSeo = await getGlobalSeoSettings();
  const canonicalDomain = globalSeo.canonical_domain || "https://www.sorafertility.com";
  const defaultOgImage = globalSeo.default_og_image || "/sora-logo.png";

  let metadataBase;
  try {
    metadataBase = new URL(canonicalDomain);
  } catch {
    metadataBase = new URL("https://www.sorafertility.com");
  }

  return {
    metadataBase,
    title: "SORA Fertility | Your Reproductive-Health Companion",
    description: globalSeo.default_meta_description,
    keywords:
      "fertility journey, fertility assessment, PCOS assessment, ovulation calculator, period calculator, egg freezing planner, reproductive health companion",
    openGraph: {
      title: "SORA Fertility | Your Reproductive-Health Companion",
      description: globalSeo.default_meta_description,
      url: canonicalDomain,
      siteName: "SORA Fertility",
      locale: "en_IN",
      type: "website",
      images: [
        {
          url: defaultOgImage,
          width: 1200,
          height: 630,
          alt: "SORA Fertility",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: "SORA Fertility | Your Reproductive-Health Companion",
      description: globalSeo.default_meta_description,
      images: [defaultOgImage],
    },
  };
}

export default async function RootLayout({ children }) {
  const globalSeo = await getGlobalSeoSettings();
  const schemas = [
    globalSeo.organization_schema,
    globalSeo.website_schema,
    globalSeo.default_structured_data,
  ].filter((item) => item && typeof item === "object");

  return (
    <html lang="en" data-scroll-behavior="smooth">
      <head>
        <link rel="icon" href="/sora-logo.png" sizes="any" />
        {schemas.length > 0 && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(schemas.length === 1 ? schemas[0] : schemas) }}
          />
        )}
      </head>
      <body>
        <MarketingScripts />
        {children}
      </body>
    </html>
  );
}
