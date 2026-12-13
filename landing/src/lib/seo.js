import { createClient } from "@supabase/supabase-js";
import {
  DEFAULT_GLOBAL_SEO_SETTINGS,
  getGlobalSeoSettings,
} from "./seo-command/global-settings.js";

export const ELIGIBLE_PUBLIC_SEO_ROUTES = [
  "/",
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

const PRIVATE_ROUTE_PREFIXES = [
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

export function normalizePageRoute(rawRoute) {
  const trimmed = String(rawRoute || "").trim();
  if (!trimmed) return "";
  if (trimmed === "/") return "/";
  const withSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return withSlash.replace(/\/+$/, "") || "/";
}

function isValidHttpUrl(val) {
  try {
    const parsed = new URL(val);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function validatePageMetaInput(body = {}) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, message: "Invalid page metadata payload." };
  }

  const page_route = normalizePageRoute(body.page_route);
  if (!page_route || !page_route.startsWith("/") || /\s/.test(page_route) || page_route.includes("?")) {
    return { ok: false, message: "Page route must be a valid path starting with '/' (without query strings)." };
  }

  if (PRIVATE_ROUTE_PREFIXES.some((p) => page_route === p || page_route.startsWith(`${p}/`))) {
    return { ok: false, message: `Private route cannot be configured for public SEO indexing: ${page_route}` };
  }

  const meta_title = String(body.meta_title || "").trim();
  if (!meta_title) {
    return { ok: false, message: "SEO title is required and cannot be empty." };
  }

  const meta_description = String(body.meta_description || "").trim();
  if (!meta_description) {
    return { ok: false, message: "Meta description is required and cannot be empty." };
  }

  const canonical_url = String(body.canonical_url || "").trim();
  if (canonical_url && !isValidHttpUrl(canonical_url)) {
    return { ok: false, message: "Canonical URL must be a valid http:// or https:// URL." };
  }

  const og_image = String(body.og_image || "").trim();
  if (og_image && !og_image.startsWith("/") && !isValidHttpUrl(og_image)) {
    return { ok: false, message: "Open Graph image must be a root-relative path or valid URL." };
  }

  const twitter_image = String(body.twitter_image || "").trim();
  if (twitter_image && !twitter_image.startsWith("/") && !isValidHttpUrl(twitter_image)) {
    return { ok: false, message: "Twitter image must be a root-relative path or valid URL." };
  }

  const twitter_card = String(body.twitter_card || "summary_large_image").trim();
  if (!["summary", "summary_large_image"].includes(twitter_card)) {
    return { ok: false, message: "Twitter card must be 'summary' or 'summary_large_image'." };
  }

  if (body.noindex !== undefined && typeof body.noindex !== "boolean") {
    return { ok: false, message: "Robots noindex must be a boolean." };
  }
  if (body.nofollow !== undefined && typeof body.nofollow !== "boolean") {
    return { ok: false, message: "Robots nofollow must be a boolean." };
  }

  let structured_data = null;
  if (body.structured_data !== undefined && body.structured_data !== null && body.structured_data !== "") {
    if (typeof body.structured_data === "string") {
      try {
        const parsed = JSON.parse(body.structured_data);
        if (!parsed || typeof parsed !== "object") {
          return { ok: false, message: "Structured data must be a valid JSON-LD object or array." };
        }
        structured_data = parsed;
      } catch {
        return { ok: false, message: "Structured data is not valid JSON-LD." };
      }
    } else if (typeof body.structured_data === "object") {
      structured_data = body.structured_data;
    } else {
      return { ok: false, message: "Structured data must be a valid JSON-LD object or array." };
    }
  }

  return {
    ok: true,
    value: {
      page_route,
      meta_title: meta_title.slice(0, 160),
      meta_description: meta_description.slice(0, 320),
      meta_keywords: String(body.meta_keywords || "").trim() || null,
      og_title: String(body.og_title || "").trim() || null,
      og_description: String(body.og_description || "").trim() || null,
      og_image: og_image || null,
      twitter_card,
      twitter_title: String(body.twitter_title || "").trim() || null,
      twitter_description: String(body.twitter_description || "").trim() || null,
      twitter_image: twitter_image || null,
      canonical_url: canonical_url || null,
      noindex: Boolean(body.noindex),
      nofollow: Boolean(body.nofollow),
      structured_data,
      ai_summary: String(body.ai_summary || "").trim() || null,
      target_entities: String(body.target_entities || "").trim() || null,
    },
  };
}

export function resolveMetadataFromRecords({
  pageRoute,
  defaultTitle,
  defaultDescription,
  defaultCanonical = "",
  defaultOgImage = "",
  ogType = "website",
  pageRecord = null,
  globalSettings = DEFAULT_GLOBAL_SEO_SETTINGS,
} = {}) {
  const normalizedRoute = normalizePageRoute(pageRoute || "/");
  const canonicalOrigin = String(
    globalSettings?.canonical_domain || DEFAULT_GLOBAL_SEO_SETTINGS.canonical_domain
  )
    .replace(/\/+$/, "")
    .replace(/^https?:\/\/www\.sorafertility\.com$/i, "https://sorafertility.com");
  const computedCanonical =
    (defaultCanonical
      ? String(defaultCanonical).replace(/^https?:\/\/www\.sorafertility\.com(?=\/|$)/i, "https://sorafertility.com")
      : "") ||
    (normalizedRoute === "/" ? canonicalOrigin : `${canonicalOrigin}${normalizedRoute}`);

  const title = pageRecord?.meta_title || defaultTitle;
  const description = pageRecord?.meta_description || defaultDescription;
  const canonical = pageRecord?.canonical_url || computedCanonical;
  const allowGlobalIndexing = globalSettings?.robots_allow_indexing !== false;
  const index = pageRecord ? !pageRecord.noindex && allowGlobalIndexing : allowGlobalIndexing;
  const follow = pageRecord ? !pageRecord.nofollow : true;

  const resolvedOgImage =
    pageRecord?.og_image ||
    defaultOgImage ||
    globalSettings?.default_og_image ||
    DEFAULT_GLOBAL_SEO_SETTINGS.default_og_image;
  const resolvedTwitterImage = pageRecord?.twitter_image || resolvedOgImage;

  const ogTitle = pageRecord?.og_title || title;
  const ogDescription = pageRecord?.og_description || description;

  const metadata = {
    title,
    description,
    alternates: {
      canonical,
    },
    robots: {
      index,
      follow,
    },
    openGraph: {
      title: ogTitle,
      description: ogDescription,
      url: canonical,
      siteName: "SORA Fertility",
      locale: "en_IN",
      type: ogType,
      images: resolvedOgImage
        ? [{ url: resolvedOgImage, width: 1200, height: 630, alt: ogTitle }]
        : [],
    },
    twitter: {
      card: pageRecord?.twitter_card || "summary_large_image",
      title: pageRecord?.twitter_title || ogTitle,
      description: pageRecord?.twitter_description || ogDescription,
      images: resolvedTwitterImage ? [resolvedTwitterImage] : [],
    },
  };

  if (pageRecord?.meta_keywords) {
    metadata.keywords = pageRecord.meta_keywords;
  }

  const other = {};
  if (pageRecord?.ai_summary) other["ai-summary"] = pageRecord.ai_summary;
  if (pageRecord?.target_entities) other["entities"] = pageRecord.target_entities;
  if (Object.keys(other).length > 0) {
    metadata.other = other;
  }

  return metadata;
}

export async function buildMetadata(
  pageRoute,
  defaultTitle,
  defaultDescription,
  options = {}
) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return resolveMetadataFromRecords({
      pageRoute,
      defaultTitle,
      defaultDescription,
      ...options,
    });
  }

  try {
    const supabase = createClient(supabaseUrl, supabaseKey);
    const normalizedRoute = normalizePageRoute(pageRoute);
    const [pageRes, globalSettings] = await Promise.all([
      supabase.from("seo_settings").select("*").eq("page_route", normalizedRoute).maybeSingle(),
      getGlobalSeoSettings({ supabase }),
    ]);

    return resolveMetadataFromRecords({
      pageRoute: normalizedRoute,
      defaultTitle,
      defaultDescription,
      ...options,
      pageRecord: pageRes?.data || null,
      globalSettings,
    });
  } catch {
    return resolveMetadataFromRecords({
      pageRoute,
      defaultTitle,
      defaultDescription,
      ...options,
    });
  }
}

export async function getStructuredData(pageRoute) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) return null;

  try {
    const supabase = createClient(supabaseUrl, supabaseKey);
    const normalizedRoute = normalizePageRoute(pageRoute);
    const { data } = await supabase
      .from("seo_settings")
      .select("structured_data")
      .eq("page_route", normalizedRoute)
      .maybeSingle();

    if (data && data.structured_data) {
      const parsed =
        typeof data.structured_data === "string"
          ? JSON.parse(data.structured_data)
          : data.structured_data;
      return JSON.stringify(parsed);
    }
  } catch (e) {
    console.error("Invalid JSON-LD", e);
  }
  return null;
}
