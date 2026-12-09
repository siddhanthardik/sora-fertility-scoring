import { verifyRazorpaySubscriptionSignature } from "../commerce/security.js";
import { getRazorpayServerClient } from "../commerce/service.js";

export async function createMembershipSubscription({
  plan,
  interval = "monthly",
  user,
  razorpayClient: rzpArg,
  supabaseAdmin,
}) {
  if (!plan || !user?.id) {
    return { ok: false, status: 400, message: "Valid plan and authenticated user are required." };
  }
  if (!["monthly", "quarterly"].includes(interval)) {
    return { ok: false, status: 400, message: "Billing interval must be monthly or quarterly." };
  }

  const rzpPlanId =
    interval === "quarterly"
      ? plan.access_rules?.razorpay_plan_id_quarterly
      : plan.access_rules?.razorpay_plan_id_monthly;

  if (!rzpPlanId || typeof rzpPlanId !== "string") {
    return {
      ok: false,
      status: 503,
      message: `Razorpay ${interval} subscription plan ID is not configured for ${plan.name}.`,
    };
  }

  // Prevent duplicate active paid membership on the same plan
  if (supabaseAdmin) {
    const { data: existingActive } = await supabaseAdmin
      .from("user_memberships")
      .select("id, plan_id, status, expires_at")
      .eq("user_id", user.id)
      .eq("status", "active")
      .maybeSingle();

    if (
      existingActive &&
      existingActive.plan_id === plan.id &&
      (!existingActive.expires_at || Date.parse(existingActive.expires_at) > Date.now())
    ) {
      return {
        ok: false,
        status: 409,
        message: "You already have an active membership on this plan.",
      };
    }
  }

  const razorpayClient = rzpArg ?? getRazorpayServerClient();
  if (!razorpayClient?.subscriptions?.create) {
    return { ok: false, status: 503, message: "Payment gateway is not configured." };
  }

  let rzpSub;
  try {
    rzpSub = await razorpayClient.subscriptions.create({
      plan_id: rzpPlanId,
      customer_notify: 1,
      total_count: interval === "quarterly" ? 40 : 120,
      notes: {
        type: "consumer_membership",
        user_id: user.id,
        plan_slug: plan.slug,
        billing_interval: interval,
      },
    });
  } catch (err) {
    const code = err?.statusCode || err?.error?.statusCode;
    if (code === 401 || code === 403) {
      return {
        ok: false,
        status: 503,
        message: "Payment gateway credentials are not valid for Test Mode.",
      };
    }
    throw err;
  }

  return {
    ok: true,
    status: 200,
    subscription: {
      razorpaySubscriptionId: rzpSub.id,
      planSlug: plan.slug,
      planName: plan.name,
      interval,
      publicKeyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID || "",
    },
  };
}

