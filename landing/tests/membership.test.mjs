import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import path from "path";
import {
  adminGrantMembership,
  adminRevokeMembership,
  buildCycleAndAppointmentInsights,
  evaluateMembershipAccess,
  getConsumerMembershipState,
  getLearningContentForAccess,
} from "../src/lib/membership/service.js";
import {
  validateMembershipGrantPayload,
  validatePlanPayload,
} from "../src/lib/membership/validation.js";

const PREMIUM_PLAN = {
  id: "plan-prem",
  slug: "premium",
  name: "SORA+ Membership",
  tier_code: "premium",
  is_active: true,
  access_rules: {
    tier: "premium",
    features: [
      "basic_profile",
      "basic_cycle",
      "basic_journal",
      "basic_timeline",
      "free_guides",
      "advanced_cycle_insights",
      "appointment_prep_summary",
      "member_learning_guides",
    ],
  },
};

describe("Phase 4 — Server-Side Membership Entitlement Evaluation", () => {
  it("allows free user to access free content and denies premium content", () => {
    const freeAccess = evaluateMembershipAccess({
      membership: null,
      entitlements: [],
      requiredFeature: "free_guides",
    });
    assert.equal(freeAccess.allowed, true);
    assert.equal(freeAccess.effectiveTier, "free");

    const premDenied = evaluateMembershipAccess({
      membership: null,
      entitlements: [],
      requiredFeature: "advanced_cycle_insights",
    });
    assert.equal(premDenied.allowed, false);
    assert.equal(premDenied.effectiveStatus, "free");

    const lockedContent = getLearningContentForAccess(false);
    assert.ok(lockedContent.freeGuides.length > 0);
    assert.equal(lockedContent.premiumGuides[0].locked, true);
    assert.equal(lockedContent.premiumGuides[0].sections, undefined);
  });

  it("allows active non-expired premium user to access premium content", () => {
    const futureIso = new Date(Date.now() + 86400_000 * 30).toISOString();
    const activeMembership = {
      id: "mem-1",
      user_id: "user-1",
      status: "active",
      starts_at: new Date(Date.now() - 86400_000).toISOString(),
      expires_at: futureIso,
      revoked_at: null,
      membership_plans: PREMIUM_PLAN,
    };

    const decision = evaluateMembershipAccess({
      membership: activeMembership,
      entitlements: [],
      requiredFeature: "member_learning_guides",
    });
    assert.equal(decision.allowed, true);
    assert.equal(decision.effectiveStatus, "active");
    assert.equal(decision.effectiveTier, "premium");

    const unlocked = getLearningContentForAccess(true);
    assert.ok(Array.isArray(unlocked.premiumGuides[0].sections));
  });

  it("denies expired membership even if status row was not yet swept", () => {
    const pastIso = new Date(Date.now() - 3600_000).toISOString();
    const expiredMembership = {
      id: "mem-exp",
      user_id: "user-1",
      status: "active",
      starts_at: new Date(Date.now() - 86400_000 * 10).toISOString(),
      expires_at: pastIso,
      revoked_at: null,
      membership_plans: PREMIUM_PLAN,
    };

    const decision = evaluateMembershipAccess({
      membership: expiredMembership,
      entitlements: [
        {
          id: "ent-exp",
          access_type: "membership",
          feature_key: "advanced_cycle_insights",
          status: "active",
          expires_at: pastIso,
          revoked_at: null,
        },
      ],
      requiredFeature: "advanced_cycle_insights",
    });
    assert.equal(decision.allowed, false);
    assert.equal(decision.effectiveStatus, "expired");
  });

  it("denies revoked membership and revoked entitlements immediately", () => {
    const revokedMembership = {
      id: "mem-rev",
      user_id: "user-1",
      status: "revoked",
      starts_at: new Date(Date.now() - 86400_000).toISOString(),
      expires_at: new Date(Date.now() + 86400_000 * 30).toISOString(),
      revoked_at: new Date().toISOString(),
      membership_plans: PREMIUM_PLAN,
    };

    const decision = evaluateMembershipAccess({
      membership: revokedMembership,
      entitlements: [
        {
          id: "ent-rev",
          access_type: "membership",
          feature_key: "member_learning_guides",
          status: "revoked",
          revoked_at: new Date().toISOString(),
        },
      ],
      requiredFeature: "member_learning_guides",
    });
    assert.equal(decision.allowed, false);
    assert.equal(decision.effectiveStatus, "revoked");
  });
});

