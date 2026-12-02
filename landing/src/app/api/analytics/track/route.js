import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { isPrivateRoute, sanitizePublicUrl } from "../../../../lib/tracking-routes";

const MAX_PAYLOAD_BYTES = 4096;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 60;

// In-memory sliding-window rate limiter per IP (no schema changes required)
const ipRequestLog = new Map();

function checkRateLimit(ip) {
  const now = Date.now();
  const timestamps = (ipRequestLog.get(ip) || []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  );
  if (timestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    ipRequestLog.set(ip, timestamps);
    return false;
  }
  timestamps.push(now);
  ipRequestLog.set(ip, timestamps);

  // Prevent unbounded map growth
  if (ipRequestLog.size > 5000) {
    for (const [key, list] of ipRequestLog.entries()) {
      if (list.length === 0 || now - list[list.length - 1] >= RATE_LIMIT_WINDOW_MS) {
        ipRequestLog.delete(key);
      }
    }
  }
  return true;
}

const ALLOWED_TOOLS = new Set([
  "fertility_assessment",
  "pcos_assessment",
  "due_date_calculator",
  "egg_freezing_planner",
  "period_calculator",
  "ovulation_calculator",
  "bmi_calculator",
  "amh_interpreter",
  "website",
]);

const EVENT_METADATA_SCHEMAS = {
  tool_viewed: {},
  tool_started: {},
  report_downloaded: {},
  tool_completed: {
    method: (v) => typeof v === "string" && v.length > 0 && v.length <= 40,
    report_type: (v) => v === "basic" || v === "premium",
  },
  revenue_generated: {
    revenue: (v) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1_000_000,
    currency: (v) => typeof v === "string" && /^[A-Z]{3}$/.test(v),
  },
  page_view: {
    category: (v) => typeof v === "string" && v.length > 0 && v.length <= 40,
    source: (v) => typeof v === "string" && v.length > 0 && v.length <= 40,
  },
};

const SENSITIVE_KEY_PATTERN =
  /^(age|bmi|amh|fsh|afc|symptom|symptoms|cycle|period|medication|meds|note|notes|email|phone|name|patient|answer|answers|payload|diagnosis|document|report|health|journal|appointment|password|token)/i;

function validateMetadata(eventName, metadata) {
  if (metadata === undefined || metadata === null) {
    return { ok: true, value: {} };
  }
  if (typeof metadata !== "object" || Array.isArray(metadata)) {
    return { ok: false, message: "Metadata must be a plain object." };
  }

  const schema = EVENT_METADATA_SCHEMAS[eventName];
  const keys = Object.keys(metadata);
  if (keys.length > 5) {
    return { ok: false, message: "Too many metadata fields." };
  }

  const sanitized = {};
  for (const key of keys) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      return { ok: false, message: `Sensitive field '${key}' is not permitted in analytics.` };
    }
    const validator = schema[key];
    if (!validator) {
      return { ok: false, message: `Unexpected metadata field '${key}' for event '${eventName}'.` };
    }
    const val = metadata[key];
    if (!validator(val)) {
      return { ok: false, message: `Invalid value for metadata field '${key}'.` };
    }
    sanitized[key] = val;
  }

  return { ok: true, value: sanitized };
}

export async function POST(req) {
  try {
    const forwardedFor = req.headers.get("x-forwarded-for") || "";
    const clientIp = forwardedFor.split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";

    if (!checkRateLimit(clientIp)) {
      return NextResponse.json(
        { error: "Rate limit exceeded. Please try again later." },
        { status: 429 }
      );
    }

    const contentLength = Number(req.headers.get("content-length") || 0);
    if (contentLength > MAX_PAYLOAD_BYTES) {
      return NextResponse.json({ error: "Payload too large" }, { status: 413 });
    }

    const rawBody = await req.text();
    if (rawBody.length > MAX_PAYLOAD_BYTES) {
      return NextResponse.json({ error: "Payload too large" }, { status: 413 });
    }

    let payload;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }

    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return NextResponse.json({ error: "Invalid payload structure" }, { status: 400 });
    }

    const { session_id, event_name, tool_name, metadata, url } = payload;

    if (
      typeof session_id !== "string" ||
      !/^[A-Za-z0-9_-]{4,64}$/.test(session_id)
    ) {
      return NextResponse.json({ error: "Invalid session_id" }, { status: 400 });
    }

    if (
      typeof event_name !== "string" ||
      !Object.prototype.hasOwnProperty.call(EVENT_METADATA_SCHEMAS, event_name)
    ) {
      return NextResponse.json({ error: "Event name is not allowlisted" }, { status: 400 });
    }

    if (tool_name !== undefined && (typeof tool_name !== "string" || !ALLOWED_TOOLS.has(tool_name))) {
      return NextResponse.json({ error: "Tool name is not allowlisted" }, { status: 400 });
    }

    const metaValidation = validateMetadata(event_name, metadata);
    if (!metaValidation.ok) {
      return NextResponse.json({ error: metaValidation.message }, { status: 400 });
    }

    let cleanUrl = null;
    if (url !== undefined && url !== null && url !== "") {
      if (typeof url !== "string" || url.length > 512) {
        return NextResponse.json({ error: "Invalid url" }, { status: 400 });
      }
      try {
        const parsed = new URL(url, "https://sorafertility.com");
        if (isPrivateRoute(parsed.pathname)) {
          return NextResponse.json(
            { error: "Tracking from private routes is not permitted" },
            { status: 403 }
          );
        }
      } catch {
        return NextResponse.json({ error: "Malformed url" }, { status: 400 });
      }
      cleanUrl = sanitizePublicUrl(url);
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json({ error: "Analytics service unavailable" }, { status: 503 });
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    const { error } = await supabase.from("sora_events").insert({
      session_id,
      event_name,
      tool_name: tool_name || null,
      metadata: metaValidation.value,
      url: cleanUrl,
    });

    if (error) {
      console.error("Failed to insert event into Supabase:", error);
      return NextResponse.json({ error: "Database error" }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Analytics track route error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
