import { supabaseAdmin } from "../../app/lib/supabaseClient.js";
import { calculateDiscountPercent } from "./format.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Clearly labelled development sample records used ONLY in local isolated
 * development when explicitly opted in via SORA_ENABLE_DEV_SAMPLE_CATALOG=true
 * and NOT connected to staging or production Supabase.
 */
export const DEV_SAMPLE_PRODUCTS = [
  {
    id: "00000000-0000-4000-8000-000000000101",
    slug: "sample-fertility-foundations-guide",
    title: "[Sample] Fertility Foundations Digital Guide",
    short_description:
      "Development sample guide covering cycle literacy, ovulation signals, and preparing questions for a specialist consultation.",
    description:
      "This is a development sample digital product record used to verify the Phase 2 storefront, checkout, and fulfillment flow. It is not a live commercial offering.",
    category: "Fertility Education",
    product_type: "digital_guide",
    price_paise: 49900,
    currency: "INR",
    status: "published",
    cover_image_url: "/hero-fertility.jpg",
    what_you_receive: [
      "Structured cycle literacy & tracking overview (digital guide)",
      "Pre-consultation question checklist for your doctor",
      "Lifetime access to this digital edition in your order summary",
    ],
    intended_audience:
      "Individuals and couples beginning to explore fertility awareness and cycle education.",
    storage_bucket: "consumer-products",
    storage_object_path: null,
    metadata: { is_sample: true },
  },
  {
    id: "00000000-0000-4000-8000-000000000102",
    slug: "sample-ivf-preparation-companion",
    title: "[Sample] IVF Preparation Companion",
    short_description:
      "Development sample walkthrough of IVF cycle stages, terminology, and appointment preparation.",
    description:
      "This is a development sample digital product record demonstrating the IVF Preparation category in local development.",
    category: "IVF Preparation",
    product_type: "programme",
    price_paise: 99900,
    currency: "INR",
    status: "published",
    cover_image_url: "/doctors.jpg",
    what_you_receive: [
      "Plain-language guide to stimulation, retrieval, and transfer terminology",
      "Appointment note templates to organise clinic discussions",
    ],
    intended_audience:
      "Patients preparing for an upcoming IVF consultation or cycle.",
    storage_bucket: "consumer-products",
    storage_object_path: null,
    metadata: { is_sample: true },
  },
  {
    id: "00000000-0000-4000-8000-000000000103",
    slug: "sample-pcos-hormonal-handbook",
    title: "[Sample] PCOS & Cycle Awareness Handbook",
    short_description:
      "Development sample educational handbook on PCOS symptom patterns, lifestyle context, and clinical follow-up.",
    description:
      "This is a development sample digital product record demonstrating the PCOS Education category.",
    category: "PCOS Education",
    product_type: "digital_guide",
    price_paise: 59900,
    currency: "INR",
    status: "published",
    cover_image_url: "/hero-pcos.png",
    what_you_receive: [
      "Overview of PCOS diagnostic criteria and common lab markers",
      "Questions to discuss with an endocrinologist or gynaecologist",
    ],
    intended_audience:
      "Women seeking clear, structured education on PCOS and hormonal health.",
    storage_bucket: "consumer-products",
    storage_object_path: null,
    metadata: { is_sample: true },
  },
  {
    id: "00000000-0000-4000-8000-000000000104",
    slug: "sample-draft-unpublished-guide",
    title: "[Sample Draft] Unpublished Internal Guide",
    short_description: "Draft product that must never be publicly listed or purchasable.",
    description: "Draft record for testing publication state enforcement.",
    category: "Fertility Planning",
    product_type: "toolkit",
    price_paise: 79900,
    currency: "INR",
    status: "draft",
    cover_image_url: "/hero_mother_baby.png",
    what_you_receive: ["Draft item"],
    intended_audience: "Internal draft only.",
    storage_bucket: "consumer-products",
    storage_object_path: null,
    metadata: { is_sample: true },
  },
];

export function isStagingOrProductionSupabase(env = process.env) {
  const url = (env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL || "").toLowerCase();
  if (!url) return false;
  // Never allow sample products when connected to any hosted Supabase project (staging or production)
  return url.includes(".supabase.co") || url.includes(".supabase.in");
}

