import { cache } from "react";
import { createClient } from "@supabase/supabase-js";

export const CONSUMER_ACCESS_COOKIE = "sora_consumer_at";
export const CONSUMER_REFRESH_COOKIE = "sora_consumer_rt";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(email) {
  return (
    typeof email === "string" &&
    email.trim().length >= 5 &&
    email.trim().length <= 254 &&
    EMAIL_REGEX.test(email.trim())
  );
}

export function validatePasswordStrength(password) {
  if (typeof password !== "string" || password.length < 8 || password.length > 128) {
    return { ok: false, message: "Password must be between 8 and 128 characters." };
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return {
      ok: false,
      message: "Password must include at least one letter and one number.",
    };
  }
  return { ok: true };
}

/**
 * Safe diagnostic timing logger. Never logs passwords, tokens, or sensitive PII.
 */
export function logAuthTiming(stage, startMs, meta = {}) {
  const durationMs = Math.max(0, Date.now() - startMs);
  const safeMeta = {};
  for (const [k, v] of Object.entries(meta || {})) {
    if (/password|token|secret|email|cookie|authorization/i.test(k)) continue;
    safeMeta[k] = v;
  }
  console.info(
    `[SORA Auth] stage=${stage} durationMs=${durationMs}`,
    Object.keys(safeMeta).length > 0 ? JSON.stringify(safeMeta) : ""
  );
  return durationMs;
}

export function getSupabaseAnonClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;

  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export function createConsumerAuthedClient(accessToken) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey || !accessToken) return null;

  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}

export function cookieOptions(maxAgeSeconds) {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

export function setConsumerSessionCookies(response, session) {
  if (!session?.access_token) return;
  response.cookies.set(
    CONSUMER_ACCESS_COOKIE,
    session.access_token,
    cookieOptions(session.expires_in || 3600)
  );
  if (session.refresh_token) {
    response.cookies.set(
      CONSUMER_REFRESH_COOKIE,
      session.refresh_token,
      cookieOptions(60 * 60 * 24 * 30)
    );
  }
}

export function clearConsumerSessionCookies(response) {
  response.cookies.set(CONSUMER_ACCESS_COOKIE, "", cookieOptions(0));
  response.cookies.set(CONSUMER_REFRESH_COOKIE, "", cookieOptions(0));
}

export function getConfiguredSiteUrl({ env = process.env } = {}) {
  const configured = (env.NEXT_PUBLIC_SITE_URL || env.SITE_URL || "").trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      const isLocal = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
      if (parsed.protocol === "https:" || (parsed.protocol === "http:" && isLocal)) {
        return parsed.origin;
      }
    } catch {
      // Ignore malformed env value and fall back safely below
    }
  }

  const supaUrl = env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL || "";
  if (env.NODE_ENV !== "production" || supaUrl.includes("ivkxtuoaxbcerrckbwwt")) {
    return "http://localhost:3000";
  }
  return "https://sorafertility.com";
}

export function sanitizeConsumerRedirectPath(rawPath, fallback = "/my-journey") {
  if (typeof rawPath !== "string") return fallback;
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return fallback;
  }
  if (trimmed === "/my-journey" || trimmed.startsWith("/my-journey/")) {
    return trimmed;
  }
  return fallback;
}

/**
 * Safely synchronises consumer_profiles from authoritative auth user data.
 * Falls back cleanly if the `email` column has not yet been migrated.
 */
export async function syncConsumerProfileSafe(
  authedClient,
  user,
  { includeConsent = false, ignoreDuplicates = false } = {}
) {
  if (!authedClient || !user?.id) {
    return { ok: false, skipped: true };
  }
  const t0 = Date.now();
  const baseRow = {
    user_id: user.id,
    display_name: user.user_metadata?.display_name || null,
  };
  if (includeConsent) {
    baseRow.consent_accepted_at = new Date().toISOString();
  }

  const upsertOptions = ignoreDuplicates
    ? { onConflict: "user_id", ignoreDuplicates: true }
    : { onConflict: "user_id" };

  try {
    const rowWithEmail = user.email ? { ...baseRow, email: user.email } : baseRow;
    const { error } = await authedClient
      .from("consumer_profiles")
      .upsert([rowWithEmail], upsertOptions);

    if (error && /email/i.test(String(error.message || ""))) {
      // Graceful fallback if additive `email` column is not yet applied
      const fallbackRes = await authedClient
        .from("consumer_profiles")
        .upsert([baseRow], upsertOptions);
      logAuthTiming("profile_sync", t0, { ok: !fallbackRes.error, fallback: true });
      return { ok: !fallbackRes.error, fallback: true };
    }

    logAuthTiming("profile_sync", t0, { ok: !error });
    return { ok: !error };
  } catch {
    logAuthTiming("profile_sync", t0, { ok: false });
    return { ok: false };
  }
}

