import { createSupabaseCommerceStore } from "./store.js";

/**
 * Safely and idempotently links paid guest orders and their entitlements
 * to an authenticated, email-verified consumer account.
 *
 * Security invariants:
 * - Never claims unpaid, failed, pending, cancelled, or refunded orders.
 * - Never claims orders belonging to a different email address.
 * - Never overwrites an existing user_id belonging to a different account.
 * - Requires emailVerified === true (from Supabase Auth user.email_confirmed_at / confirmed_at).
 */
export async function claimEligiblePurchasesForUser({
  userId,
  email,
  emailVerified = false,
  orderRef = null,
  store: storeArg,
}) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  if (!userId || !normalizedEmail) {
    return {
      ok: false,
      status: 401,
      message: "Authenticated user account with an email address is required.",
    };
  }

  if (!emailVerified) {
    return {
      ok: false,
      status: 403,
      message: "Please verify your email address before claiming purchases.",
    };
  }

  const store = storeArg ?? createSupabaseCommerceStore();

  if (orderRef) {
    const order = await store.getOrderByRef(orderRef);
    if (!order) {
      return { ok: false, status: 404, message: "Order not found." };
    }
    if (order.status !== "paid") {
      return {
        ok: false,
        status: 403,
        message: "Only paid orders can be claimed to your library.",
      };
    }
    const orderEmail = String(order.customer_email || "").trim().toLowerCase();
    if (orderEmail !== normalizedEmail) {
      return {
        ok: false,
        status: 403,
        message: "This order was placed with a different email address and cannot be claimed by this account.",
      };
    }
    if (order.user_id && order.user_id !== userId) {
      return {
        ok: false,
        status: 403,
        message: "This order is already linked to another SORA account.",
      };
    }
  }

  const result = await store.claimPaidOrdersAndEntitlements({
    userId,
    customerEmail: normalizedEmail,
    orderRef,
  });

  return {
    ok: true,
    status: 200,
    claimedOrdersCount: result?.claimedOrdersCount || 0,
    claimedEntitlementsCount: result?.claimedEntitlementsCount || 0,
  };
}
