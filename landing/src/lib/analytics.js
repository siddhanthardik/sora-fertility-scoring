import { bridgeToMetaPixel } from "./meta-pixel.js";
import { isPrivateRoute, sanitizePublicUrl } from "./tracking-routes.js";

const SAFE_CLIENT_METADATA_KEYS = new Set([
  "method",
  "report_type",
  "revenue",
  "currency",
  "category",
  "source",
  "step",
  "step_id",
]);

function sanitizeClientMetadata(metadata) {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return {};
  }
  const clean = {};
  for (const [key, value] of Object.entries(metadata)) {
    if (!SAFE_CLIENT_METADATA_KEYS.has(key)) continue;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      clean[key] = typeof value === "string" ? value.slice(0, 64) : value;
    }
  }
  return clean;
}

export function getSoraSessionId() {
  if (typeof window === "undefined") return "server-side";

  let sid = localStorage.getItem("sora_sid");
  if (!sid) {
    sid = "SRA_" + Math.random().toString(36).substring(2, 10).toUpperCase();
    localStorage.setItem("sora_sid", sid);
  }
  return sid;
}

export async function trackEvent({ event, tool, metadata = {} }) {
  if (typeof window === "undefined") return;

  // Never track events or send URLs from private consumer, checkout, clinic, or admin routes
  if (isPrivateRoute(window.location.pathname)) {
    return;
  }

  const sanitizedUrl = sanitizePublicUrl(window.location.href);
  if (!sanitizedUrl) return;

  const sessionId = getSoraSessionId();
  const safeMetadata = sanitizeClientMetadata(metadata);

  const payload = {
    session_id: sessionId,
    event_name: event,
    tool_name: tool,
    url: sanitizedUrl,
    metadata: safeMetadata,
  };

  // 1. Push to Google Tag Manager DataLayer on public routes only
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({
    event,
    tool,
    sora_sid: sessionId,
    ...safeMetadata,
  });

  // 2. Push to internal SORA API for Growth Intelligence Dashboard
  try {
    if (navigator.sendBeacon) {
      const blob = new Blob([JSON.stringify(payload)], {
        type: "application/json",
      });
      navigator.sendBeacon("/api/analytics/track", blob);
    } else {
      fetch("/api/analytics/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        keepalive: true,
      });
    }
  } catch (error) {
    console.error("Failed to track event:", error);
  }

  // 3. Bridge to Meta Pixel (never forwards health metadata)
  bridgeToMetaPixel(event, tool, safeMetadata);
}
