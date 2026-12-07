import crypto from "crypto";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(email) {
  if (typeof email !== "string") return false;
  const trimmed = email.trim();
  return trimmed.length >= 5 && trimmed.length <= 254 && EMAIL_REGEX.test(trimmed);
}

export function generateOrderRef() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const rand = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `SORA-${datePart}-${rand}`;
}

export function generateAccessToken() {
  return crypto.randomBytes(32).toString("hex");
}

export function hashAccessToken(rawToken) {
  if (!rawToken || typeof rawToken !== "string") return "";
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function timingSafeHexEqual(expectedHex, providedHex) {
  if (
    typeof expectedHex !== "string" ||
    typeof providedHex !== "string" ||
    expectedHex.length === 0 ||
    expectedHex.length !== providedHex.length
  ) {
    return false;
  }
  const a = Buffer.from(expectedHex, "utf8");
  const b = Buffer.from(providedHex, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function verifyRazorpayCheckoutSignature({
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
  keySecret,
}) {
  if (
    !keySecret ||
    keySecret === "rzp_secret_placeholder" ||
    !razorpayOrderId ||
    !razorpayPaymentId ||
    !razorpaySignature
  ) {
    return false;
  }

  const expected = crypto
    .createHmac("sha256", keySecret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest("hex");

  return timingSafeHexEqual(expected, razorpaySignature);
}

export function verifyRazorpayWebhookSignature({
  rawBody,
  signature,
  webhookSecret,
}) {
  if (
    !webhookSecret ||
    webhookSecret === "rzp_webhook_placeholder" ||
    typeof rawBody !== "string" ||
    !signature
  ) {
    return false;
  }

  const expected = crypto
    .createHmac("sha256", webhookSecret)
    .update(rawBody)
    .digest("hex");

  return timingSafeHexEqual(expected, signature);
}

export function verifyRazorpaySubscriptionSignature({
  razorpayPaymentId,
  razorpaySubscriptionId,
  razorpaySignature,
  keySecret,
}) {
  if (
    !keySecret ||
    keySecret === "rzp_secret_placeholder" ||
    !razorpayPaymentId ||
    !razorpaySubscriptionId ||
    !razorpaySignature
  ) {
    return false;
  }

  const expected = crypto
    .createHmac("sha256", keySecret)
    .update(`${razorpayPaymentId}|${razorpaySubscriptionId}`)
    .digest("hex");

  return timingSafeHexEqual(expected, razorpaySignature);
}

export function validateRazorpayConfig(env = process.env) {
  const keyId = String(env.RAZORPAY_KEY_ID || "").trim();
  const keySecret = String(env.RAZORPAY_KEY_SECRET || "").trim();
  const publicKeyId = String(env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "").trim();
  const webhookSecret = String(env.RAZORPAY_WEBHOOK_SECRET || "").trim();

  if (
    !keyId ||
    !keySecret ||
    keyId.includes("placeholder") ||
    keySecret.includes("placeholder")
  ) {
    return {
      ok: false,
      mode: "unconfigured",
      message: "Razorpay credentials are not configured.",
    };
  }

  const supaUrl = String(env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL || "").toLowerCase();
  const isStagingDb = supaUrl.includes("ivkxtuoaxbcerrckbwwt");
  const isLiveKey = keyId.startsWith("rzp_live_") || publicKeyId.startsWith("rzp_live_");

  if (isLiveKey && (isStagingDb || env.NODE_ENV !== "production")) {
    return {
      ok: false,
      mode: "live_blocked",
      message: "Live Razorpay keys are blocked in staging/development.",
    };
  }

  return {
    ok: true,
    mode: keyId.startsWith("rzp_test_") ? "test" : "live",
    hasPublicKey: Boolean(publicKeyId && !publicKeyId.includes("placeholder")),
    hasWebhookSecret: Boolean(webhookSecret && !webhookSecret.includes("placeholder")),
  };
}
