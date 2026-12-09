import { computeDigitalSalesMetrics } from "../commerce/admin.js";
import { computeMembershipReport } from "../membership/service.js";

const SENSITIVE_KEY_PATTERN = /(password|token|secret|key|payload|medical|health|answer|document)/i;

export function sanitizeAuditSummary(summary) {
  if (!summary || typeof summary !== "object" || Array.isArray(summary)) {
    return typeof summary === "string" ? summary.slice(0, 240) : {};
  }
  const clean = {};
  for (const [k, v] of Object.entries(summary)) {
    if (SENSITIVE_KEY_PATTERN.test(k)) continue;
    if (typeof v === "string") clean[k] = v.slice(0, 240);
    else if (typeof v === "number" || typeof v === "boolean" || v === null) clean[k] = v;
  }
  return clean;
}

export async function recordAdminAuditEvent(
  supabaseAdmin,
  { action, adminIdentity = "superadmin", targetType, targetId, summary = {} }
) {
  if (!supabaseAdmin || !action) return null;
  try {
    const cleanSummary = sanitizeAuditSummary(summary);
    const { data } = await supabaseAdmin
      .from("sora_events")
      .insert([
        {
          session_id: `admin:${String(adminIdentity || "superadmin").slice(0, 80)}`,
          event_name: "admin_audit",
          tool_name: String(targetType || "platform").slice(0, 80),
          metadata: {
            action: String(action).slice(0, 80),
            adminIdentity: String(adminIdentity || "superadmin").slice(0, 120),
            targetType: String(targetType || "platform").slice(0, 80),
            targetId: targetId ? String(targetId).slice(0, 120) : null,
            summary: cleanSummary,
          },
          url: "/superadmin",
        },
      ])
      .select()
      .maybeSingle();
    return data || null;
  } catch {
    return null;
  }
}

export function buildCustomerDirectory({
  authUsers = [],
  profiles = [],
  orders = [],
  memberships = [],
  now = new Date(),
} = {}) {
  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();
  const profileByUser = new Map(profiles.map((p) => [p.user_id, p]));

  // Only associate orders explicitly owned by user_id (never mix unverified guest orders)
  const ordersByUser = new Map();
  for (const o of orders) {
    if (!o.user_id) continue;
    if (!ordersByUser.has(o.user_id)) ordersByUser.set(o.user_id, []);
    ordersByUser.get(o.user_id).push(o);
  }

  const membershipsByUser = new Map();
  for (const m of memberships) {
    if (!m.user_id) continue;
    if (!membershipsByUser.has(m.user_id)) membershipsByUser.set(m.user_id, []);
    membershipsByUser.get(m.user_id).push(m);
  }

  return authUsers.map((u) => {
    const profile = profileByUser.get(u.id) || null;
    const userOrders = ordersByUser.get(u.id) || [];
    const paidOrders = userOrders.filter((o) => o.status === "paid");
    const recordedPurchasePaise = paidOrders.reduce(
      (sum, o) => sum + (Number(o.total_paise) || 0),
      0
    );

    const userMemberships = (membershipsByUser.get(u.id) || []).sort(
      (a, b) => new Date(b.created_at) - new Date(a.created_at)
    );
    const currentMembership =
      userMemberships.find((m) => m.status === "active") || userMemberships[0] || null;

    let membershipStatus = "free";
    let membershipPlan = "SORA Free Account";
    if (currentMembership) {
      const expMs = currentMembership.expires_at
        ? Date.parse(currentMembership.expires_at)
        : null;
      const isRevoked =
        currentMembership.status === "revoked" || Boolean(currentMembership.revoked_at);
      const isExpired =
        !isRevoked &&
        (currentMembership.status === "expired" ||
          (expMs !== null && !Number.isNaN(expMs) && expMs <= nowMs));

      if (isRevoked) membershipStatus = "revoked";
      else if (isExpired) membershipStatus = "expired";
      else if (currentMembership.status === "active") membershipStatus = "active";

      membershipPlan =
        currentMembership.membership_plans?.name ||
        currentMembership.membership_plans?.slug ||
        "SORA+";
    }

    const accountStatus = profile?.deletion_requested_at
      ? "deletion_requested"
      : u.email_confirmed_at
      ? "verified"
      : "unverified";

    const activityCandidates = [
      u.last_sign_in_at,
      profile?.updated_at,
      paidOrders[0]?.created_at,
    ].filter(Boolean);
    activityCandidates.sort((a, b) => new Date(b) - new Date(a));

    return {
      id: u.id,
      name: profile?.display_name || u.user_metadata?.full_name || "SORA Member",
      email: u.email || profile?.email || "",
      registeredAt: u.created_at || profile?.created_at || null,
      accountStatus,
      oneTimePurchaseCount: paidOrders.length,
      recordedPurchasePaise,
      membershipStatus,
      membershipPlan,
      lastActivityAt: activityCandidates[0] || null,
    };
  });
}

