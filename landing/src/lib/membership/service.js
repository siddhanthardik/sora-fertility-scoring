import { NextResponse } from "next/server.js";
import { requireConsumerContext } from "../journey/auth-context.js";
import {
  DEFAULT_MEMBERSHIP_PLANS,
  FREE_FEATURES,
  FREE_LEARNING_GUIDES,
  PREMIUM_LEARNING_GUIDES,
  validateMembershipGrantPayload,
  validatePlanPayload,
} from "./validation.js";

const FREE_FEATURE_SET = new Set(FREE_FEATURES);

/**
 * Pure server-side entitlement evaluator.
 * Never trusts client-supplied plan names, prices, or entitlement booleans.
 */
export function evaluateMembershipAccess({
  membership = null,
  entitlements = [],
  requiredFeature = "free_guides",
  now = new Date(),
} = {}) {
  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();

  // Free features are always available to authenticated consumers (unless explicitly blocked)
  const isFreeFeature = FREE_FEATURE_SET.has(requiredFeature);

  // Determine effective membership status
  let effectiveStatus = "free";
  let effectiveTier = "free";
  let denialReason = null;
  let planFeatures = new Set(FREE_FEATURES);

  if (membership) {
    const mStatus = membership.status;
    const isRevoked = mStatus === "revoked" || Boolean(membership.revoked_at);
    const expMs = membership.expires_at ? Date.parse(membership.expires_at) : null;
    const isExpired = mStatus === "expired" || (expMs !== null && !Number.isNaN(expMs) && expMs <= nowMs);

    if (isRevoked) {
      effectiveStatus = "revoked";
      denialReason = "Membership has been revoked.";
    } else if (isExpired) {
      effectiveStatus = "expired";
      denialReason = "Membership has expired.";
    } else if (mStatus === "active") {
      const plan = membership.membership_plans || membership.plan || null;
      const tierCode = plan?.tier_code || plan?.slug || "free";
      const features = Array.isArray(plan?.access_rules?.features)
        ? plan.access_rules.features
        : FREE_FEATURES;
      planFeatures = new Set(features);
      effectiveTier = tierCode;
      effectiveStatus = tierCode === "free" ? "free" : "active";
    }
  }

  // Also check standalone active membership entitlements in consumer_entitlements
  const activeEntitlements = (Array.isArray(entitlements) ? entitlements : []).filter((e) => {
    if (!e || e.status !== "active" || e.revoked_at) return false;
    if (e.expires_at) {
      const exp = Date.parse(e.expires_at);
      if (!Number.isNaN(exp) && exp <= nowMs) return false;
    }
    return true;
  });

  const hasDirectEntitlement = activeEntitlements.some(
    (e) =>
      e.feature_key === requiredFeature ||
      (e.access_type === "membership" && !e.feature_key && planFeatures.has(requiredFeature))
  );

  if (isFreeFeature) {
    return {
      allowed: true,
      effectiveStatus,
      effectiveTier,
      reason: null,
    };
  }

  if (effectiveStatus === "active" && (planFeatures.has(requiredFeature) || hasDirectEntitlement)) {
    return {
      allowed: true,
      effectiveStatus,
      effectiveTier,
      reason: null,
    };
  }

  if (hasDirectEntitlement && effectiveStatus !== "revoked" && effectiveStatus !== "expired") {
    return {
      allowed: true,
      effectiveStatus: "active",
      effectiveTier: "premium",
      reason: null,
    };
  }

  const anyRevokedEnt = (Array.isArray(entitlements) ? entitlements : []).some(
    (e) => e?.status === "revoked" || Boolean(e?.revoked_at)
  );
  const anyExpiredEnt = (Array.isArray(entitlements) ? entitlements : []).some(
    (e) => e?.status === "expired" || (e?.expires_at && Date.parse(e.expires_at) <= nowMs)
  );

  return {
    allowed: false,
    effectiveStatus:
      effectiveStatus !== "free"
        ? effectiveStatus
        : anyRevokedEnt
        ? "revoked"
        : anyExpiredEnt
        ? "expired"
        : "free",
    effectiveTier: "free",
    reason:
      denialReason ||
      (anyRevokedEnt
        ? "Entitlement has been revoked."
        : anyExpiredEnt
        ? "Entitlement has expired."
        : "Active SORA+ membership is required to access this feature."),
  };
}

