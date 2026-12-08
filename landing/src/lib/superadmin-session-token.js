export const SUPERADMIN_COOKIE_NAME = "sora_superadmin";

const encoder = new TextEncoder();

export function getSuperadminSessionSecret() {
  return (
    process.env.SORA_SUPERADMIN_SESSION_SECRET ||
    process.env.SORA_SUPERADMIN_PASSWORD ||
    ""
  ).trim();
}

function hexToBytes(hex) {
  if (typeof hex !== "string" || hex.length === 0 || hex.length % 2 !== 0) {
    return null;
  }
  if (!/^[0-9a-f]+$/i.test(hex)) return null;
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function timingSafeEqualBytes(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

/**
 * Edge-compatible verifier for the `sora_superadmin` session cookie
 * (`superadmin.<expiresEpochSec>.<hmacSha256Hex>`).
 */
export async function verifySuperadminCookieToken(token, options = {}) {
  if (typeof token !== "string" || !token) return false;
  const secret = (options.secret ?? getSuperadminSessionSecret()).trim();
  if (!secret) return false;

  const parts = token.split(".");
  if (parts.length !== 3) return false;
  if (parts[0] !== "superadmin") return false;

  const expires = Number(parts[1]);
  const nowSec = Number.isFinite(options.nowSec)
    ? Math.floor(options.nowSec)
    : Math.floor(Date.now() / 1000);
  if (!Number.isFinite(expires) || expires < nowSec) return false;

  const providedSig = hexToBytes(parts[2]);
  if (!providedSig) return false;

  const key = await globalThis.crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const payload = `${parts[0]}.${parts[1]}`;
  const expectedBuf = await globalThis.crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(payload)
  );
  return timingSafeEqualBytes(providedSig, new Uint8Array(expectedBuf));
}
