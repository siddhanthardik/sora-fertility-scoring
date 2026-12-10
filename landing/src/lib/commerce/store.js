import crypto from "crypto";
import { supabaseAdmin } from "../../app/lib/supabaseClient.js";

/**
 * In-memory store implementation for deterministic unit/integration testing
 * without requiring live database mutations.
 */
export function createMemoryCommerceStore(initial = {}) {
  const orders = new Map();
  const orderItems = new Map();
  const payments = new Map();
  const entitlements = new Map();
  const accessTokens = new Map();
  const webhookEvents = new Map();

  for (const o of initial.orders || []) orders.set(o.id, { ...o });
  for (const i of initial.orderItems || []) orderItems.set(i.id, { ...i });
  for (const p of initial.payments || []) payments.set(p.id, { ...p });
  for (const e of initial.entitlements || []) entitlements.set(e.id, { ...e });
  for (const t of initial.accessTokens || []) accessTokens.set(t.id, { ...t });
  for (const w of initial.webhookEvents || []) webhookEvents.set(w.provider_event_id, { ...w });

  return {
    async findRecentPendingOrder({ customerEmail, productId, withinMinutes = 10 }) {
      const cutoff = Date.now() - withinMinutes * 60_000;
      const emailLower = customerEmail.toLowerCase();
      for (const order of orders.values()) {
        if (
          order.status === "pending" &&
          order.customer_email.toLowerCase() === emailLower &&
          new Date(order.created_at).getTime() >= cutoff
        ) {
          const item = Array.from(orderItems.values()).find(
            (i) => i.order_id === order.id && i.product_id === productId
          );
          if (item) return { order, item };
        }
      }
      return null;
    },

    async createPendingOrder({ order, item, items }) {
      const now = new Date().toISOString();
      const createdOrder = { id: crypto.randomUUID(), created_at: now, updated_at: now, ...order };
      orders.set(createdOrder.id, createdOrder);
      const itemList = Array.isArray(items) && items.length > 0 ? items : item ? [item] : [];
      const createdItems = itemList.map((entry) => {
        const createdItem = { id: crypto.randomUUID(), order_id: createdOrder.id, created_at: now, ...entry };
        orderItems.set(createdItem.id, createdItem);
        return createdItem;
      });
      return { order: createdOrder, item: createdItems[0] || null, items: createdItems };
    },

    async getOrderByRef(orderRef) {
      for (const o of orders.values()) {
        if (o.order_ref === orderRef) return { ...o };
      }
      return null;
    },

    async getOrderByRazorpayOrderId(razorpayOrderId) {
      for (const o of orders.values()) {
        if (o.razorpay_order_id === razorpayOrderId) return { ...o };
      }
      return null;
    },

    async getOrderItems(orderId) {
      return Array.from(orderItems.values()).filter((i) => i.order_id === orderId);
    },

    async updateOrderStatus(orderId, status) {
      const existing = orders.get(orderId);
      if (!existing) return null;
      const updated = { ...existing, status, updated_at: new Date().toISOString() };
      orders.set(orderId, updated);
      return updated;
    },

    async getPaymentByRazorpayPaymentId(razorpayPaymentId) {
      for (const p of payments.values()) {
        if (p.razorpay_payment_id === razorpayPaymentId) return { ...p };
      }
      return null;
    },

    async recordPayment(payment) {
      const existing = await this.getPaymentByRazorpayPaymentId(payment.razorpay_payment_id);
      if (existing) {
        const updated = { ...existing, ...payment, updated_at: new Date().toISOString() };
        payments.set(existing.id, updated);
        return updated;
      }
      const now = new Date().toISOString();
      const created = { id: crypto.randomUUID(), created_at: now, updated_at: now, ...payment };
      payments.set(created.id, created);
      return created;
    },

    async grantEntitlement({ orderId, productId, customerEmail, userId = null, accessType = "one_time" }) {
      for (const e of entitlements.values()) {
        if (e.order_id === orderId && e.product_id === productId) {
          return { ...e };
        }
      }
      const now = new Date().toISOString();
      const created = {
        id: crypto.randomUUID(),
        user_id: userId || null,
        customer_email: customerEmail,
        order_id: orderId,
        product_id: productId,
        access_type: accessType,
        plan_code: null,
        billing_interval: null,
        status: "active",
        starts_at: now,
        expires_at: null,
        revoked_at: null,
        created_at: now,
        updated_at: now,
      };
      entitlements.set(created.id, created);
      return created;
    },

    async revokeEntitlementsByOrderId(orderId) {
      const now = new Date().toISOString();
      for (const [id, e] of entitlements.entries()) {
        if (e.order_id === orderId && e.status === "active") {
          entitlements.set(id, { ...e, status: "revoked", revoked_at: now, updated_at: now });
        }
      }
    },

    async getEntitlementsByOrderId(orderId) {
      return Array.from(entitlements.values()).filter((e) => e.order_id === orderId);
    },

    async createAccessToken({ orderId, customerEmail, tokenHash, expiresAt }) {
      const now = new Date().toISOString();
      const created = {
        id: crypto.randomUUID(),
        order_id: orderId,
        customer_email: customerEmail,
        token_hash: tokenHash,
        expires_at: expiresAt,
        last_accessed_at: null,
        revoked_at: null,
        created_at: now,
      };
      accessTokens.set(created.id, created);
      return created;
    },

    async findAccessTokenByHash(tokenHash) {
      for (const t of accessTokens.values()) {
        if (t.token_hash === tokenHash) return { ...t };
      }
      return null;
    },

    async touchAccessToken(tokenId) {
      const existing = accessTokens.get(tokenId);
      if (existing) {
        accessTokens.set(tokenId, { ...existing, last_accessed_at: new Date().toISOString() });
      }
    },

    async hasWebhookEvent(providerEventId) {
      return webhookEvents.has(providerEventId);
    },

    async recordWebhookEvent(evt) {
      const created = { processed_at: new Date().toISOString(), ...evt };
      webhookEvents.set(evt.provider_event_id, created);
      return created;
    },
  };
}