describe("Phase 4 — Validation, Insights, Isolation & Admin Grant/Revoke", () => {
  it("validates plan and membership grant payloads", () => {
    const badPlan = validatePlanPayload({ slug: "x", name: "" });
    assert.equal(badPlan.ok, false);

    const goodPlan = validatePlanPayload({
      slug: "Plus Tier",
      name: "SORA Plus",
      tier_code: "premium",
      benefits: ["Benefit 1"],
    });
    assert.equal(goodPlan.ok, true);
    assert.equal(goodPlan.value.slug, "plus-tier");

    const badGrant = validateMembershipGrantPayload({
      userId: "user-1",
      planSlug: "premium",
      startsAt: "2026-12-10T00:00:00Z",
      expiresAt: "2026-12-01T00:00:00Z",
    });
    assert.equal(badGrant.ok, false);
  });

  it("scopes consumer membership queries strictly to the authenticated userId", async () => {
    const queriedUserIds = [];
    const mockClient = {
      from(table) {
        const chain = {
          select() { return chain; },
          eq(col, val) {
            if (col === "user_id") queriedUserIds.push({ table, val });
            return chain;
          },
          order() { return chain; },
          limit() { return Promise.resolve({ data: [], error: null }); },
        };
        return chain;
      },
    };

    await getConsumerMembershipState({ client: mockClient, userId: "user-A" });
    assert.deepEqual(
      queriedUserIds.map((q) => q.val),
      ["user-A", "user-A", "user-A"]
    );
  });

  it("supports authorized admin grant and revocation while recording audit events", async () => {
    const inserted = [];
    const updated = [];
    const mockAdmin = {
      auth: {
        admin: {
          async getUserById(id) {
            return id === "user-target"
              ? { data: { user: { id, email: "target@example.com" } }, error: null }
              : { data: { user: null }, error: new Error("not found") };
          },
        },
      },
      from(table) {
        return {
          select() { return this; },
          eq() { return this; },
          maybeSingle: async () => {
            if (table === "membership_plans") return { data: PREMIUM_PLAN, error: null };
            if (table === "user_memberships") return { data: { id: "mem-100", user_id: "user-target", plan_id: "plan-prem" }, error: null };
            return { data: null, error: null };
          },
          insert(rows) {
            inserted.push({ table, rows });
            return {
              select: () => ({
                single: async () => ({
                  data: { id: "mem-100", user_id: "user-target", status: "active", ...rows[0] },
                  error: null,
                }),
              }),
            };
          },
          update(vals) {
            updated.push({ table, vals });
            return {
              eq() { return this; },
              select: () => ({
                maybeSingle: async () => ({
                  data: { id: "mem-100", user_id: "user-target", plan_id: "plan-prem", ...vals },
                  error: null,
                }),
              }),
            };
          },
        };
      },
    };

    const grantRes = await adminGrantMembership(
      mockAdmin,
      { userId: "user-target", planSlug: "premium", expiresAt: "2027-01-01T00:00:00Z" },
      "superadmin"
    );
    assert.equal(grantRes.ok, true);
    assert.equal(inserted.some((i) => i.table === "user_memberships"), true);
    assert.equal(inserted.some((i) => i.table === "consumer_entitlements"), true);
    assert.equal(inserted.some((i) => i.table === "membership_events" && i.rows[0].event_type === "granted"), true);

    const revokeRes = await adminRevokeMembership(
      mockAdmin,
      { membershipId: "mem-100", reason: "Test revoke" },
      "superadmin"
    );
    assert.equal(revokeRes.ok, true);
    assert.equal(updated.some((u) => u.table === "consumer_entitlements" && u.vals.status === "revoked"), true);
    assert.equal(inserted.some((i) => i.table === "membership_events" && i.rows[0].event_type === "revoked"), true);
  });

  it("computes honest cycle and appointment summaries without fabricated claims", () => {
    const summary = buildCycleAndAppointmentInsights({
      cycles: [
        { period_start: "2026-09-01" },
        { period_start: "2026-09-30" },
        { period_start: "2026-10-28" },
      ],
      journal: [{ symptoms: ["Fatigue", "Cramps"] }, { symptoms: ["Fatigue"] }],
      medications: [{ medication_name: "Folic Acid", dosage_text: "400 mcg", start_date: "2026-10-01", status: "active" }],
      appointments: [{ appointment_at: "2026-12-20T10:00:00Z", doctor_or_clinic: "Dr. Rao", status: "upcoming" }],
    });
    assert.equal(summary.cycleSummary.averageCycleLengthDays, 29);
    assert.equal(summary.journalSummary.topSymptoms[0].symptom, "Fatigue");
    assert.equal(summary.appointmentPrepSummary.activeMedications.length, 1);
  });

  it("enforces read-only consumer RLS and blocks consumer self-grant in SQL and API routes", () => {
    const baseDir = fs.existsSync(path.join(process.cwd(), "landing"))
      ? path.join(process.cwd(), "landing")
      : process.cwd();
    const sql = fs.readFileSync(path.join(baseDir, "supabase", "phase4_memberships.sql"), "utf8");

    assert.match(sql, /ALTER TABLE public\.membership_plans ENABLE ROW LEVEL SECURITY/);
    assert.match(sql, /ALTER TABLE public\.user_memberships ENABLE ROW LEVEL SECURITY/);
    assert.match(sql, /ALTER TABLE public\.membership_events ENABLE ROW LEVEL SECURITY/);
    assert.match(sql, /REVOKE ALL ON public\.membership_plans, public\.user_memberships, public\.membership_events[\s\S]*FROM PUBLIC, anon, authenticated/);
    assert.match(sql, /GRANT SELECT ON public\.user_memberships, public\.membership_events TO authenticated/);
    assert.match(sql, /auth\.uid\(\) = user_id/);

    const plansAdminRoute = fs.readFileSync(
      path.join(baseDir, "src", "app", "api", "superadmin", "memberships", "plans", "route.js"),
      "utf8"
    );
    assert.match(plansAdminRoute, /authorizeMembershipAdmin/);

    const grantsAdminRoute = fs.readFileSync(
      path.join(baseDir, "src", "app", "api", "superadmin", "memberships", "grants", "route.js"),
      "utf8"
    );
    assert.match(grantsAdminRoute, /authorizeMembershipAdmin/);
  });
});
