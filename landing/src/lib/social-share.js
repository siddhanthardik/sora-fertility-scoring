export const CANONICAL_ORIGIN = "https://www.sorafertility.com";

/**
 * Normalizes a page URL for social sharing:
 * - Prefers an explicit canonicalUrl when provided.
 * - Normalizes apex host `sorafertility.com` -> `www.sorafertility.com` over HTTPS.
 * - Strips tracking/fragment noise (e.g., fbclid, utm_*, hash) so crawlers hit one canonical cache key.
 */
export function resolveCanonicalShareUrl(rawUrl, canonicalUrl = "") {
  const candidate = (canonicalUrl || rawUrl || "").trim();
  if (!candidate) return "";

  try {
    const parsed = new URL(candidate, CANONICAL_ORIGIN);
    const hostname = parsed.hostname.toLowerCase();
    if (hostname === "sorafertility.com" || hostname === "www.sorafertility.com") {
      return `${CANONICAL_ORIGIN}${parsed.pathname}`.replace(/\/+$/, "") || CANONICAL_ORIGIN;
    }
    return `${parsed.origin}${parsed.pathname}`;
  } catch {
    return candidate;
  }
}

export function buildSocialShareLinks({ url, canonicalUrl = "", title = "" } = {}) {
  const shareUrl = resolveCanonicalShareUrl(url, canonicalUrl);
  const encodedUrl = encodeURIComponent(shareUrl);
  const cleanTitle = String(title || "").trim();
  const encodedTitle = encodeURIComponent(cleanTitle);
  const whatsappText = encodeURIComponent(cleanTitle ? `${cleanTitle} ${shareUrl}` : shareUrl);

  return {
    shareUrl,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
    twitter: `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedTitle}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
    whatsapp: `https://wa.me/?text=${whatsappText}`,
  };
}
