import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const CANONICAL_SITEMAP_ORIGIN = "https://www.sorafertility.com";

const STATIC_PUBLIC_ROUTES = [
  "",
  "/about",
  "/blog",
  "/book-appointment",
  "/contact",
  "/cookie-policy",
  "/fertility-assessment",
  "/ivf-clinics",
  "/membership",
  "/membership/plans",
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
];

const PRIVATE_PREFIXES = [
  "/superadmin",
  "/clinic",
  "/clinician",
  "/my-journey",
  "/my-account",
  "/checkout",
  "/order",
  "/widget",
  "/crm",
  "/api",
];

function isValidPublicSlug(slug) {
  if (typeof slug !== "string") return false;
  const trimmed = slug.trim();
  if (!trimmed || /\s/.test(trimmed) || trimmed.includes("..") || trimmed.includes("/") || trimmed.includes("?")) {
    return false;
  }
  return /^[a-z0-9][a-z0-9-_]*$/i.test(trimmed);
}

function normalizeSitemapUrl(origin, pathname) {
  const cleanOrigin = String(origin || CANONICAL_SITEMAP_ORIGIN).replace(/\/+$/, "");
  const cleanPath = pathname === "" || pathname === "/" ? "" : `/${String(pathname).replace(/^\/+|\/+$/g, "")}`;
  if (PRIVATE_PREFIXES.some((prefix) => cleanPath === prefix || cleanPath.startsWith(`${prefix}/`))) {
    return null;
  }
  return `${cleanOrigin}${cleanPath}`;
}

export function buildSitemapEntries({
  posts = [],
  products = [],
  baseUrl = CANONICAL_SITEMAP_ORIGIN,
  now = new Date(),
} = {}) {
  const nowIso = new Date(now).toISOString();
  const seen = new Set();
  const entries = [];

  const pushUnique = (pathname, { lastModified, changeFrequency, priority }) => {
    const url = normalizeSitemapUrl(baseUrl, pathname);
    if (!url || seen.has(url)) return;
    seen.add(url);
    entries.push({ url, lastModified, changeFrequency, priority });
  };

  for (const route of STATIC_PUBLIC_ROUTES) {
    pushUnique(route, {
      lastModified: nowIso,
      changeFrequency: route === "" ? "weekly" : "monthly",
      priority: route === "" ? 1 : 0.8,
    });
  }

  for (const post of Array.isArray(posts) ? posts : []) {
    if (!post || post.published !== true || !isValidPublicSlug(post.slug)) continue;
    pushUnique(`/blog/${post.slug.trim()}`, {
      lastModified: new Date(post.updated_at || post.created_at || now).toISOString(),
      changeFrequency: "weekly",
      priority: 0.7,
    });
  }

  for (const product of Array.isArray(products) ? products : []) {
    if (
      !product ||
      product.status !== "published" ||
      product.metadata?.is_available === false ||
      !isValidPublicSlug(product.slug)
    ) {
      continue;
    }
    pushUnique(`/products/${product.slug.trim()}`, {
      lastModified: new Date(product.updated_at || product.created_at || now).toISOString(),
      changeFrequency: "weekly",
      priority: 0.8,
    });
  }

  return entries;
}

export default async function sitemap() {
  let posts = [];
  let products = [];

  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (supabaseUrl && supabaseKey) {
      const supabase = createClient(supabaseUrl, supabaseKey);

      const [postsRes, productsRes] = await Promise.all([
        supabase
          .from("blog_posts")
          .select("slug, published, updated_at, created_at")
          .eq("published", true),
        supabase
          .from("consumer_products")
          .select("slug, status, updated_at, created_at, metadata")
          .eq("status", "published"),
      ]);

      if (Array.isArray(postsRes?.data)) posts = postsRes.data;
      if (Array.isArray(productsRes?.data)) products = productsRes.data;
    }
  } catch (error) {
    console.error("Error generating sitemap for dynamic routes:", error);
  }

  return buildSitemapEntries({ posts, products, baseUrl: CANONICAL_SITEMAP_ORIGIN });
}