export async function activateMembershipFromGateway({
  supabaseAdmin,
  userId,
  userEmail = "",
  plan,
  interval = "monthly",
  razorpaySubscriptionId,
  razorpayPaymentId = null,
  currentEndUnix = null,
  eventType = "activated",
}) {
  const nowIso = new Date().toISOString();
  const defaultExpiryDays =
    interval === "quarterly" ? 90 : interval === "annual" ? 365 : 30;
  const defaultExpiryMs = Date.now() + defaultExpiryDays * 24 * 60 * 60 * 1000;
  const expiresAtIso = currentEndUnix
    ? new Date(Number(currentEndUnix) * 1000).toISOString()
    : new Date(defaultExpiryMs).toISOString();

  // Supersede any existing active membership so unique partial index holds
  await supabaseAdmin
    .from("user_memberships")
    .update({
      status: "revoked",
      revoked_at: nowIso,
      updated_at: nowIso,
      notes: "Superseded by verified subscription activation",
    })
    .eq("user_id", userId)
    .eq("status", "active");

  await supabaseAdmin
    .from("consumer_entitlements")
    .update({ status: "revoked", revoked_at: nowIso, updated_at: nowIso })
    .eq("user_id", userId)
    .eq("access_type", "membership")
    .eq("status", "active");

  const { data: membership, error: insErr } = await supabaseAdmin
    .from("user_memberships")
    .insert([
      {
        user_id: userId,
        plan_id: plan.id,
        status: "active",
        source: "future_webhook",
        starts_at: nowIso,
        expires_at: expiresAtIso,
        notes: `Razorpay subscription: ${razorpaySubscriptionId}`,
        granted_by: "razorpay",
      },
    ])
    .select("*, membership_plans(id, slug, name, tier_code)")
    .single();

  if (insErr) {
    return { ok: false, status: 400, message: insErr.message };
  }

  const features = Array.isArray(plan.access_rules?.features)
    ? plan.access_rules.features
    : [];
  if (features.length > 0) {
    await supabaseAdmin.from("consumer_entitlements").insert(
      features.map((featureKey) => ({
        user_id: userId,
        customer_email: userEmail,
        membership_id: membership.id,
        plan_id: plan.id,
        access_type: "membership",
        plan_code: plan.slug,
        billing_interval:
          interval === "quarterly"
            ? "quarterly"
            : interval === "annual"
            ? "yearly"
            : "monthly",
        feature_key: featureKey,
        status: "active",
        starts_at: nowIso,
        expires_at: expiresAtIso,
      }))
    );
  }

  await supabaseAdmin.from("membership_events").insert([
    {
      user_id: userId,
      membership_id: membership.id,
      plan_id: plan.id,
      event_type: eventType,
      actor_type: "webhook",
      actor_id: "razorpay",
      details: {
        plan_slug: plan.slug,
        interval,
        razorpay_subscription_id: razorpaySubscriptionId,
        razorpay_payment_id: razorpayPaymentId,
        expires_at: expiresAtIso,
      },
    },
  ]);

  return { ok: true, status: 200, membership };
}

export async function verifyMembershipSubscriptionPayment({
  userId,
  userEmail = "",
  planSlug,
  interval = "monthly",
  razorpayPaymentId,
  razorpaySubscriptionId,
  razorpaySignature,
  keySecret: secretArg,
  razorpayClient: rzpArg,
  supabaseAdmin,
}) {
  if (!razorpayPaymentId || !razorpaySubscriptionId || !razorpaySignature || !planSlug) {
    return { ok: false, status: 400, message: "Missing subscription verification fields." };
  }

  const keySecret = secretArg ?? process.env.RAZORPAY_KEY_SECRET;
  const sigOk = verifyRazorpaySubscriptionSignature({
    razorpayPaymentId,
    razorpaySubscriptionId,
    razorpaySignature,
    keySecret,
  });

  if (!sigOk) {
    return { ok: false, status: 400, message: "Invalid subscription payment signature." };
  }

  const razorpayClient = rzpArg ?? getRazorpayServerClient();
  let currentEndUnix = null;
  if (razorpayClient?.payments?.fetch) {
    const rzpPayment = await razorpayClient.payments.fetch(razorpayPaymentId);
    if (!rzpPayment || rzpPayment.status !== "captured") {
      return {
        ok: false,
        status: 402,
        message: "Subscription payment has not been captured.",
      };
    }
  }
  if (razorpayClient?.subscriptions?.fetch) {
    const rzpSub = await razorpayClient.subscriptions.fetch(razorpaySubscriptionId);
    currentEndUnix = rzpSub?.current_end || null;
  }

  const { data: plan } = await supabaseAdmin
    .from("membership_plans")
    .select("*")
    .eq("slug", planSlug)
    .maybeSingle();

  if (!plan || !plan.is_active) {
    return { ok: false, status: 404, message: "Membership plan not found or inactive." };
  }

  return activateMembershipFromGateway({
    supabaseAdmin,
    userId,
    userEmail,
    plan,
    interval,
    razorpaySubscriptionId,
    razorpayPaymentId,
    currentEndUnix,
    eventType: "activated",
  });
}

