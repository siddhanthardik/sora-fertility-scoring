import { supabaseAdmin } from "../../app/lib/supabaseClient.js";

/**
 * Clearly labelled development sample records used ONLY when the
 * consumer_products table is unavailable or empty in non-production environments.
 * Never used as live production pricing.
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
      "This is a development sample digital product record demonstrating the IVF Preparation category in local/staging environments.",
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

function allowSampleCatalogFallback() {
  return (
    process.env.NODE_ENV !== "production" ||
    process.env.SORA_ENABLE_DEV_SAMPLE_CATALOG === "true"
  );
}

export async function listPublishedProducts({ category, productsOverride } = {}) {
  if (Array.isArray(productsOverride)) {
    return productsOverride.filter(
      (p) => p.status === "published" && (!category || category === "All" || p.category === category)
    );
  }

  if (supabaseAdmin) {
    try {
      let query = supabaseAdmin
        .from("consumer_products")
        .select("*")
        .eq("status", "published")
        .order("created_at", { ascending: true });

      if (category && category !== "All") {
        query = query.eq("category", category);
      }

      const { data, error } = await query;
      if (!error && Array.isArray(data) && data.length > 0) {
        return data;
      }
    } catch {
      // Fall through to dev sample fallback if table is not yet migrated
    }
  }

  if (allowSampleCatalogFallback()) {
    return DEV_SAMPLE_PRODUCTS.filter(
      (p) => p.status === "published" && (!category || category === "All" || p.category === category)
    );
  }

  return [];
}

export async function getPublishedProductBySlug(slug, { productsOverride } = {}) {
  if (!slug || typeof slug !== "string") return null;

  if (Array.isArray(productsOverride)) {
    return (
      productsOverride.find((p) => p.slug === slug && p.status === "published") ||
      null
    );
  }

  if (supabaseAdmin) {
    try {
      const { data, error } = await supabaseAdmin
        .from("consumer_products")
        .select("*")
        .eq("slug", slug)
        .eq("status", "published")
        .maybeSingle();

      if (!error && data) {
        return data;
      }
    } catch {
      // Fall through to dev sample fallback
    }
  }

  if (allowSampleCatalogFallback()) {
    return (
      DEV_SAMPLE_PRODUCTS.find((p) => p.slug === slug && p.status === "published") ||
      null
    );
  }

  return null;
}

export async function getPublishedProductByIdOrSlug(identifier, { productsOverride } = {}) {
  if (!identifier || typeof identifier !== "string") return null;

  if (Array.isArray(productsOverride)) {
    return (
      productsOverride.find(
        (p) => (p.id === identifier || p.slug === identifier) && p.status === "published"
      ) || null
    );
  }

  if (supabaseAdmin) {
    try {
      const { data, error } = await supabaseAdmin
        .from("consumer_products")
        .select("*")
        .eq("status", "published")
        .or(`id.eq.${identifier},slug.eq.${identifier}`)
        .maybeSingle();

      if (!error && data) {
        return data;
      }
    } catch {
      // Fall through
    }
  }

  if (allowSampleCatalogFallback()) {
    return (
      DEV_SAMPLE_PRODUCTS.find(
        (p) => (p.id === identifier || p.slug === identifier) && p.status === "published"
      ) || null
    );
  }

  return null;
}
