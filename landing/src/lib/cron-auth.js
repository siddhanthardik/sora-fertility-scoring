import crypto from "crypto";

export function verifyCronAuthorization(authHeader, configuredSecret) {
  const secret = String(configuredSecret || "").trim();
  if (!secret) {
    return { ok: false, status: 503, message: "Cron secret is not configured." };
  }

  if (typeof authHeader !== "string" || !authHeader.startsWith("Bearer ")) {
    return { ok: false, status: 401, message: "Unauthorized cron request." };
  }

  const provided = authHeader.slice(7).trim();
  if (!provided) {
    return { ok: false, status: 401, message: "Unauthorized cron request." };
  }

  const a = Buffer.from(provided);
  const b = Buffer.from(secret);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, status: 401, message: "Unauthorized cron request." };
  }

  return { ok: true };
}