export function allowSampleCatalogFallback(env = process.env) {
  if (env.NODE_ENV !== "development") return false;
  if (env.SORA_ENABLE_DEV_SAMPLE_CATALOG !== "true") return false;
  if (isStagingOrProductionSupabase(env)) return false;
  return true;
}

/**
 * Strips private storage paths and internal fields before sending product data
 * to public APIs or client components.
 */
export function toPublicProductDTO(product) {
  if (!product) return null;
  const meta =
    product.metadata && typeof product.metadata === "object" ? product.metadata : {};
  const pricePaise = Number.isInteger(product.price_paise)
    ? product.price_paise
    : Number.isInteger(product.priceAmount)
    ? product.priceAmount
    : null;
  const compareAtPaise = Number.isInteger(meta.compare_at_paise)
    ? meta.compare_at_paise
    : Number.isInteger(product.compare_at_paise)
    ? product.compare_at_paise
    : null;
  const displayOrder = Number.isInteger(product.display_order)
    ? product.display_order
    : Number.isInteger(meta.display_order)
    ? meta.display_order
    : 0;
  const isAvailable =
    typeof product.is_available === "boolean"
      ? product.is_available
      : meta.is_available !== false;
  const coverImageUrl = product.cover_image_url || product.coverImageUrl || null;
  const productType = product.product_type || product.productType || "digital_guide";
  const currency = String(product.currency || "INR").toUpperCase();

  return {
    id: product.id,
    slug: product.slug,
    title: product.title,
    subtitle: meta.subtitle || null,
    short_description: product.short_description,
    shortDescription: product.short_description,
    description: product.description,
    category: product.category,
    product_type: productType,
    productType,
    price_paise: pricePaise,
    priceAmount: pricePaise,
    compare_at_paise: compareAtPaise,
    compareAtAmount: compareAtPaise,
    discountPercent: calculateDiscountPercent(pricePaise, compareAtPaise),
    currency,
    cover_image_url: coverImageUrl,
    coverImageUrl,
    what_you_receive: Array.isArray(product.what_you_receive)
      ? product.what_you_receive
      : [],
    benefits: Array.isArray(meta.benefits) ? meta.benefits : [],
    preview_content: meta.preview_content || null,
    intended_audience: product.intended_audience || null,
    seo_title: meta.seo_title || null,
    seo_description: meta.seo_description || null,
    tags: Array.isArray(meta.tags) ? meta.tags : [],
    display_order: displayOrder,
    displayOrder,
    is_available: isAvailable,
    isAvailable,
    faqs: Array.isArray(meta.faqs) ? meta.faqs : [],
    is_sample: Boolean(meta.is_sample),
    createdAt: product.created_at || null,
  };
}

function isProductAvailable(product) {
  if (!product) return false;
  if (product.is_available === false) return false;
  if (product.metadata?.is_available === false) return false;
  return true;
}

function sortPublishedProducts(products = []) {
  return [...products].sort((a, b) => {
    const orderA = Number.isInteger(a.display_order)
      ? a.display_order
      : Number.isInteger(a.metadata?.display_order)
      ? a.metadata.display_order
      : 0;
    const orderB = Number.isInteger(b.display_order)
      ? b.display_order
      : Number.isInteger(b.metadata?.display_order)
      ? b.metadata.display_order
      : 0;
    if (orderA !== orderB) return orderA - orderB;
    return String(b.created_at || "").localeCompare(String(a.created_at || ""));
  });
}

export async function listPublishedProducts({
  category,
  productsOverride,
  supabaseClient = supabaseAdmin,
  env = process.env,
} = {}) {
  if (Array.isArray(productsOverride)) {
    return sortPublishedProducts(
      productsOverride.filter(
        (p) =>
          p.status === "published" &&
          isProductAvailable(p) &&
          (!category || category === "All" || p.category === category)
      )
    );
  }

  if (supabaseClient) {
    try {
      let query = supabaseClient
        .from("consumer_products")
        .select("*")
        .eq("status", "published")
        .order("created_at", { ascending: false });

      if (category && category !== "All") {
        query = query.eq("category", category);
      }

      const { data, error } = await query;
      if (!error && Array.isArray(data)) {
        return sortPublishedProducts(data.filter(isProductAvailable));
      }
    } catch {
      // Fall through only if local dev sample fallback is explicitly permitted
    }
  }

  if (allowSampleCatalogFallback(env)) {
    return sortPublishedProducts(
      DEV_SAMPLE_PRODUCTS.filter(
        (p) =>
          p.status === "published" &&
          isProductAvailable(p) &&
          (!category || category === "All" || p.category === category)
      )
    );
  }

  return [];
}

