import fs from "node:fs";
import path from "node:path";
import { sendTransactionalEmail } from "./resend.js";

const DEFAULT_AUTH_FROM = "SORA Fertility <no-reply@auth.sorafertility.com>";
const DEFAULT_SUPPORT_REPLY_TO = "support@sorafertility.com";

function loadAuthTemplate(fileName) {
  try {
    const filePath = path.join(process.cwd(), "emails", "auth", fileName);
    if (fs.existsSync(filePath)) {
      return fs.readFileSync(filePath, "utf8");
    }
  } catch {
    // Fallback to inline safe copy if filesystem read is unavailable
  }
  return "";
}

export async function sendAuthSecurityNotification({
  type, // "password_changed" | "email_changed"
  toEmail,
  env = process.env,
  emailSender = sendTransactionalEmail,
}) {
  if (!toEmail) return { sent: false, reason: "missing_recipient" };

  const from =
    (typeof env.RESEND_AUTH_FROM_EMAIL === "string" && env.RESEND_AUTH_FROM_EMAIL.trim()) ||
    DEFAULT_AUTH_FROM;

  if (type === "password_changed") {
    const html =
      loadAuthTemplate("password-changed.html") ||
      `<p>Your SORA Fertility password was recently changed. If you did not make this change, reset your password immediately at https://www.sorafertility.com/forgot-password and contact support@sorafertility.com.</p>`;
    const text =
      loadAuthTemplate("password-changed.txt") ||
      "Your SORA Fertility password was recently changed. If you did not make this change, reset it at https://www.sorafertility.com/forgot-password.";

    return emailSender({
      to: toEmail,
      from,
      replyTo: DEFAULT_SUPPORT_REPLY_TO,
      subject: "Security Notice: Your SORA Fertility password was changed",
      html,
      text,
      context: "auth_security_password_changed",
      env,
    });
  }

  if (type === "email_changed") {
    const html =
      loadAuthTemplate("email-changed.html") ||
      `<p>An email address change was initiated for your SORA Fertility account. If you did not request this, contact support@sorafertility.com immediately.</p>`;
    const text =
      loadAuthTemplate("email-changed.txt") ||
      "An email address change was initiated for your SORA Fertility account. If you did not request this, contact support@sorafertility.com.";

    return emailSender({
      to: toEmail,
      from,
      replyTo: DEFAULT_SUPPORT_REPLY_TO,
      subject: "Security Notice: SORA Fertility email address change requested",
      html,
      text,
      context: "auth_security_email_changed",
      env,
    });
  }

  return { sent: false, reason: "unsupported_notification_type" };
}
