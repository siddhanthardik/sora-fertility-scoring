export const DEFAULT_PRODUCT_COVER = "/sora-guide-placeholder.svg";

export function isValidProductCoverUrl(value) {
  const raw = String(value || "").trim();
  if (!raw || raw.startsWith("/_next/image")) return false;
  if (raw.startsWith("/")) return true;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:") return true;
    if (
      parsed.protocol === "http:" &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Resolves the canonical cover image URL for a digital product.
 * Accepts either a product/item object ({ coverImageUrl, cover_image_url }) or a raw URL string.
 * Never falls back to unrelated lifestyle/stock photography.
 */
export function resolveProductCover(productOrUrl) {
  const explicit =
    typeof productOrUrl === "string"
      ? productOrUrl.trim()
      : String(productOrUrl?.coverImageUrl || productOrUrl?.cover_image_url || "").trim();

  if (isValidProductCoverUrl(explicit)) {
    return explicit;
  }

  return DEFAULT_PRODUCT_COVER;
}