export async function listRelatedPublishedProducts(
  product,
  { limit = 3, productsOverride, supabaseClient = supabaseAdmin, env = process.env } = {}
) {
  if (!product) return [];
  const all = await listPublishedProducts({ productsOverride, supabaseClient, env });
  const others = all.filter((p) => p.id !== product.id && p.slug !== product.slug);
  const sameCategory = others.filter((p) => p.category === product.category);
  const rest = others.filter((p) => p.category !== product.category);
  return [...sameCategory, ...rest].slice(0, limit);
}

export async function getPublishedProductBySlug(
  slug,
  { productsOverride, supabaseClient = supabaseAdmin, env = process.env } = {}
) {
  if (!slug || typeof slug !== "string") return null;

  if (Array.isArray(productsOverride)) {
    return (
      productsOverride.find(
        (p) => p.slug === slug && p.status === "published" && isProductAvailable(p)
      ) || null
    );
  }

  if (supabaseClient) {
    try {
      const { data, error } = await supabaseClient
        .from("consumer_products")
        .select("*")
        .eq("slug", slug)
        .eq("status", "published")
        .maybeSingle();

      if (!error) {
        return data && isProductAvailable(data) ? data : null;
      }
    } catch {
      // Fall through only if local dev sample fallback is permitted
    }
  }

  if (allowSampleCatalogFallback(env)) {
    return (
      DEV_SAMPLE_PRODUCTS.find(
        (p) => p.slug === slug && p.status === "published" && isProductAvailable(p)
      ) || null
    );
  }

  return null;
}

export async function getPublishedProductByIdOrSlug(
  identifier,
  { productsOverride, supabaseClient = supabaseAdmin, env = process.env } = {}
) {
  if (!identifier || typeof identifier !== "string") return null;

  if (Array.isArray(productsOverride)) {
    return (
      productsOverride.find(
        (p) =>
          (p.id === identifier || p.slug === identifier) &&
          p.status === "published" &&
          isProductAvailable(p)
      ) || null
    );
  }

  if (supabaseClient) {
    try {
      const column = UUID_REGEX.test(identifier) ? "id" : "slug";
      const { data, error } = await supabaseClient
        .from("consumer_products")
        .select("*")
        .eq("status", "published")
        .eq(column, identifier)
        .maybeSingle();

      if (!error) {
        return data && isProductAvailable(data) ? data : null;
      }
    } catch {
      // Fall through only if local dev sample fallback is permitted
    }
  }

  if (allowSampleCatalogFallback(env)) {
    return (
      DEV_SAMPLE_PRODUCTS.find(
        (p) =>
          (p.id === identifier || p.slug === identifier) &&
          p.status === "published" &&
          isProductAvailable(p)
      ) || null
    );
  }

  return null;
}

/**
 * Server-only lookup across any product status (draft/unpublished/archived)
 * for fulfilling already-paid entitlements without deleting customer access.
 */
export async function getProductByIdOrSlugInternal(
  identifier,
  { productsOverride, supabaseClient = supabaseAdmin, env = process.env } = {}
) {
  if (!identifier || typeof identifier !== "string") return null;

  if (Array.isArray(productsOverride)) {
    return (
      productsOverride.find((p) => p.id === identifier || p.slug === identifier) ||
      null
    );
  }

  if (supabaseClient) {
    try {
      const column = UUID_REGEX.test(identifier) ? "id" : "slug";
      const { data, error } = await supabaseClient
        .from("consumer_products")
        .select("*")
        .eq(column, identifier)
        .maybeSingle();

      if (!error) {
        return data || null;
      }
    } catch {
      // ignore
    }
  }

  if (allowSampleCatalogFallback(env)) {
    return (
      DEV_SAMPLE_PRODUCTS.find(
        (p) => p.id === identifier || p.slug === identifier
      ) || null
    );
  }

  return null;
}
