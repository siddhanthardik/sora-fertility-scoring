import { getSeoSupabaseClient } from "./logger.js";

export const CANONICAL_PUBLIC_ORIGIN = "https://sorafertility.com";

export function normalizeSoraCanonicalDomain(domain) {
  const raw = String(domain || "").trim().replace(/\/+$/, "");
  if (!raw) return CANONICAL_PUBLIC_ORIGIN;
  try {
    const parsed = new URL(raw);
    if (parsed.hostname.toLowerCase() === "www.sorafertility.com") {
      parsed.hostname = "sorafertility.com";
      parsed.protocol = "https:";
      return parsed.toString().replace(/\/+$/, "");
    }
    return raw;
  } catch {
    return raw;
  }
}

export const DEFAULT_GLOBAL_SEO_SETTINGS = {
  id: "default",
  canonical_domain: CANONICAL_PUBLIC_ORIGIN,
  default_title_template: "%s | SORA Fertility",
  default_meta_description:
    "Understand your reproductive health, explore free fertility planning tools, and keep your personal fertility journey organised in one place.",
  default_og_image: "/sora-logo.png",
  sitemap_enabled: true,
  robots_allow_indexing: true,
  robots_disallow_paths: ["/api/", "/widget/", "/_next/"],
  organization_schema: {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "SORA Fertility",
    url: CANONICAL_PUBLIC_ORIGIN,
    logo: `${CANONICAL_PUBLIC_ORIGIN}/sora-logo.png`,
  },
  website_schema: {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "SORA Fertility",
    url: CANONICAL_PUBLIC_ORIGIN,
  },
  default_structured_data: null,
  gsc_site_url: "",
  ga4_property_id: "",
};

function isValidHttpUrl(val) {
  try {
    const parsed = new URL(val);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function parseOptionalJsonObject(value, fieldLabel) {
  if (value === undefined) return { ok: true, provided: false, value: undefined };
  if (value === null || value === "") return { ok: true, provided: true, value: null };
  if (typeof value === "object" && !Array.isArray(value)) {
    return { ok: true, provided: true, value };
  }
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (parsed && typeof parsed === "object") {
        return { ok: true, provided: true, value: parsed };
      }
      return { ok: false, message: `${fieldLabel} must be a valid JSON-LD object.` };
    } catch {
      return { ok: false, message: `${fieldLabel} is not valid JSON.` };
    }
  }
  return { ok: false, message: `${fieldLabel} must be a valid JSON-LD object.` };
}

/**
 * Validate partial or full global SEO settings updates.
 * Preserves existing valid settings when optional fields are omitted.
 */
export function validateGlobalSeoSettings(input = {}, existing = DEFAULT_GLOBAL_SEO_SETTINGS) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, message: "Invalid settings payload." };
  }

  const merged = {
    ...DEFAULT_GLOBAL_SEO_SETTINGS,
    ...(existing || {}),
  };

  if (input.canonical_domain !== undefined) {
    const domain = String(input.canonical_domain || "").trim().replace(/\/+$/, "");
    if (!domain || !isValidHttpUrl(domain) || !domain.startsWith("https://")) {
      return { ok: false, message: "Primary canonical domain must be a valid https:// URL." };
    }
    merged.canonical_domain = domain;
  }

  if (input.default_title_template !== undefined) {
    const tpl = String(input.default_title_template || "").trim();
    if (!tpl) {
      return { ok: false, message: "Default title template cannot be empty." };
    }
    merged.default_title_template = tpl.slice(0, 120);
  }

  if (input.default_meta_description !== undefined) {
    const desc = String(input.default_meta_description || "").trim();
    if (!desc) {
      return { ok: false, message: "Default meta description cannot be empty." };
    }
    merged.default_meta_description = desc.slice(0, 320);
  }

  if (input.default_og_image !== undefined) {
    const ogImg = String(input.default_og_image || "").trim();
    if (!ogImg) {
      return { ok: false, message: "Default Open Graph image cannot be empty." };
    }
    if (!ogImg.startsWith("/") && !isValidHttpUrl(ogImg)) {
      return { ok: false, message: "Default Open Graph image must be a root-relative path or https:// URL." };
    }
    merged.default_og_image = ogImg;
  }

  if (input.sitemap_enabled !== undefined) {
    merged.sitemap_enabled = Boolean(input.sitemap_enabled);
  }

  if (input.robots_allow_indexing !== undefined) {
    merged.robots_allow_indexing = Boolean(input.robots_allow_indexing);
  }

  if (input.robots_disallow_paths !== undefined) {
    const rawList = Array.isArray(input.robots_disallow_paths)
      ? input.robots_disallow_paths
      : String(input.robots_disallow_paths || "")
          .split(/[\n,]/)
          .map((s) => s.trim())
          .filter(Boolean);
    const invalidPath = rawList.find((p) => !String(p).startsWith("/"));
    if (invalidPath) {
      return { ok: false, message: `Robots disallow path must start with "/": ${invalidPath}` };
    }
    merged.robots_disallow_paths = Array.from(new Set(rawList.map((p) => String(p).trim())));
  }

  for (const [key, label] of [
    ["organization_schema", "Organization schema"],
    ["website_schema", "Website schema"],
    ["default_structured_data", "Default structured data"],
  ]) {
    const parsed = parseOptionalJsonObject(input[key], label);
    if (!parsed.ok) return parsed;
    if (parsed.provided) {
      // Never overwrite valid org/website schema with empty null unless explicitly clearing default_structured_data
      if (parsed.value !== null || key === "default_structured_data") {
        merged[key] = parsed.value;
      }
    }
  }

  if (input.gsc_site_url !== undefined) {
    const gscUrl = String(input.gsc_site_url || "").trim();
    if (gscUrl && !gscUrl.startsWith("sc-domain:") && !isValidHttpUrl(gscUrl)) {
      return {
        ok: false,
        message: "Search Console property must be a valid https:// URL or sc-domain: property.",
      };
    }
    merged.gsc_site_url = gscUrl;
  }

  if (input.ga4_property_id !== undefined) {
    const rawGa4 = String(input.ga4_property_id || "").trim().replace(/^properties\//i, "");
    if (rawGa4 && !/^\d{5,20}$/.test(rawGa4)) {
      return {
        ok: false,
        message: "GA4 Property ID must be numeric (e.g., 123456789).",
      };
    }
    merged.ga4_property_id = rawGa4;
  }

  return { ok: true, value: merged };
}

