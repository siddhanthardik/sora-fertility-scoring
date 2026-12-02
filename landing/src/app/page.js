import { createClient } from "@supabase/supabase-js";
import ClientHome from "./ClientHome";
import { buildMetadata, getStructuredData } from "@/lib/seo";

export const revalidate = 0;

export async function generateMetadata() {
  return buildMetadata(
    "/",
    "SORA Fertility | Your Reproductive-Health Companion",
    "Understand your reproductive health, explore free fertility planning tools, and keep your personal fertility journey organised in one place."
  );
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
      .select("id, title, slug, excerpt, category, cover_image, created_at")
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
  const [jsonLd, featuredPosts] = await Promise.all([
    getStructuredData("/"),
    getFeaturedPosts(),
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