export async function getActiveMembershipPlans(client) {
  if (!client) return DEFAULT_MEMBERSHIP_PLANS;
  const { data, error } = await client
    .from("membership_plans")
    .select("id, slug, name, tier_code, description, is_active, benefits, access_rules, display_order")
    .eq("is_active", true)
    .order("display_order", { ascending: true });

  if (error || !data || data.length === 0) {
    return DEFAULT_MEMBERSHIP_PLANS;
  }
  return data;
}

export async function getConsumerMembershipState({ client, userId }) {
  const [plans, membershipsRes, entitlementsRes, eventsRes] = await Promise.all([
    getActiveMembershipPlans(client),
    client
      .from("user_memberships")
      .select("*, membership_plans(id, slug, name, tier_code, description, benefits, access_rules)")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(10),
    client
      .from("consumer_entitlements")
      .select("id, access_type, plan_code, feature_key, status, starts_at, expires_at, revoked_at, membership_id, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(20),
    client
      .from("membership_events")
      .select("id, event_type, actor_type, details, created_at, plan_id")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(25),
  ]);

  const memberships = membershipsRes.data || [];
  const entitlements = entitlementsRes.data || [];
  const events = eventsRes.data || [];

  // Prefer active non-revoked membership, else most recent record to surface expired/revoked state
  const currentMembership =
    memberships.find((m) => m.status === "active") || memberships[0] || null;

  const premiumAccess = evaluateMembershipAccess({
    membership: currentMembership,
    entitlements,
    requiredFeature: "advanced_cycle_insights",
  });

  return {
    plans,
    currentMembership,
    memberships,
    entitlements,
    events,
    access: premiumAccess,
  };
}

export async function requireConsumerFeatureAccess(requiredFeature) {
  const ctx = await requireConsumerContext();
  if (!ctx.ok) return ctx;

  const state = await getConsumerMembershipState({
    client: ctx.client,
    userId: ctx.user.id,
  });

  const decision = evaluateMembershipAccess({
    membership: state.currentMembership,
    entitlements: state.entitlements,
    requiredFeature,
  });

  if (!decision.allowed) {
    return {
      ok: false,
      response: ctx.applyCookies(
        NextResponse.json(
          {
            success: false,
            accessDenied: true,
            membershipStatus: decision.effectiveStatus,
            requiredFeature,
            message: decision.reason,
          },
          { status: 403 }
        )
      ),
    };
  }

  return {
    ok: true,
    user: ctx.user,
    client: ctx.client,
    applyCookies: ctx.applyCookies,
    membershipState: state,
    decision,
  };
}

export function buildCycleAndAppointmentInsights({
  cycles = [],
  journal = [],
  medications = [],
  appointments = [],
}) {
  const sortedCycles = [...cycles].sort((a, b) =>
    (a.period_start || "").localeCompare(b.period_start || "")
  );

  const cycleLengths = [];
  for (let i = 1; i < sortedCycles.length; i += 1) {
    const prev = Date.parse(sortedCycles[i - 1].period_start);
    const curr = Date.parse(sortedCycles[i].period_start);
    if (!Number.isNaN(prev) && !Number.isNaN(curr)) {
      const days = Math.round((curr - prev) / (1000 * 60 * 60 * 24));
      if (days > 0 && days <= 120) {
        cycleLengths.push(days);
      }
    }
  }

  const avgCycleLengthDays =
    cycleLengths.length > 0
      ? Math.round(cycleLengths.reduce((sum, d) => sum + d, 0) / cycleLengths.length)
      : null;

  const symptomCounts = {};
  for (const entry of journal) {
    for (const sym of Array.isArray(entry.symptoms) ? entry.symptoms : []) {
      symptomCounts[sym] = (symptomCounts[sym] || 0) + 1;
    }
  }
  const topSymptoms = Object.entries(symptomCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([symptom, count]) => ({ symptom, count }));

  const activeMedications = medications
    .filter((m) => m.status === "active")
    .map((m) => ({
      medication_name: m.medication_name,
      dosage_text: m.dosage_text || null,
      start_date: m.start_date,
    }));

  const nextAppointment =
    [...appointments]
      .filter((a) => a.status === "upcoming")
      .sort((a, b) => (a.appointment_at || "").localeCompare(b.appointment_at || ""))[0] || null;

  return {
    disclaimer:
      "Informational summary of your own entered logs only. Not a clinical diagnosis or medical prediction.",
    cycleSummary: {
      totalCyclesLogged: cycles.length,
      computedIntervals: cycleLengths.length,
      averageCycleLengthDays: avgCycleLengthDays,
      recentLengths: cycleLengths.slice(-6),
    },
    journalSummary: {
      totalEntriesLogged: journal.length,
      topSymptoms,
    },
    appointmentPrepSummary: {
      nextAppointment,
      activeMedications,
      latestCycleStart: sortedCycles[sortedCycles.length - 1]?.period_start || null,
    },
  };
}

export function getLearningContentForAccess(isPremium) {
  return {
    freeGuides: FREE_LEARNING_GUIDES,
    premiumGuides: isPremium
      ? PREMIUM_LEARNING_GUIDES
      : PREMIUM_LEARNING_GUIDES.map((g) => ({
          id: g.id,
          slug: g.slug,
          tier: g.tier,
          title: g.title,
          summary: g.summary,
          locked: true,
        })),
  };
}

// --- Server-Side Admin Operations (Must only be called after requireSuperadmin()) ---

export async function adminListPlans(supabaseAdmin) {
  const { data, error } = await supabaseAdmin
    .from("membership_plans")
    .select("*")
    .order("display_order", { ascending: true });
  if (error) throw new Error(error.message);
  return data || [];
}

export async function adminSavePlan(supabaseAdmin, body) {
  const v = validatePlanPayload(body);
  if (!v.ok) return { ok: false, status: 400, message: v.message };

  const { data, error } = await supabaseAdmin
    .from("membership_plans")
    .upsert(
      [{ ...v.value, updated_at: new Date().toISOString() }],
      { onConflict: "slug" }
    )
    .select()
    .single();

  if (error) return { ok: false, status: 400, message: error.message };
  return { ok: true, status: 200, plan: data };
}

export async function adminTogglePlanActive(supabaseAdmin, { id, is_active }) {
  if (!id || typeof is_active !== "boolean") {
    return { ok: false, status: 400, message: "Valid plan id and is_active boolean required." };
  }
  const { data, error } = await supabaseAdmin
    .from("membership_plans")
    .update({ is_active, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .maybeSingle();

  if (error) return { ok: false, status: 400, message: error.message };
  if (!data) return { ok: false, status: 404, message: "Plan not found." };
  return { ok: true, status: 200, plan: data };
}

export async function adminGrantMembership(supabaseAdmin, body, actorId = "superadmin") {
  const v = validateMembershipGrantPayload(body);
  if (!v.ok) return { ok: false, status: 400, message: v.message };

  const { userId, planSlug, startsAt, expiresAt, notes } = v.value;

  const { data: userRes, error: userErr } = await supabaseAdmin.auth.admin.getUserById(userId);
  if (userErr || !userRes?.user) {
    return { ok: false, status: 404, message: "Target consumer user not found." };
  }

  const { data: plan, error: planErr } = await supabaseAdmin
    .from("membership_plans")
    .select("*")
    .eq("slug", planSlug)
    .maybeSingle();

  if (planErr || !plan) {
    return { ok: false, status: 404, message: "Membership plan not found." };
  }
  if (!plan.is_active) {
    return { ok: false, status: 400, message: "Cannot grant an inactive membership plan." };
  }

  // Revoke/supersede any existing active membership so unique partial index holds
  await supabaseAdmin
    .from("user_memberships")
    .update({
      status: "revoked",
      revoked_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      notes: "Superseded by new admin membership grant",
    })
    .eq("user_id", userId)
    .eq("status", "active");

  await supabaseAdmin
    .from("consumer_entitlements")
    .update({
      status: "revoked",
      revoked_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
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
        source: "admin_grant",
        starts_at: startsAt,
        expires_at: expiresAt,
        notes,
        granted_by: actorId,
      },
    ])
    .select("*, membership_plans(id, slug, name, tier_code)")
    .single();

  if (insErr) {
    return { ok: false, status: 400, message: insErr.message };
  }

  const features = Array.isArray(plan.access_rules?.features) ? plan.access_rules.features : [];
  if (features.length > 0) {
    await supabaseAdmin.from("consumer_entitlements").insert(
      features.map((featureKey) => ({
        user_id: userId,
        customer_email: userRes.user.email || "",
        membership_id: membership.id,
        plan_id: plan.id,
        access_type: "membership",
        plan_code: plan.slug,
        feature_key: featureKey,
        status: "active",
        starts_at: startsAt,
        expires_at: expiresAt,
      }))
    );
  }

  await supabaseAdmin.from("membership_events").insert([
    {
      user_id: userId,
      membership_id: membership.id,
      plan_id: plan.id,
      event_type: "granted",
      actor_type: "superadmin",
      actor_id: actorId,
      details: { plan_slug: plan.slug, starts_at: startsAt, expires_at: expiresAt, notes },
    },
  ]);

  return { ok: true, status: 201, membership };
}

export async function adminRevokeMembership(supabaseAdmin, { membershipId, reason }, actorId = "superadmin") {
  if (!membershipId) {
    return { ok: false, status: 400, message: "membershipId is required." };
  }

  const nowIso = new Date().toISOString();
  const { data: membership, error } = await supabaseAdmin
    .from("user_memberships")
    .update({
      status: "revoked",
      revoked_at: nowIso,
      updated_at: nowIso,
      notes: typeof reason === "string" && reason.trim() ? reason.trim().slice(0, 500) : "Revoked by admin",
    })
    .eq("id", membershipId)
    .select()
    .maybeSingle();

  if (error) return { ok: false, status: 400, message: error.message };
  if (!membership) return { ok: false, status: 404, message: "Membership not found." };

  await supabaseAdmin
    .from("consumer_entitlements")
    .update({ status: "revoked", revoked_at: nowIso, updated_at: nowIso })
    .eq("membership_id", membershipId);

  await supabaseAdmin.from("membership_events").insert([
    {
      user_id: membership.user_id,
      membership_id: membership.id,
      plan_id: membership.plan_id,
      event_type: "revoked",
      actor_type: "superadmin",
      actor_id: actorId,
      details: { reason: reason || "Revoked by admin" },
    },
  ]);

  return { ok: true, status: 200, membership };
}

export function computeMembershipReport({ memberships = [], plans = [], now = new Date() } = {}) {
  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();
  let totalActive = 0;
  let totalExpired = 0;
  let totalRevoked = 0;
  const planMap = new Map();

  for (const p of plans) {
    planMap.set(p.id, {
      planId: p.id,
      slug: p.slug,
      name: p.name,
      activeCount: 0,
      totalCount: 0,
    });
  }

  for (const m of memberships) {
    const expMs = m.expires_at ? Date.parse(m.expires_at) : null;
    const isExpiredByDate = expMs !== null && !Number.isNaN(expMs) && expMs <= nowMs;
    const isRevoked = m.status === "revoked" || Boolean(m.revoked_at);
    const isExpired = !isRevoked && (m.status === "expired" || isExpiredByDate);
    const isActive = !isRevoked && !isExpired && m.status === "active";

    if (isActive) totalActive += 1;
    else if (isExpired) totalExpired += 1;
    else if (isRevoked) totalRevoked += 1;

    const pEntry = planMap.get(m.plan_id) || {
      planId: m.plan_id,
      slug: m.membership_plans?.slug || "unknown",
      name: m.membership_plans?.name || "Unknown Plan",
      activeCount: 0,
      totalCount: 0,
    };
    pEntry.totalCount += 1;
    if (isActive) pEntry.activeCount += 1;
    planMap.set(m.plan_id, pEntry);
  }

  return {
    totalMemberships: memberships.length,
    totalActive,
    totalExpired,
    totalRevoked,
    byPlan: Array.from(planMap.values()),
    recordedRevenueInr: null,
    revenueNote:
      "Membership payment checkout is deferred; no membership payment records exist.",
  };
}
