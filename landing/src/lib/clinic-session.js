export const CLINIC_SESSION_COOKIE = "sora_clinic_session";
export const CLINIC_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

const TOKEN_VERSION = "v1";
const encoder = new TextEncoder();

function getClinicSessionSecret() {
  const base = (
    process.env.SORA_CLINIC_SESSION_SECRET ||
    process.env.SORA_SUPERADMIN_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ""
  ).trim();
  if (!base) return "";
  // Domain-separate clinic session signing from Superadmin session signing
  return `sora-clinic-session-v1:${base}`;
}

function toBase64Url(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str) {
  if (typeof str !== "string" || !/^[A-Za-z0-9_-]+$/.test(str)) {
    return null;
  }
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function importHmacKey(secret) {
  return globalThis.crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

function timingSafeEqualBytes(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export async function createClinicSessionToken(clinicId, options = {}) {
  const cleanId = String(clinicId || "").trim();
  if (!cleanId) {
    throw new Error("Clinic ID is required to create session.");
  }

  const secret = getClinicSessionSecret();
  if (!secret) {
    throw new Error("Clinic session secret is not configured.");
  }

  const nowSec = Number.isFinite(options.nowSec)
    ? Math.floor(options.nowSec)
    : Math.floor(Date.now() / 1000);
  const ttlSec = Number.isFinite(options.maxAgeSeconds)
    ? Math.floor(options.maxAgeSeconds)
    : CLINIC_SESSION_MAX_AGE_SECONDS;

  const payloadObj = {
    cid: cleanId,
    iat: nowSec,
    exp: nowSec + ttlSec,
  };
  const payloadB64 = toBase64Url(encoder.encode(JSON.stringify(payloadObj)));
  const key = await importHmacKey(secret);
  const sigBuffer = await globalThis.crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(`${TOKEN_VERSION}.${payloadB64}`)
  );
  const sigB64 = toBase64Url(new Uint8Array(sigBuffer));
  return `${TOKEN_VERSION}.${payloadB64}.${sigB64}`;
}

export async function verifyClinicSessionToken(token, options = {}) {
  if (typeof token !== "string" || !token) return null;

  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const [version, payloadB64, sigB64] = parts;
  if (version !== TOKEN_VERSION || !payloadB64 || !sigB64) return null;

  const secret = getClinicSessionSecret();
  if (!secret) return null;

  const sigBytes = fromBase64Url(sigB64);
  if (!sigBytes) return null;

  const key = await importHmacKey(secret);
  const expectedBuf = await globalThis.crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(`${TOKEN_VERSION}.${payloadB64}`)
  );
  if (!timingSafeEqualBytes(sigBytes, new Uint8Array(expectedBuf))) {
    return null;
  }

  const payloadBytes = fromBase64Url(payloadB64);
  if (!payloadBytes) return null;

  try {
    const payload = JSON.parse(new TextDecoder().decode(payloadBytes));
    const cid = typeof payload?.cid === "string" ? payload.cid.trim() : "";
    const exp = Number(payload?.exp);
    const nowSec = Number.isFinite(options.nowSec)
      ? Math.floor(options.nowSec)
      : Math.floor(Date.now() / 1000);

    if (!cid || !Number.isFinite(exp) || exp <= nowSec) {
      return null;
    }

    return { clinicId: cid, exp, iat: Number(payload?.iat) || null };
  } catch {
    return null;
  }
}

export async function getVerifiedClinicId(cookieStore) {
  const token = cookieStore.get(CLINIC_SESSION_COOKIE)?.value;
  const session = await verifyClinicSessionToken(token);
  return session?.clinicId || null;
}

export function getClinicSessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: CLINIC_SESSION_MAX_AGE_SECONDS,
    path: "/",
  };
}
