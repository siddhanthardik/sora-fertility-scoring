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
  const recoveries = new Map();
  const checkoutEvents = [];
  const checkoutDedupeKeys = new Set();

  for (const o of initial.orders || []) orders.set(o.id, { ...o });
  for (const i of initial.orderItems || []) orderItems.set(i.id, { ...i });
  for (const p of initial.payments || []) payments.set(p.id, { ...p });
  for (const e of initial.entitlements || []) entitlements.set(e.id, { ...e });
  for (const t of initial.accessTokens || []) accessTokens.set(t.id, { ...t });
  for (const w of initial.webhookEvents || []) webhookEvents.set(w.provider_event_id, { ...w });
  for (const r of initial.recoveries || []) recoveries.set(r.order_id, { ...r });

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

    async updateOrderLastReconciledAt(orderId, timestamp = new Date().toISOString()) {
      const existing = orders.get(orderId);
      if (!existing) return null;
      const updated = { ...existing, last_reconciled_at: timestamp, updated_at: timestamp };
      orders.set(orderId, updated);
      return updated;
    },

    async updateOrderCustomerPhone(orderId, { customer_phone, customer_phone_country_code, phone_consent_at }) {
      const existing = orders.get(orderId);
      if (!existing) return null;
      const updated = {
        ...existing,
        customer_phone: customer_phone ?? existing.customer_phone ?? null,
        customer_phone_country_code: customer_phone_country_code ?? existing.customer_phone_country_code ?? null,
        phone_consent_at: phone_consent_at ?? existing.phone_consent_at ?? null,
        updated_at: new Date().toISOString(),
      };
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
        if (
          (existing.status === "captured" || existing.status === "refunded") &&
          payment.status !== "captured" &&
          payment.status !== "refunded"
        ) {
          return existing;
        }
        const updated = {
          ...existing,
          ...payment,
          payment_method: payment.payment_method ?? existing.payment_method ?? null,
          error_code: payment.error_code ?? existing.error_code ?? null,
          error_description: payment.error_description ?? existing.error_description ?? null,
          error_source: payment.error_source ?? existing.error_source ?? null,
          error_step: payment.error_step ?? existing.error_step ?? null,
          error_reason: payment.error_reason ?? existing.error_reason ?? null,
          bank_reference_id: payment.bank_reference_id ?? existing.bank_reference_id ?? null,
          event_source: existing.event_source || payment.event_source || null,
          attempt_timestamp: existing.attempt_timestamp || payment.attempt_timestamp || existing.created_at,
          failed_at: payment.failed_at ?? existing.failed_at ?? null,
          attempt_number: existing.attempt_number || payment.attempt_number || 1,
          raw_summary: { ...(existing.raw_summary || {}), ...(payment.raw_summary || {}) },
          updated_at: new Date().toISOString(),
        };
        payments.set(existing.id, updated);
        return updated;
      }
      const now = new Date().toISOString();
      const existingOrderPayments = await this.getPaymentsByOrderId(payment.order_id);
      const created = {
        id: crypto.randomUUID(),
        created_at: now,
        updated_at: now,
        attempt_number: payment.attempt_number || existingOrderPayments.length + 1,
        ...payment,
      };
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

    async getOrderById(orderId) {
      const o = orders.get(orderId);
      return o ? { ...o } : null;
    },

    async getPaymentsByOrderId(orderId) {
      return Array.from(payments.values())
        .filter((p) => p.order_id === orderId)
        .sort((a, b) => {
          const diff = (a.attempt_number || 1) - (b.attempt_number || 1);
          if (diff !== 0) return diff;
          return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        });
    },

    async getRecoveryByOrderId(orderId) {
      const r = recoveries.get(orderId);
      return r ? { ...r } : null;
    },

    async findRecoveryByTokenHash(tokenHash) {
      for (const r of recoveries.values()) {
        if (r.recovery_token_hash === tokenHash) return { ...r };
      }
      return null;
    },

    async upsertRecoveryRecord(record) {
      const now = new Date().toISOString();
      const existing = recoveries.get(record.order_id);
      if (existing) {
        const updated = { ...existing, ...record, updated_at: now };
        recoveries.set(record.order_id, updated);
        return { ...updated };
      }
      const created = {
        id: crypto.randomUUID(),
        failed_payment_ids: [],
        retry_count: 0,
        created_at: now,
        updated_at: now,
        ...record,
      };
      recoveries.set(record.order_id, created);
      return { ...created };
    },

    async claimRecoveryForSending(orderId, { customerEmail, triggerType, tokenHash, tokenExpiresAt }) {
      const existing = recoveries.get(orderId);
      if (existing && (existing.email_sent_at || existing.recovery_status === "sending" || existing.recovery_status === "recovered" || existing.recovery_status === "cancelled")) {
        return { claimed: false, recovery: { ...existing } };
      }
      const now = new Date().toISOString();
      const claimed = await this.upsertRecoveryRecord({
        order_id: orderId,
        customer_email: existing?.customer_email || customerEmail,
        trigger_type: existing?.trigger_type || triggerType,
        recovery_status: "sending",
        eligible_after: existing?.eligible_after || now,
        recovery_token_hash: tokenHash,
        token_expires_at: tokenExpiresAt,
      });
      return { claimed: true, recovery: claimed };
    },

    async listDueRecoveries({ nowIso = new Date().toISOString() } = {}) {
      const nowMs = new Date(nowIso).getTime();
      return Array.from(recoveries.values())
        .filter(
          (r) =>
            !r.email_sent_at &&
            (r.recovery_status === "pending_delay" || r.recovery_status === "eligible") &&
            new Date(r.eligible_after).getTime() <= nowMs
        )
        .map((r) => ({ ...r }));
    },

    async listAbandonedPendingOrders({ cutoffIso } = {}) {
      const cutoffMs = new Date(cutoffIso).getTime();
      return Array.from(orders.values())
        .filter((o) => {
          if (o.status !== "pending" && o.status !== "failed") return false;
          if (new Date(o.created_at).getTime() > cutoffMs) return false;
          const rec = recoveries.get(o.id);
          if (rec && (rec.email_sent_at || ["sending", "sent", "delivered", "recovered", "cancelled"].includes(rec.recovery_status))) {
            return false;
          }
          return true;
        })
        .map((o) => ({ ...o }));
    },

    async recordCheckoutFunnelEvent(evt) {
      if (evt?.dedupe_key) {
        if (checkoutDedupeKeys.has(evt.dedupe_key)) {
          return { duplicate: true };
        }
        checkoutDedupeKeys.add(evt.dedupe_key);
      }
      const created = {
        id: crypto.randomUUID(),
        event_timestamp: evt.event_timestamp || new Date().toISOString(),
        created_at: new Date().toISOString(),
        ...evt,
      };
      checkoutEvents.push(created);
      return created;
    },

    async listCheckoutFunnelEvents() {
      return [...checkoutEvents];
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

    async updateOrderLastReconciledAt(orderId, timestamp = new Date().toISOString()) {
      const { data } = await supabaseAdmin
        .from("consumer_orders")
        .update({ last_reconciled_at: timestamp, updated_at: timestamp })
        .eq("id", orderId)
        .select()
        .single();
      return data || null;
    },

    async updateOrderCustomerPhone(orderId, { customer_phone, customer_phone_country_code, phone_consent_at }) {
      const { data } = await supabaseAdmin
        .from("consumer_orders")
        .update({
          customer_phone: customer_phone ?? null,
          customer_phone_country_code: customer_phone_country_code ?? null,
          phone_consent_at: phone_consent_at ?? null,
          updated_at: new Date().toISOString(),
        })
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
      const existing = await this.getPaymentByRazorpayPaymentId(payment.razorpay_payment_id);
      if (existing) {
        if (
          (existing.status === "captured" || existing.status === "refunded") &&
          payment.status !== "captured" &&
          payment.status !== "refunded"
        ) {
          return existing;
        }
        const merged = {
          ...payment,
          payment_method: payment.payment_method ?? existing.payment_method ?? null,
          error_code: payment.error_code ?? existing.error_code ?? null,
          error_description: payment.error_description ?? existing.error_description ?? null,
          error_source: payment.error_source ?? existing.error_source ?? null,
          error_step: payment.error_step ?? existing.error_step ?? null,
          error_reason: payment.error_reason ?? existing.error_reason ?? null,
          bank_reference_id: payment.bank_reference_id ?? existing.bank_reference_id ?? null,
          event_source: existing.event_source || payment.event_source || null,
          attempt_timestamp: existing.attempt_timestamp || payment.attempt_timestamp || existing.created_at,
          failed_at: payment.failed_at ?? existing.failed_at ?? null,
          attempt_number: existing.attempt_number || payment.attempt_number || 1,
          raw_summary: { ...(existing.raw_summary || {}), ...(payment.raw_summary || {}) },
          updated_at: new Date().toISOString(),
        };
        const { data } = await supabaseAdmin
          .from("consumer_payments")
          .update(merged)
          .eq("id", existing.id)
          .select()
          .single();
        return data || existing;
      }

      const existingOrderPayments = await this.getPaymentsByOrderId(payment.order_id);
      const { data } = await supabaseAdmin
        .from("consumer_payments")
        .upsert(
          [
            {
              ...payment,
              attempt_number: payment.attempt_number || existingOrderPayments.length + 1,
            },
          ],
          { onConflict: "razorpay_payment_id" }
        )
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

    async getOrderById(orderId) {
      const { data } = await supabaseAdmin
        .from("consumer_orders")
        .select("*")
        .eq("id", orderId)
        .maybeSingle();
      return data || null;
    },

    async getPaymentsByOrderId(orderId) {
      const { data } = await supabaseAdmin
        .from("consumer_payments")
        .select("*")
        .eq("order_id", orderId)
        .order("attempt_number", { ascending: true })
        .order("created_at", { ascending: true });
      return data || [];
    },

    async getRecoveryByOrderId(orderId) {
      const { data } = await supabaseAdmin
        .from("consumer_payment_recoveries")
        .select("*")
        .eq("order_id", orderId)
        .maybeSingle();
      return data || null;
    },

    async findRecoveryByTokenHash(tokenHash) {
      const { data } = await supabaseAdmin
        .from("consumer_payment_recoveries")
        .select("*")
        .eq("recovery_token_hash", tokenHash)
        .maybeSingle();
      return data || null;
    },

    async upsertRecoveryRecord(record) {
      const now = new Date().toISOString();
      const { data, error } = await supabaseAdmin
        .from("consumer_payment_recoveries")
        .upsert(
          [{ ...record, updated_at: now }],
          { onConflict: "order_id" }
        )
        .select()
        .single();
      if (error) throw new Error(error.message);
      return data;
    },

    async claimRecoveryForSending(orderId, { customerEmail, triggerType, tokenHash, tokenExpiresAt }) {
      const now = new Date().toISOString();
      const existing = await this.getRecoveryByOrderId(orderId);
      if (
        existing &&
        (existing.email_sent_at ||
          ["sending", "sent", "delivered", "recovered", "cancelled"].includes(existing.recovery_status))
      ) {
        return { claimed: false, recovery: existing };
      }

      if (!existing) {
        const { data, error } = await supabaseAdmin
          .from("consumer_payment_recoveries")
          .insert([
            {
              order_id: orderId,
              customer_email: customerEmail,
              trigger_type: triggerType,
              recovery_status: "sending",
              eligible_after: now,
              recovery_token_hash: tokenHash,
              token_expires_at: tokenExpiresAt,
              updated_at: now,
            },
          ])
          .select()
          .maybeSingle();

        if (!error && data) {
          return { claimed: true, recovery: data };
        }
        // If concurrent insert won, re-fetch and fall through to atomic conditional update
      }

      const { data: updated, error: updErr } = await supabaseAdmin
        .from("consumer_payment_recoveries")
        .update({
          recovery_status: "sending",
          recovery_token_hash: tokenHash,
          token_expires_at: tokenExpiresAt,
          updated_at: now,
        })
        .eq("order_id", orderId)
        .is("email_sent_at", null)
        .in("recovery_status", ["pending_delay", "eligible", "failed"])
        .select()
        .maybeSingle();

      if (updErr || !updated) {
        const latest = await this.getRecoveryByOrderId(orderId);
        return { claimed: false, recovery: latest };
      }
      return { claimed: true, recovery: updated };
    },

    async listDueRecoveries({ nowIso = new Date().toISOString() } = {}) {
      const { data } = await supabaseAdmin
        .from("consumer_payment_recoveries")
        .select("*")
        .is("email_sent_at", null)
        .in("recovery_status", ["pending_delay", "eligible"])
        .lte("eligible_after", nowIso)
        .order("eligible_after", { ascending: true })
        .limit(50);
      return data || [];
    },

    async listAbandonedPendingOrders({ cutoffIso } = {}) {
      const { data: ordersList } = await supabaseAdmin
        .from("consumer_orders")
        .select("*")
        .in("status", ["pending", "failed"])
        .lte("created_at", cutoffIso)
        .order("created_at", { ascending: true })
        .limit(100);

      if (!ordersList || ordersList.length === 0) return [];
      const orderIds = ordersList.map((o) => o.id);
      const { data: existingRecoveries } = await supabaseAdmin
        .from("consumer_payment_recoveries")
        .select("order_id, email_sent_at, recovery_status")
        .in("order_id", orderIds);

      const recMap = new Map((existingRecoveries || []).map((r) => [r.order_id, r]));
      return ordersList.filter((o) => {
        const rec = recMap.get(o.id);
        if (!rec) return true;
        if (rec.email_sent_at) return false;
        return !["sending", "sent", "delivered", "recovered", "cancelled"].includes(rec.recovery_status);
      });
    },

    async recordCheckoutFunnelEvent(evt) {
      if (!supabaseAdmin) return null;
      const row = {
        event_timestamp: evt.event_timestamp || new Date().toISOString(),
        ...evt,
      };
      if (row.dedupe_key) {
        const { data } = await supabaseAdmin
          .from("consumer_checkout_events")
          .upsert([row], { onConflict: "dedupe_key", ignoreDuplicates: true })
          .select()
          .maybeSingle();
        return data || { duplicate: true };
      }
      const { data } = await supabaseAdmin
        .from("consumer_checkout_events")
        .insert([row])
        .select()
        .maybeSingle();
      return data || null;
    },

    async listCheckoutFunnelEvents() {
      if (!supabaseAdmin) return [];
      const { data } = await supabaseAdmin
        .from("consumer_checkout_events")
        .select("*")
        .order("event_timestamp", { ascending: false })
        .limit(5000);
      return data || [];
    },
  };
}
