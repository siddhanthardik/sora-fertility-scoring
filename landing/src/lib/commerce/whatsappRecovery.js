/**
 * WhatsApp Payment Recovery — Future Capability Interface
 *
 * Intentionally unconfigured until an approved WhatsApp Business API provider
 * (e.g., Interakt, AiSensy, or Meta Cloud API) is provisioned and explicitly enabled
 * via environment configuration (`WHATSAPP_RECOVERY_ENABLED=true`).
 */

export function isWhatsAppRecoveryConfigured(env = process.env) {
  return (
    String(env?.WHATSAPP_RECOVERY_ENABLED || "").toLowerCase() === "true" &&
    Boolean(String(env?.WHATSAPP_API_KEY || "").trim()) &&
    Boolean(String(env?.WHATSAPP_SENDER_ID || "").trim())
  );
}

export async function sendWhatsAppRecoveryMessage({
  phoneE164,
  customerName,
  orderRef,
  recoveryUrl,
  env = process.env,
} = {}) {
  if (!isWhatsAppRecoveryConfigured(env)) {
    return {
      ok: false,
      configured: false,
      reason: "whatsapp_not_configured",
      message: "WhatsApp recovery integration is prepared but not configured.",
    };
  }

  return {
    ok: false,
    configured: true,
    reason: "whatsapp_provider_not_bound",
    phoneE164: phoneE164 || null,
    customerName: customerName || null,
    orderRef: orderRef || null,
    recoveryUrl: recoveryUrl || null,
  };
}
