import "server-only";

import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const COOKIE_NAME = "sora_superadmin";
const SESSION_AGE_SECONDS = 60 * 60 * 8;

function extractCookieFromHeader(cookieHeader, name) {
  if (!cookieHeader || typeof cookieHeader !== "string") return "";
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return part.slice(idx + 1).trim();
      }
    }
  }
  return "";
}

export async function requireSuperadmin(request = null) {
  let token = "";
  try {
    const cookieStore = await cookies();
    token = cookieStore.get(COOKIE_NAME)?.value || "";
  } catch {
    token = "";
  }
  if (!token && request) {
    token =
      request.cookies?.get?.(COOKIE_NAME)?.value ||
      extractCookieFromHeader(request.headers?.get?.("cookie"), COOKIE_NAME) ||
      "";
  }
  if (!isValidSessionToken(token)) {
    throw new Error("Unauthorized");
  }
}

export async function authorizeSuperadminRequest(request, { checkOrigin = false } = {}) {
  try {
    await requireSuperadmin(request);
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        {
          success: false,
          code: "UNAUTHORIZED",
          message: "Superadmin session is missing or expired. Please sign in again.",
        },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      ),
    };
  }

  if (checkOrigin) {
    try {
      requireSameOrigin(request);
    } catch {
      return {
        ok: false,
        response: NextResponse.json(
          {
            success: false,
            code: "FORBIDDEN_ORIGIN",
            message: "Invalid request origin.",
          },
          { status: 403, headers: { "Cache-Control": "no-store" } }
        ),
      };
    }
  }

  return { ok: true };
}

export function requireSameOrigin(request) {
  const rawHost = request.headers.get("x-forwarded-host") || request.headers.get("host") || "";
  const host = rawHost.split(",")[0].trim().toLowerCase();
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");

  if (origin) {
    try {
      if (new URL(origin).host.toLowerCase() !== host) throw new Error("Invalid request origin.");
    } catch {
      throw new Error("Invalid request origin.");
    }
    return;
  }

  if (referer) {
    try {
      if (new URL(referer).host.toLowerCase() !== host) throw new Error("Invalid request origin.");
    } catch {
      throw new Error("Invalid request origin.");
    }
    return;
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error("Missing request origin.");
  }
}

export async function setSuperadminSession() {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, createSessionToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_AGE_SECONDS,
    path: "/",
  });
}

export async function clearSuperadminSession() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

export function verifyPassword(password) {
  const configured = (process.env.SORA_SUPERADMIN_PASSWORD || "").trim();
  if (!configured) return false;
  return timingSafeEqual(String(password || "").trim(), configured);
}

export function verifyEmail(email) {
  const configuredEmail = (process.env.SORA_SUPERADMIN_EMAIL || "").trim().toLowerCase();
  if (!configuredEmail) return true;
  const candidate = String(email || "").trim().toLowerCase();
  if (!candidate) return false;
  return timingSafeEqual(candidate, configuredEmail);
}

export function verifyCredentials(email, password) {
  return verifyEmail(email) && verifyPassword(password);
}

function createSessionToken() {
  assertSessionSecret();
  const expires = Math.floor(Date.now() / 1000) + SESSION_AGE_SECONDS;
  const payload = `superadmin.${expires}`;
  return `${payload}.${sign(payload)}`;
}

function isValidSessionToken(token) {
  if (!hasSessionSecret()) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;

  const payload = `${parts[0]}.${parts[1]}`;
  const expires = Number(parts[1]);
  if (parts[0] !== "superadmin" || !Number.isFinite(expires)) return false;
  if (expires < Math.floor(Date.now() / 1000)) return false;

  return timingSafeEqual(parts[2], sign(payload));
}

function sign(value) {
  const secret = getSessionSecret();
  return crypto.createHmac("sha256", secret).update(value).digest("hex");
}

function getSessionSecret() {
  return (process.env.SORA_SUPERADMIN_SESSION_SECRET || process.env.SORA_SUPERADMIN_PASSWORD || "").trim();
}

function hasSessionSecret() {
  return Boolean(getSessionSecret());
}

function assertSessionSecret() {
  if (!hasSessionSecret()) {
    throw new Error("Superadmin session secret is not configured.");
  }
}

function timingSafeEqual(left, right) {
  const a = Buffer.from(String(left));
  const b = Buffer.from(String(right));
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
