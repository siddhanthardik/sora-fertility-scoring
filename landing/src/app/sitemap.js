import { createClient } from "@supabase/supabase-js";

export default async function sitemap() {
  const baseUrl = "https://www.sorafertility.com";

  // Public consumer & B2B marketing routes (excludes private /clinic, /superadmin, /widget, /my-journey, /my-account, /checkout, /order, /crm)
  const staticRoutes = [
    "",
    "/about",
    "/blog",
    "/book-appointment",
    "/contact",
    "/cookie-policy",
    "/fertility-assessment",
    "/ivf-clinics",
    "/membership",
    "/pcos-assessment",
    "/pcos-assessment/sample",
    "/privacy-policy",
    "/products",
    "/sample-report",
    "/terms-of-service",
    "/tools",
    "/tools/bmi-calculator",
    "/tools/due-date-calculator",
    "/tools/egg-freezing-planner",
    "/tools/ovulation-calculator",
    "/tools/period-calculator",
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date().toISOString(),
    changeFrequency: route === "" ? "weekly" : "monthly",
    priority: route === "" ? 1 : 0.8,
  }));

  // Fetch dynamic routes (published blog posts)
  let dynamicRoutes = [];
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (supabaseUrl && supabaseKey) {
      const supabase = createClient(supabaseUrl, supabaseKey);
      const { data: posts } = await supabase
        .from("blog_posts")
        .select("slug, updated_at")
        .eq("published", true);

      if (posts) {
        dynamicRoutes = posts.map((post) => ({
          url: `${baseUrl}/blog/${post.slug}`,
          lastModified: new Date(post.updated_at || new Date()).toISOString(),
          changeFrequency: "weekly",
          priority: 0.7,
        }));
      }

      const { data: publishedProducts } = await supabase
        .from("consumer_products")
        .select("slug, updated_at, metadata")
        .eq("status", "published");

      if (publishedProducts) {
        const productRoutes = publishedProducts
          .filter((p) => p.slug && p.metadata?.is_available !== false)
          .map((p) => ({
            url: `${baseUrl}/products/${p.slug}`,
            lastModified: new Date(p.updated_at || new Date()).toISOString(),
            changeFrequency: "weekly",
            priority: 0.8,
          }));
        dynamicRoutes = [...dynamicRoutes, ...productRoutes];
      }
    }
  } catch (error) {
    console.error("Error generating sitemap for dynamic routes:", error);
  }

  return [...staticRoutes, ...dynamicRoutes];
}