export async function processMembershipWebhookEvent({
  eventId,
  eventType,
  subscriptionEntity,
  paymentEntity,
  supabaseAdmin,
}) {
  if (!eventId || !supabaseAdmin) {
    return { ok: false, status: 400, message: "Missing event ID or database client." };
  }

  const { data: existingEvt } = await supabaseAdmin
    .from("consumer_webhook_events")
    .select("id")
    .eq("provider_event_id", eventId)
    .maybeSingle();

  if (existingEvt) {
    return { ok: true, duplicate: true, status: 200 };
  }

  const notes = subscriptionEntity?.notes || paymentEntity?.notes || {};
  const userId = notes.user_id || null;
  const planSlug = notes.plan_slug || null;
  const interval = notes.billing_interval || "monthly";
  const rzpSubId = subscriptionEntity?.id || null;

  if (!userId || !rzpSubId) {
    await supabaseAdmin.from("consumer_webhook_events").insert([
      {
        provider: "razorpay",
        provider_event_id: eventId,
        event_type: eventType,
        razorpay_order_id: rzpSubId,
        razorpay_payment_id: paymentEntity?.id || null,
        processing_status: "ignored",
      },
    ]);
    return { ok: true, ignored: true, status: 200 };
  }

  if (eventType === "subscription.activated" || eventType === "subscription.charged") {
    const { data: plan } = planSlug
      ? await supabaseAdmin.from("membership_plans").select("*").eq("slug", planSlug).maybeSingle()
      : { data: null };

    if (plan) {
      await activateMembershipFromGateway({
        supabaseAdmin,
        userId,
        plan,
        interval,
        razorpaySubscriptionId: rzpSubId,
        razorpayPaymentId: paymentEntity?.id || null,
        currentEndUnix: subscriptionEntity?.current_end || null,
        eventType: eventType === "subscription.charged" ? "renewed" : "activated",
      });
    }
  } else if (
    eventType === "subscription.cancelled" ||
    eventType === "subscription.halted" ||
    eventType === "subscription.completed"
  ) {
    const nowIso = new Date().toISOString();
    const targetStatus = eventType === "subscription.completed" ? "expired" : "revoked";
    const { data: activeMem } = await supabaseAdmin
      .from("user_memberships")
      .select("id, plan_id")
      .eq("user_id", userId)
      .eq("status", "active")
      .maybeSingle();

    if (activeMem) {
      await supabaseAdmin
        .from("user_memberships")
        .update({
          status: targetStatus,
          revoked_at: targetStatus === "revoked" ? nowIso : null,
          updated_at: nowIso,
          notes: `Subscription ${eventType} (${rzpSubId})`,
        })
        .eq("id", activeMem.id);

      await supabaseAdmin
        .from("consumer_entitlements")
        .update({
          status: targetStatus,
          revoked_at: targetStatus === "revoked" ? nowIso : null,
          updated_at: nowIso,
        })
        .eq("membership_id", activeMem.id);

      await supabaseAdmin.from("membership_events").insert([
        {
          user_id: userId,
          membership_id: activeMem.id,
          plan_id: activeMem.plan_id,
          event_type: targetStatus === "expired" ? "expired" : "revoked",
          actor_type: "webhook",
          actor_id: "razorpay",
          details: {
            razorpay_subscription_id: rzpSubId,
            cancellation_reason: eventType,
          },
        },
      ]);
    }
  }

  await supabaseAdmin.from("consumer_webhook_events").insert([
    {
      provider: "razorpay",
      provider_event_id: eventId,
      event_type: eventType,
      razorpay_order_id: rzpSubId,
      razorpay_payment_id: paymentEntity?.id || null,
      processing_status: "processed",
    },
  ]);

  return { ok: true, status: 200 };
}
