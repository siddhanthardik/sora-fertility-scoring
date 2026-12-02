/**
 * Route-aware tracking boundary helpers.
 * Private consumer health routes, checkout, order, clinic, and superadmin routes
 * must never load advertising pixels, GTM, or AdSense scripts.
 */

export const PRIVATE_ROUTE_PREFIXES = [
  "/my-journey",
  "/my-account",
  "/checkout",
  "/order",
  "/clinic",
  "/superadmin",
];

export function isPrivateRoute(pathname) {
  if (!pathname || typeof pathname !== "string") return false;
  const normalized = pathname.split("?")[0].split("#")[0].toLowerCase();
  return PRIVATE_ROUTE_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`)
  );
}

export function sanitizePublicUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return "";
  try {
    const parsed = new URL(rawUrl, "https://sorafertility.com");
    if (isPrivateRoute(parsed.pathname)) {
      return "";
    }
    return `${parsed.origin}${parsed.pathname}`;
  } catch {
    return "";
  }
}
