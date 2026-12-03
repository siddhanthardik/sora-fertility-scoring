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

export async function getConsumerSession({
  cookieStoreOverride,
  supabaseAnonOverride,
} = {}) {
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
      return { user: data.user, accessToken, refreshedSession: null };
    }
  }

  if (refreshToken) {
    const { data, error } = await anonClient.auth.refreshSession({
      refresh_token: refreshToken,
    });
    if (!error && data?.user && data?.session?.access_token) {
      return {
        user: data.user,
        accessToken: data.session.access_token,
        refreshedSession: data.session,
      };
    }
  }

  return { user: null, accessToken: null, refreshedSession: null };
}
