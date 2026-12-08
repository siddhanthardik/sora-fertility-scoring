import crypto from "node:crypto";
import { supabaseAdmin } from "../../app/lib/supabaseClient.js";

const DEFAULT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const DEFAULT_MAX_REQUESTS = 20;

const memoryBuckets = new Map();

export function hashClientIp(ip) {
  if (!ip) return null;
  return crypto
    .createHash("sha256")
    .update(`sora-dl:${String(ip).trim()}`)
    .digest("hex")
    .slice(0, 32);
}

export function extractRequestMeta(request) {
  if (!request?.headers) {
    return { ipHash: null, userAgent: null };
  }
  const forwarded = request.headers.get("x-forwarded-for") || "";
  const realIp = request.headers.get("x-real-ip") || "";
  const rawIp = forwarded.split(",")[0]?.trim() || realIp.trim() || "";
  const ua = request.headers.get("user-agent") || "";
  return {
    ipHash: rawIp ? hashClientIp(rawIp) : null,
    userAgent: ua ? ua.slice(0, 240) : null,
  };
}

/**
 * In-process sliding-window rate limiter for signed download URL issuance.
 * Prevents runaway abuse on signed-URL endpoints without breaking normal retries.
 */
export function checkDownloadRateLimit(
  key,
  { windowMs = DEFAULT_WINDOW_MS, maxRequests = DEFAULT_MAX_REQUESTS, now = Date.now(), buckets = memoryBuckets } = {}
) {
  const safeKey = String(key || "anonymous").slice(0, 160);
  const cutoff = now - windowMs;
  const existing = (buckets.get(safeKey) || []).filter((ts) => ts > cutoff);

  if (existing.length >= maxRequests) {
    buckets.set(safeKey, existing);
    const oldest = existing[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  existing.push(now);
  buckets.set(safeKey, existing);

  // Opportunistic cleanup so memory does not grow unbounded
  if (buckets.size > 2000) {
    for (const [k, list] of buckets.entries()) {
      const fresh = list.filter((ts) => ts > cutoff);
      if (fresh.length === 0) buckets.delete(k);
      else buckets.set(k, fresh);
    }
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - existing.length),
    retryAfterSeconds: 0,
  };
}

/**
 * Records a download access audit row when consumer_download_logs exists.
 * Never throws so a pending SQL migration cannot block legitimate customers.
 */
export async function recordDownloadLog({
  entitlementId = null,
  orderId = null,
  productId = null,
  userId = null,
  customerEmail = "",
  accessChannel = "library",
  request = null,
}) {
  if (!supabaseAdmin || !customerEmail) {
    return { recorded: false, skipped: true };
  }

  try {
    const { ipHash, userAgent } = extractRequestMeta(request);
    const { error } = await supabaseAdmin.from("consumer_download_logs").insert([
      {
        entitlement_id: entitlementId || null,
        order_id: orderId || null,
        product_id: productId || null,
        user_id: userId || null,
        customer_email: String(customerEmail).trim().toLowerCase(),
        access_channel: accessChannel === "guest_token" ? "guest_token" : "library",
        ip_hash: ipHash,
        user_agent: userAgent,
      },
    ]);

    if (error) {
      return { recorded: false, error: error.message };
    }
    return { recorded: true };
  } catch (err) {
    return { recorded: false, error: err?.message || "Failed to log download" };
  }
}
