import { Resend } from "resend";

export const DEFAULT_RESEND_FROM = "SORA Fertility <hello@sorafertility.com>";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DISPLAY_EMAIL_RE = /^[^<>]+<([^\s@<>]+@[^\s@<>]+\.[^\s@<>]+)>$/;
const PLACEHOLDER_RE = /^(re_)?(xxx+|placeholder|test_key|your_|changeme|dummy)/i;

export function extractEmailAddress(value) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  const displayMatch = DISPLAY_EMAIL_RE.exec(trimmed);
  if (displayMatch) return displayMatch[1].trim();
  return trimmed;
}

export function isValidEmailAddress(value) {
  const addr = extractEmailAddress(value);
  return Boolean(addr && EMAIL_RE.test(addr));
}

export function validateResendConfig(env = process.env) {
  const apiKey = typeof env.RESEND_API_KEY === "string" ? env.RESEND_API_KEY.trim() : "";
  const fromEmail =
    typeof env.RESEND_FROM_EMAIL === "string" && env.RESEND_FROM_EMAIL.trim()
      ? env.RESEND_FROM_EMAIL.trim()
      : DEFAULT_RESEND_FROM;

  if (!apiKey || PLACEHOLDER_RE.test(apiKey)) {
    return {
      configured: false,
      reason: "resend_not_configured",
      fromEmail,
    };
  }

  if (!isValidEmailAddress(fromEmail)) {
    return {
      configured: false,
      reason: "invalid_from_email",
      fromEmail,
    };
  }

  return {
    configured: true,
    apiKey,
    fromEmail,
  };
}

/**
 * Sends a transactional email via Resend's official Node.js SDK.
 * Never logs API keys, message bodies, or sensitive health data.
 */
export async function sendTransactionalEmail({
  to,
  from,
  replyTo,
  subject,
  html,
  text,
  attachments,
  idempotencyKey,
  context = "transactional",
  env = process.env,
  resendClient = null,
} = {}) {
  const config = validateResendConfig(env);
  if (!config.configured && !resendClient) {
    console.warn(`[email:${context}] Resend not configured (${config.reason}); skipping send.`);
    return { sent: false, reason: config.reason };
  }

  const recipients = Array.isArray(to) ? to : [to];
  const validRecipients = recipients
    .map((r) => (typeof r === "string" ? r.trim() : ""))
    .filter((r) => isValidEmailAddress(r));

  if (validRecipients.length === 0 || validRecipients.length !== recipients.length) {
    return { sent: false, reason: "invalid_recipient" };
  }

  const sender = from && isValidEmailAddress(from) ? from.trim() : config.fromEmail;
  if (!sender || !isValidEmailAddress(sender)) {
    return { sent: false, reason: "invalid_from_email" };
  }

  if (!subject || (!html && !text)) {
    return { sent: false, reason: "invalid_payload" };
  }

  const payload = {
    from: sender,
    to: validRecipients.length === 1 ? validRecipients[0] : validRecipients,
    subject: String(subject).replace(/[\r\n]+/g, " ").trim(),
    ...(html ? { html } : {}),
    ...(text ? { text } : {}),
    ...(replyTo && isValidEmailAddress(replyTo) ? { replyTo: replyTo.trim() } : {}),
    ...(Array.isArray(attachments) && attachments.length > 0 ? { attachments } : {}),
  };

  const requestOptions = idempotencyKey
    ? { idempotencyKey: String(idempotencyKey).slice(0, 256) }
    : undefined;

  try {
    const client = resendClient || new Resend(config.apiKey);
    const response = await client.emails.send(payload, requestOptions);
    const data = response?.data;
    const error = response?.error;

    if (error || !data?.id) {
      console.error(`[email:${context}] Resend API error:`, error?.name || error?.message || "missing_message_id");
      return {
        sent: false,
        reason: "resend_api_error",
        error: error?.message || "Resend did not return a message ID.",
      };
    }

    console.info(`[email:${context}] Delivered via Resend`, { messageId: data.id });
    return { sent: true, messageId: data.id };
  } catch (err) {
    console.error(`[email:${context}] Resend exception:`, err?.message || "unknown_error");
    return {
      sent: false,
      reason: "resend_exception",
      error: err?.message || "Unexpected Resend error.",
    };
  }
}
