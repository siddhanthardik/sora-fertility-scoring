import { formatPriceMinorUnits } from "./format.js";
import { sendTransactionalEmail } from "../email/resend.js";

export async function sendOrderConfirmationEmail({
  toEmail,
  customerName,
  orderRef,
  productTitle,
  amountPaise,
  currency,
  accessUrl,
}) {
  const formattedTotal = formatPriceMinorUnits(amountPaise, currency);

  return sendTransactionalEmail({
    to: toEmail,
    subject: `Your SORA Order Confirmation (${orderRef})`,
    idempotencyKey: orderRef ? `commerce-order-${orderRef}` : undefined,
    context: "commerce_order",
    html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background: #faf7f2; color: #242124;">
          <h2 style="margin-top: 0;">Thank you for your purchase${customerName ? `, ${customerName}` : ""}</h2>
          <p>Your payment has been verified and your digital product is ready.</p>
          <div style="background: #ffffff; border: 1px solid #e9e2d9; border-radius: 12px; padding: 16px; margin: 20px 0;">
            <p style="margin: 0 0 8px 0;"><strong>Order Reference:</strong> ${orderRef}</p>
            <p style="margin: 0 0 8px 0;"><strong>Product:</strong> ${productTitle}</p>
            <p style="margin: 0;"><strong>Amount Paid:</strong> ${formattedTotal}</p>
          </div>
          <p>
            <a href="${accessUrl}" style="display: inline-block; background: #b85d6f; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: 600;">
              Access Your Digital Product
            </a>
          </p>
          <p style="font-size: 12px; color: #5c5658; margin-top: 24px;">
            This private access link is tied to your order and expires in 30 days. SORA's educational guides do not constitute medical advice.
          </p>
        </div>
      `,
  });
}