export async function confirmConsumerAuth(
  payload,
  { anonClient, createAuthedClient = createConsumerAuthedClient } = {}
) {
  const tStart = Date.now();
  if (!anonClient) {
    return { ok: false, status: 503, message: "Authentication service is not configured." };
  }
  if (!payload || typeof payload !== "object") {
    return { ok: false, status: 400, message: "Invalid confirmation payload." };
  }

  const code = typeof payload.code === "string" ? payload.code.trim() : "";
  const tokenHash = typeof payload.tokenHash === "string" ? payload.tokenHash.trim() : "";
  const otpTypeRaw = typeof payload.type === "string" ? payload.type.trim() : "signup";
  const otpType = ["signup", "email", "magiclink"].includes(otpTypeRaw) ? otpTypeRaw : "signup";
  const accessToken = typeof payload.accessToken === "string" ? payload.accessToken.trim() : "";
  const refreshToken = typeof payload.refreshToken === "string" ? payload.refreshToken.trim() : "";
  const expiresInNum = Number(payload.expiresIn);
  const redirectTo = sanitizeConsumerRedirectPath(payload.next, "/my-journey");

  let user = null;
  let session = null;

  if (code) {
    const { data, error } = await anonClient.auth.exchangeCodeForSession(code);
    if (error || !data?.session?.access_token || !data?.user?.id) {
      logAuthTiming("confirm_callback", tStart, { ok: false, method: "code" });
      return { ok: false, status: 401, message: "Confirmation link is invalid or has expired." };
    }
    user = data.user;
    session = data.session;
  } else if (tokenHash) {
    const { data, error } = await anonClient.auth.verifyOtp({
      token_hash: tokenHash,
      type: otpType,
    });
    if (error || !data?.session?.access_token || !data?.user?.id) {
      logAuthTiming("confirm_callback", tStart, { ok: false, method: "token_hash" });
      return { ok: false, status: 401, message: "Confirmation link is invalid or has expired." };
    }
    user = data.user;
    session = data.session;
  } else if (accessToken) {
    const { data, error } = await anonClient.auth.getUser(accessToken);
    if (error || !data?.user?.id) {
      logAuthTiming("confirm_callback", tStart, { ok: false, method: "access_token" });
      return { ok: false, status: 401, message: "Confirmation link is invalid or has expired." };
    }
    user = data.user;
    session = {
      access_token: accessToken,
      refresh_token: refreshToken || undefined,
      expires_in: Number.isFinite(expiresInNum) && expiresInNum > 0 ? expiresInNum : 3600,
    };
  } else {
    return { ok: false, status: 400, message: "Missing confirmation code or token." };
  }

  const authed = createAuthedClient(session.access_token);
  const syncRes = await syncConsumerProfileSafe(authed, user, {
    includeConsent: true,
    ignoreDuplicates: false,
  });

  if (user?.id && user?.email && (user.email_confirmed_at || user.confirmed_at)) {
    try {
      const { claimEligiblePurchasesForUser } = await import("./commerce/claiming.js");
      await claimEligiblePurchasesForUser({
        userId: user.id,
        email: user.email,
        emailVerified: true,
      });
    } catch {
      // Non-fatal during email confirmation; library also syncs on load
    }
  }

  logAuthTiming("confirm_callback", tStart, { ok: true, profileSynced: syncRes.ok });

  return {
    ok: true,
    status: 200,
    user: { id: user.id, email: user.email },
    session,
    redirectTo,
  };
}

async function resolveConsumerSession({
  cookieStoreOverride,
  supabaseAnonOverride,
} = {}) {
  const t0 = Date.now();
  const anonClient = supabaseAnonOverride ?? getSupabaseAnonClient();
  if (!anonClient) {
    return { user: null, accessToken: null, refreshedSession: null };
  }

  let store = cookieStoreOverride;
  if (!store) {
    const { cookies } = await import("next/headers.js");
    store = await cookies();
  }
  const accessToken = store.get(CONSUMER_ACCESS_COOKIE)?.value || "";
  const refreshToken = store.get(CONSUMER_REFRESH_COOKIE)?.value || "";

  if (accessToken) {
    const { data, error } = await anonClient.auth.getUser(accessToken);
    if (!error && data?.user) {
      logAuthTiming("session_establish", t0, { ok: true, usedRefresh: false });
      return { user: data.user, accessToken, refreshedSession: null };
    }
  }

  if (refreshToken) {
    const { data, error } = await anonClient.auth.refreshSession({
      refresh_token: refreshToken,
    });
    if (!error && data?.user && data?.session?.access_token) {
      logAuthTiming("session_establish", t0, { ok: true, usedRefresh: true });
      return {
        user: data.user,
        accessToken: data.session.access_token,
        refreshedSession: data.session,
      };
    }
  }

  logAuthTiming("session_establish", t0, { ok: false });
  return { user: null, accessToken: null, refreshedSession: null };
}

const getCachedDefaultConsumerSession = cache(async () => resolveConsumerSession());

export async function getConsumerSession(options = {}) {
  if (options?.cookieStoreOverride || options?.supabaseAnonOverride) {
    return resolveConsumerSession(options);
  }
  return getCachedDefaultConsumerSession();
}