export async function getGlobalSeoSettings({ supabase = null } = {}) {
  const client = supabase || getSeoSupabaseClient();
  if (!client) {
    return { ...DEFAULT_GLOBAL_SEO_SETTINGS, source: "default" };
  }

  try {
    const { data, error } = await client
      .from("seo_global_settings")
      .select("*")
      .eq("id", "default")
      .maybeSingle();

    if (error || !data) {
      return { ...DEFAULT_GLOBAL_SEO_SETTINGS, source: "default" };
    }

    return {
      ...DEFAULT_GLOBAL_SEO_SETTINGS,
      ...data,
      canonical_domain: normalizeSoraCanonicalDomain(
        data.canonical_domain || DEFAULT_GLOBAL_SEO_SETTINGS.canonical_domain
      ),
      default_title_template: data.default_title_template || DEFAULT_GLOBAL_SEO_SETTINGS.default_title_template,
      default_meta_description:
        data.default_meta_description || DEFAULT_GLOBAL_SEO_SETTINGS.default_meta_description,
      default_og_image: data.default_og_image || DEFAULT_GLOBAL_SEO_SETTINGS.default_og_image,
      gsc_site_url: data.gsc_site_url || "",
      ga4_property_id: data.ga4_property_id || "",
      source: "database",
    };
  } catch {
    return { ...DEFAULT_GLOBAL_SEO_SETTINGS, source: "default" };
  }
}

export async function saveGlobalSeoSettings({ input, supabase = null } = {}) {
  const client = supabase || getSeoSupabaseClient();
  if (!client) {
    return { ok: false, message: "Supabase is not configured." };
  }

  const existing = await getGlobalSeoSettings({ supabase: client });
  const validated = validateGlobalSeoSettings(input, existing);
  if (!validated.ok) return validated;

  const row = {
    id: "default",
    canonical_domain: validated.value.canonical_domain,
    default_title_template: validated.value.default_title_template,
    default_meta_description: validated.value.default_meta_description,
    default_og_image: validated.value.default_og_image,
    sitemap_enabled: validated.value.sitemap_enabled,
    robots_allow_indexing: validated.value.robots_allow_indexing,
    robots_disallow_paths: validated.value.robots_disallow_paths,
    organization_schema: validated.value.organization_schema,
    website_schema: validated.value.website_schema,
    default_structured_data: validated.value.default_structured_data,
    gsc_site_url: validated.value.gsc_site_url || null,
    ga4_property_id: validated.value.ga4_property_id || null,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await client
    .from("seo_global_settings")
    .upsert(row, { onConflict: "id" })
    .select()
    .single();

  if (error) {
    return { ok: false, message: error.message || "Failed to save global SEO settings." };
  }

  return { ok: true, settings: { ...DEFAULT_GLOBAL_SEO_SETTINGS, ...data, source: "database" } };
}