export function computeAssessmentAnalytics({
  assessments = [],
  soraEvents = [],
  leads = [],
  minGroupThreshold = 3,
} = {}) {
  const completedToolEvents = soraEvents.filter(
    (e) => e.event_name === "tool_completed"
  );
  const explicitConsultationLeads = leads.filter(
    (l) => l.consultation_request === true
  );

  // Assessment types from tool_completed events
  const toolTypeMap = new Map();
  for (const ev of completedToolEvents) {
    const t = ev.tool_name || "unknown";
    toolTypeMap.set(t, (toolTypeMap.get(t) || 0) + 1);
  }

  // Monthly volume (from assessments if present, else tool_completed events)
  const monthlyMap = new Map();
  const sourceRows = assessments.length > 0 ? assessments : completedToolEvents;
  for (const row of sourceRows) {
    const month = String(row.created_at || "").slice(0, 7);
    if (!month) continue;
    monthlyMap.set(month, (monthlyMap.get(month) || 0) + 1);
  }
  const monthlyVolume = Array.from(monthlyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, count]) => ({ month, count }));

  // De-identified risk band distribution with minimum aggregation threshold
  let riskDistribution = null;
  if (assessments.length >= minGroupThreshold) {
    const bandCounts = new Map();
    for (const a of assessments) {
      const band = a.risk_band || "Unspecified";
      bandCounts.set(band, (bandCounts.get(band) || 0) + 1);
    }
    riskDistribution = Array.from(bandCounts.entries()).map(([band, count]) => ({
      band,
      count: count < minGroupThreshold ? null : count,
      suppressed: count < minGroupThreshold,
    }));
  }

  const totalCompletedDb = assessments.length;
  const conversionRatePercent =
    totalCompletedDb >= minGroupThreshold
      ? Math.min(
          100,
          Math.round((explicitConsultationLeads.length / totalCompletedDb) * 100)
        )
      : null;

  return {
    totalAssessmentsDb: totalCompletedDb,
    totalToolCompletionsEvents: completedToolEvents.length,
    explicitConsultationRequests: explicitConsultationLeads.length,
    conversionRatePercent,
    riskDistribution,
    assessmentTypes: Array.from(toolTypeMap.entries()).map(([type, count]) => ({
      type,
      count,
    })),
    monthlyVolume,
    minGroupThreshold,
  };
}

export function computeGrowthIntelligence({
  products = [],
  orders = [],
  orderItems = [],
  plans = [],
  memberships = [],
  clinics = [],
  leads = [],
  subscribers = [],
  soraEvents = [],
  authUsers = [],
  range = "all",
  now = new Date(),
} = {}) {
  const nowDate = now instanceof Date ? now : new Date(now);
  let cutoff = null;
  if (range === "7d") {
    cutoff = new Date(nowDate.getTime() - 7 * 86400_000);
  } else if (range === "30d") {
    cutoff = new Date(nowDate.getTime() - 30 * 86400_000);
  } else if (range === "this_month") {
    cutoff = new Date(Date.UTC(nowDate.getUTCFullYear(), nowDate.getUTCMonth(), 1));
  }

  const inRange = (iso) => !cutoff || (iso && new Date(iso) >= cutoff);

  const filteredOrders = orders.filter((o) => inRange(o.created_at));
  const filteredOrderIds = new Set(filteredOrders.map((o) => o.id));
  const filteredItems = orderItems.filter((i) => filteredOrderIds.has(i.order_id));

  const digitalCommerce = computeDigitalSalesMetrics({
    products,
    orders: filteredOrders,
    orderItems: filteredItems,
  });

  const membershipReport = computeMembershipReport({
    memberships,
    plans,
    now: nowDate,
  });

  const filteredLeads = leads.filter((l) => inRange(l.created_at));
  const leadsByStatus = {};
  for (const l of filteredLeads) {
    const st = l.status || "new";
    leadsByStatus[st] = (leadsByStatus[st] || 0) + 1;
  }

  const activeClinics = clinics.filter((c) => c.status === "active").length;
  const newRegistrations = authUsers.filter((u) => inRange(u.created_at)).length;
  const filteredEvents = soraEvents.filter((e) => inRange(e.created_at));
  const assessmentCompletions = filteredEvents.filter(
    (e) => e.event_name === "tool_completed"
  ).length;
  const activeSubscribers = subscribers.filter((s) => s.status === "active").length;

  return {
    reportingPeriod: range,
    digitalCommerce,
    memberships: membershipReport,
    clinicOperations: {
      registeredClinics: clinics.length,
      activeClinics,
      leadsReceived: filteredLeads.length,
      consultationRequests: filteredLeads.filter((l) => l.consultation_request).length,
      leadsByStatus,
    },
    consumerGrowth: {
      registeredConsumers: authUsers.length,
      newRegistrationsInPeriod: newRegistrations,
      assessmentCompletions,
      totalSubscribers: subscribers.length,
      activeSubscribers,
    },
  };
}
