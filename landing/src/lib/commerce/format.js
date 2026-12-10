export const PRODUCT_CATEGORIES = [
  "Fertility Education",
  "IVF Preparation",
  "PCOS Education",
  "Fertility Planning",
  "Pregnancy Preparation",
];

export const PRODUCT_TYPE_LABELS = {
  digital_guide: "PDF Guide",
  workbook: "Digital Workbook",
  programme: "Educational Programme",
  toolkit: "Planning Toolkit",
  bundle: "Bundled Product",
};

export function formatPriceMinorUnits(amountPaise, currency = "INR") {
  const safeMinor = Number.isFinite(Number(amountPaise)) ? Number(amountPaise) : 0;
  const major = safeMinor / 100;
  const locale = currency === "INR" ? "en-IN" : "en-US";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: major % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(major);
}

export function safeMarkdownUrlTransform(url) {
  const raw = String(url || "").trim();
  if (!raw) return "";
  if (raw.startsWith("/") || raw.startsWith("#")) return raw;
  try {
    const parsed = new URL(raw);
    if (["https:", "http:", "mailto:"].includes(parsed.protocol)) {
      return raw;
    }
  } catch {
    return "";
  }
  return "";
}

/**
 * Dynamically calculates rounded discount percentage when compareAtPrice > sellingPrice.
 * Returns 0 for missing, equal, negative, or invalid prices.
 */
export function calculateDiscountPercent(sellingPrice, compareAtPrice) {
  if (
    sellingPrice === null ||
    sellingPrice === undefined ||
    sellingPrice === "" ||
    compareAtPrice === null ||
    compareAtPrice === undefined ||
    compareAtPrice === ""
  ) {
    return 0;
  }
  const sell = Number(sellingPrice);
  const compare = Number(compareAtPrice);
  if (!Number.isFinite(sell) || !Number.isFinite(compare)) return 0;
  if (sell < 0 || compare <= 0 || compare <= sell) return 0;
  const pct = Math.round(((compare - sell) / compare) * 100);
  if (!Number.isFinite(pct) || pct <= 0) return 0;
  return Math.min(100, pct);
}
