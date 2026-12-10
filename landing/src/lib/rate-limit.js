const rateBuckets = new Map();

export function getClientIp(request) {
  if (!request?.headers) return "unknown";
  const forwarded = request.headers.get("x-forwarded-for") || "";
  if (forwarded) {
    return forwarded.split(",")[0].trim() || "unknown";
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

/**
 * Fixed-window in-memory rate limiter for auth and security endpoints.
 */
export function checkRateLimit(
  key,
  { maxRequests = 10, windowMs = 15 * 60 * 1000, nowMs = Date.now(), store = rateBuckets } = {}
) {
  const safeKey = String(key || "global");
  const entry = store.get(safeKey);

  if (!entry || nowMs >= entry.resetAt) {
    store.set(safeKey, { count: 1, resetAt: nowMs + windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - 1),
      retryAfterSeconds: Math.ceil(windowMs / 1000),
    };
  }

  if (entry.count >= maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - nowMs) / 1000)),
    };
  }

  entry.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - entry.count),
    retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - nowMs) / 1000)),
  };
}
