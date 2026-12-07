import { createClient } from "@supabase/supabase-js";
import ClientHome from "./ClientHome";
import { buildMetadata, getStructuredData } from "@/lib/seo";

export const revalidate = 0;

const HOME_TITLE = "SORA Fertility | Your Reproductive-Health Companion";
const HOME_DESCRIPTION =
  "Understand your reproductive health, explore free fertility planning tools, and keep your personal fertility journey organised in one place.";
const HOME_CANONICAL = "https://www.sorafertility.com";

export async function generateMetadata() {
  const base = await buildMetadata("/", HOME_TITLE, HOME_DESCRIPTION);
  return {
    ...base,
    alternates: {
      canonical: base.alternates?.canonical || HOME_CANONICAL,
    },
    robots: base.robots || { index: true, follow: true },
    openGraph: {
      title: base.openGraph?.title || base.title || HOME_TITLE,
      description: base.openGraph?.description || base.description || HOME_DESCRIPTION,
      url: HOME_CANONICAL,
      type: "website",
    },
    twitter: base.twitter || {
      card: "summary_large_image",
      title: base.title || HOME_TITLE,
      description: base.description || HOME_DESCRIPTION,
    },
  };
}

async function getFeaturedPosts() {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseKey) return [];

    const supabase = createClient(supabaseUrl, supabaseKey);
    const { data, error } = await supabase
      .from("blog_posts")
      .select("id, title, slug, excerpt, category, cover_image, content, published_at, created_at")
      .eq("published", true)
      .order("created_at", { ascending: false })
      .limit(3);

    if (error || !data) return [];
    return data;
  } catch {
    return [];
  }
}

export default async function Home() {
  const [dbJsonLd, featuredPosts] = await Promise.all([
    getStructuredData("/"),
    getFeaturedPosts(),
  ]);

  const jsonLd =
    dbJsonLd ||
    JSON.stringify([
      {
        "@context": "https://schema.org",
        "@type": "WebSite",
        name: "SORA Fertility",
        url: HOME_CANONICAL,
      },
      {
        "@context": "https://schema.org",
        "@type": "Organization",
        name: "SORA Fertility",
        url: HOME_CANONICAL,
        logo: "https://www.sorafertility.com/sora-logo.png",
      },
    ]);

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd }}
        />
      )}
      <ClientHome featuredPosts={featuredPosts} />
    </>
  );
}
