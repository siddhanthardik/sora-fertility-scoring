/**
 * Server-side SEO Command Centre Supabase helper & safe action logger.
 * Never logs secrets, tokens, passwords, emails, phones, or health/assessment answers.
 */

import { createClient } from "@supabase/supabase-js";

const FORBIDDEN_LOG_KEYS = new Set([
  "access_token",
  "refresh_token",
  "client_secret",
  "private_key",
  "password",
  "email",
  "phone",
  "assessment_answers",
]);

export function getSeoSupabaseClient() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

export function sanitizeActionDetails(obj) {
  if (!obj || typeof obj !== "object") return {};
  if (Array.isArray(obj)) return obj.slice(0, 20).map(sanitizeActionDetails);
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (FORBIDDEN_LOG_KEYS.has(k.toLowerCase())) continue;
    if (v && typeof v === "object") {
      out[k] = sanitizeActionDetails(v);
    } else if (typeof v === "string") {
      out[k] = v
        .replace(/ya29\.[A-Za-z0-9._-]+/g, "[REDACTED]")
        .replace(/1\/\/[A-Za-z0-9._-]+/g, "[REDACTED]")
        .slice(0, 500);
    } else {
      out[k] = v;
    }
  }
  return out;
}

export async function logSeoAction({
  actionType,
  module,
  status = "success",
  details = {},
  supabase = getSeoSupabaseClient(),
} = {}) {
  if (!supabase) return;
  try {
    await supabase.from("seo_action_log").insert({
      action_type: String(actionType || "unknown"),
      module: String(module || "general"),
      actor: "superadmin",
      actor_verified_by: "superadmin_session",
      status,
      details: sanitizeActionDetails(details),
    });
  } catch (err) {
    console.error("SEO action log insert failed:", err?.message || err);
  }
}