/**
 * Supabase-backed production commerce store.
 */
export function createSupabaseCommerceStore() {
  if (!supabaseAdmin) {
    throw new Error("Supabase admin client is not configured.");
  }

  return {
    async findRecentPendingOrder({ customerEmail, productId, withinMinutes = 10 }) {
      const cutoffIso = new Date(Date.now() - withinMinutes * 60_000).toISOString();
      const { data: candidates } = await supabaseAdmin
        .from("consumer_orders")
        .select("*")
        .eq("status", "pending")
        .ilike("customer_email", customerEmail)
        .gte("created_at", cutoffIso)
        .order("created_at", { ascending: false })
        .limit(5);

      if (!candidates || candidates.length === 0) return null;
      for (const order of candidates) {
        const { data: item } = await supabaseAdmin
          .from("consumer_order_items")
          .select("*")
          .eq("order_id", order.id)
          .eq("product_id", productId)
          .maybeSingle();
        if (item) return { order, item };
      }
      return null;
    },

    async createPendingOrder({ order, item, items }) {
      const { data: createdOrder, error: orderErr } = await supabaseAdmin
        .from("consumer_orders")
        .insert([order])
        .select()
        .single();
      if (orderErr) throw new Error(orderErr.message);

      const itemList = Array.isArray(items) && items.length > 0 ? items : item ? [item] : [];
      const payload = itemList.map((entry) => ({ ...entry, order_id: createdOrder.id }));
      const { data: createdItems, error: itemErr } = await supabaseAdmin
        .from("consumer_order_items")
        .insert(payload)
        .select();
      if (itemErr) throw new Error(itemErr.message);

      return {
        order: createdOrder,
        item: createdItems?.[0] || null,
        items: createdItems || [],
      };
    },

    async getOrderByRef(orderRef) {
      const { data } = await supabaseAdmin
        .from("consumer_orders")
        .select("*")
        .eq("order_ref", orderRef)
        .maybeSingle();
      return data || null;
    },

    async getOrderByRazorpayOrderId(razorpayOrderId) {
      const { data } = await supabaseAdmin
        .from("consumer_orders")
        .select("*")
        .eq("razorpay_order_id", razorpayOrderId)
        .maybeSingle();
      return data || null;
    },

    async getOrderItems(orderId) {
      const { data } = await supabaseAdmin
        .from("consumer_order_items")
        .select("*")
        .eq("order_id", orderId);
      return data || [];
    },

    async updateOrderStatus(orderId, status) {
      const { data } = await supabaseAdmin
        .from("consumer_orders")
        .update({ status, updated_at: new Date().toISOString() })
        .eq("id", orderId)
        .select()
        .single();
      return data || null;
    },

    async getPaymentByRazorpayPaymentId(razorpayPaymentId) {
      const { data } = await supabaseAdmin
        .from("consumer_payments")
        .select("*")
        .eq("razorpay_payment_id", razorpayPaymentId)
        .maybeSingle();
      return data || null;
    },

    async recordPayment(payment) {
      const { data } = await supabaseAdmin
        .from("consumer_payments")
        .upsert([payment], { onConflict: "razorpay_payment_id" })
        .select()
        .single();
      return data;
    },

    async grantEntitlement({ orderId, productId, customerEmail, userId = null, accessType = "one_time" }) {
      const { data: existing } = await supabaseAdmin
        .from("consumer_entitlements")
        .select("*")
        .eq("order_id", orderId)
        .eq("product_id", productId)
        .maybeSingle();
      if (existing) return existing;

      const { data } = await supabaseAdmin
        .from("consumer_entitlements")
        .insert([
          {
            user_id: userId || null,
            order_id: orderId,
            product_id: productId,
            customer_email: customerEmail,
            access_type: accessType,
            status: "active",
          },
        ])
        .select()
        .single();
      return data;
    },

    async revokeEntitlementsByOrderId(orderId) {
      const now = new Date().toISOString();
      await supabaseAdmin
        .from("consumer_entitlements")
        .update({ status: "revoked", revoked_at: now, updated_at: now })
        .eq("order_id", orderId)
        .eq("status", "active");
    },

    async getEntitlementsByOrderId(orderId) {
      const { data } = await supabaseAdmin
        .from("consumer_entitlements")
        .select("*")
        .eq("order_id", orderId);
      return data || [];
    },

    async createAccessToken({ orderId, customerEmail, tokenHash, expiresAt }) {
      const { data } = await supabaseAdmin
        .from("consumer_access_tokens")
        .insert([
          {
            order_id: orderId,
            customer_email: customerEmail,
            token_hash: tokenHash,
            expires_at: expiresAt,
          },
        ])
        .select()
        .single();
      return data;
    },

    async findAccessTokenByHash(tokenHash) {
      const { data } = await supabaseAdmin
        .from("consumer_access_tokens")
        .select("*")
        .eq("token_hash", tokenHash)
        .maybeSingle();
      return data || null;
    },

    async touchAccessToken(tokenId) {
      await supabaseAdmin
        .from("consumer_access_tokens")
        .update({ last_accessed_at: new Date().toISOString() })
        .eq("id", tokenId);
    },

    async hasWebhookEvent(providerEventId) {
      const { data } = await supabaseAdmin
        .from("consumer_webhook_events")
        .select("id")
        .eq("provider_event_id", providerEventId)
        .maybeSingle();
      return Boolean(data);
    },

    async recordWebhookEvent(evt) {
      const { data } = await supabaseAdmin
        .from("consumer_webhook_events")
        .insert([evt])
        .select()
        .single();
      return data;
    },

    async hasConsumerAccountForEmail(customerEmail) {
      const normalized = String(customerEmail || "").trim().toLowerCase();
      if (!normalized) return false;
      const [{ data: profile }, { data: linkedOrder }] = await Promise.all([
        supabaseAdmin
          .from("consumer_profiles")
          .select("user_id")
          .ilike("email", normalized)
          .limit(1)
          .maybeSingle(),
        supabaseAdmin
          .from("consumer_orders")
          .select("id")
          .ilike("customer_email", normalized)
          .not("user_id", "is", null)
          .limit(1)
          .maybeSingle(),
      ]);
      return Boolean(profile?.user_id || linkedOrder?.id);
    },

    async claimPaidOrdersAndEntitlements({ userId, customerEmail, orderRef = null }) {
      const normalized = String(customerEmail || "").trim().toLowerCase();
      if (!userId || !normalized) {
        return { claimedOrdersCount: 0, claimedEntitlementsCount: 0 };
      }
      const now = new Date().toISOString();

      let orderQuery = supabaseAdmin
        .from("consumer_orders")
        .select("id, order_ref, status, user_id")
        .eq("status", "paid")
        .ilike("customer_email", normalized);

      if (orderRef) {
        orderQuery = orderQuery.eq("order_ref", orderRef);
      }

      const { data: eligibleOrders } = await orderQuery;
      const claimableOrders = (eligibleOrders || []).filter(
        (o) => !o.user_id || o.user_id === userId
      );
      if (claimableOrders.length === 0) {
        return { claimedOrdersCount: 0, claimedEntitlementsCount: 0 };
      }

      const unclaimedOrderIds = claimableOrders
        .filter((o) => !o.user_id)
        .map((o) => o.id);
      const allPaidOrderIds = claimableOrders.map((o) => o.id);

      let claimedOrdersCount = 0;
      if (unclaimedOrderIds.length > 0) {
        const { data: updatedOrders } = await supabaseAdmin
          .from("consumer_orders")
          .update({ user_id: userId, updated_at: now })
          .in("id", unclaimedOrderIds)
          .is("user_id", null)
          .eq("status", "paid")
          .select("id");
        claimedOrdersCount = Array.isArray(updatedOrders) ? updatedOrders.length : 0;
      }

      let claimedEntitlementsCount = 0;
      if (allPaidOrderIds.length > 0) {
        const { data: updatedEntitlements } = await supabaseAdmin
          .from("consumer_entitlements")
          .update({ user_id: userId, updated_at: now })
          .in("order_id", allPaidOrderIds)
          .ilike("customer_email", normalized)
          .is("user_id", null)
          .select("id");
        claimedEntitlementsCount = Array.isArray(updatedEntitlements)
          ? updatedEntitlements.length
          : 0;
      }

      return { claimedOrdersCount, claimedEntitlementsCount };
    },
  };
}
