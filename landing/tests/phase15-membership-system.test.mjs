import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { validatePlanPayload } from "../src/lib/membership/validation.js";
import {
  computeMembershipReport,
  evaluateMembershipAccess,
} from "../src/lib/membership/service.js";
import {
  activateMembershipFromGateway,
  createMembershipSubscription,
  processMembershipWebhookEvent,
} from "../src/lib/membership/subscriptions.js";

const ROOT = process.cwd();
const readFile = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

test("Phase 15 — validatePlanPayload supports monthly + quarterly INR pricing and rejects negative prices", () => {
  const valid = validatePlanPayload({
    slug: "pcos-care",
    name: "PCOS Care",
    tier_code: "premium",
    description: "Quarterly PCOS care membership",
    monthly_price_inr: 1499,
    quarterly_price_inr: 3999,
    billing_intervals: ["monthly", "quarterly", "annual"],
    razorpay_plan_id_monthly: "plan_monthly_123",
    razorpay_plan_id_quarterly: "plan_quarterly_456",
    benefits: "Insight 1\nInsight 2",
  });

  assert.equal(valid.ok, true);
  assert.equal(valid.value.access_rules.monthly_price_inr, 1499);
  assert.equal(valid.value.access_rules.quarterly_price_inr, 3999);
  assert.equal(valid.value.access_rules.annual_price_inr, undefined);
  assert.deepEqual(valid.value.access_rules.billing_intervals, ["monthly", "quarterly"]);
  assert.equal(valid.value.access_rules.razorpay_plan_id_quarterly, "plan_quarterly_456");
  assert.deepEqual(valid.value.benefits, ["Insight 1", "Insight 2"]);

  const invalidPrice = validatePlanPayload({
    slug: "bad-plan",
    name: "Bad Plan",
    monthly_price_inr: -10,
  });
  assert.equal(invalidPrice.ok, false);
  assert.match(invalidPrice.message, /non-negative/i);

  const invalidQuarterly = validatePlanPayload({
    slug: "bad-qtr",
    name: "Bad Quarterly",
    quarterly_price_inr: -1,
  });
  assert.equal(invalidQuarterly.ok, false);
  assert.match(invalidQuarterly.message, /quarterly/i);
});

test("Phase 15B — createMembershipSubscription supports quarterly (total_count 40) and rejects annual", async () => {
  const plan = {
    id: "plan-pcos",
    slug: "pcos-care",
    name: "PCOS Care",
    access_rules: {
      razorpay_plan_id_monthly: "plan_mo_1",
      razorpay_plan_id_quarterly: "plan_qtr_1",
    },
  };
  const user = { id: "user-1", email: "member@example.com" };

  const rejectedAnnual = await createMembershipSubscription({
    plan,
    interval: "annual",
    user,
  });
  assert.equal(rejectedAnnual.ok, false);
  assert.equal(rejectedAnnual.status, 400);
  assert.match(rejectedAnnual.message, /monthly or quarterly/i);

  let capturedPayload = null;
  const mockRzp = {
    subscriptions: {
      async create(payload) {
        capturedPayload = payload;
        return { id: "sub_qtr_001" };
      },
    },
  };

  const created = await createMembershipSubscription({
    plan,
    interval: "quarterly",
    user,
    razorpayClient: mockRzp,
  });

  assert.equal(created.ok, true);
  assert.equal(created.subscription.interval, "quarterly");
  assert.equal(created.subscription.razorpaySubscriptionId, "sub_qtr_001");
  assert.equal(capturedPayload.plan_id, "plan_qtr_1");
  assert.equal(capturedPayload.total_count, 40);
  assert.equal(capturedPayload.notes.billing_interval, "quarterly");
});

test("Phase 15B — activateMembershipFromGateway & webhook record quarterly billing_interval and 90-day fallback expiry", async () => {
  const insertedEntitlements = [];
  const insertedEvents = [];
  const insertedWebhooks = [];
  const insertedMemberships = [];

  const mockSupabase = {
    from(table) {
      return {
        select() {
          return this;
        },
        eq() {
          return this;
        },
        update() {
          return {
            eq() {
              return this;
            },
          };
        },
        async maybeSingle() {
          if (table === "consumer_webhook_events") return { data: null };
          if (table === "membership_plans") {
            return {
              data: {
                id: "plan-pcos",
                slug: "pcos-care",
                name: "PCOS Care",
                access_rules: { features: ["advanced_cycle_insights"] },
              },
            };
          }
          return { data: null };
        },
        insert(rows) {
          if (table === "user_memberships") {
            const mem = { id: "mem-qtr-1", ...rows[0] };
            insertedMemberships.push(mem);
            return {
              select() {
                return {
                  async single() {
                    return { data: mem, error: null };
                  },
                };
              },
            };
          }
          if (table === "consumer_entitlements") insertedEntitlements.push(...rows);
          if (table === "membership_events") insertedEvents.push(...rows);
          if (table === "consumer_webhook_events") insertedWebhooks.push(...rows);
          return Promise.resolve({ data: rows, error: null });
        },
      };
    },
  };

  const beforeMs = Date.now();
  const res = await activateMembershipFromGateway({
    supabaseAdmin: mockSupabase,
    userId: "user-1",
    userEmail: "member@example.com",
    plan: {
      id: "plan-pcos",
      slug: "pcos-care",
      name: "PCOS Care",
      access_rules: { features: ["advanced_cycle_insights"] },
    },
    interval: "quarterly",
    razorpaySubscriptionId: "sub_qtr_001",
    razorpayPaymentId: "pay_qtr_001",
    currentEndUnix: null,
  });

  assert.equal(res.ok, true);
  assert.equal(insertedEntitlements[0].billing_interval, "quarterly");
  const expiresMs = Date.parse(insertedMemberships[0].expires_at);
  const diffDays = Math.round((expiresMs - beforeMs) / (24 * 60 * 60 * 1000));
  assert.equal(diffDays, 90);

  const whRes = await processMembershipWebhookEvent({
    eventId: "evt_qtr_1",
    eventType: "subscription.charged",
    subscriptionEntity: {
      id: "sub_qtr_001",
      notes: {
        user_id: "user-1",
        plan_slug: "pcos-care",
        billing_interval: "quarterly",
      },
    },
    paymentEntity: { id: "pay_qtr_002" },
    supabaseAdmin: mockSupabase,
  });
  assert.equal(whRes.ok, true);
  assert.equal(insertedEntitlements.at(-1).billing_interval, "quarterly");
  assert.equal(insertedEvents.at(-1).details.interval, "quarterly");
  assert.equal(insertedWebhooks.length, 1);
});

test("Phase 15 — computeMembershipReport counts active, expired-by-date, and revoked without fabricating revenue", () => {
  const now = new Date("2026-12-07T00:00:00Z");
  const report = computeMembershipReport({
    now,
    plans: [
      { id: "p-free", slug: "free", name: "SORA Free" },
      { id: "p-plus", slug: "premium", name: "SORA+" },
    ],
    memberships: [
      { id: "m1", plan_id: "p-plus", status: "active", expires_at: "2027-01-01T00:00:00Z" },
      { id: "m2", plan_id: "p-plus", status: "active", expires_at: "2026-11-01T00:00:00Z" }, // expired by date
      { id: "m3", plan_id: "p-plus", status: "revoked", revoked_at: "2026-12-01T00:00:00Z" },
      { id: "m4", plan_id: "p-free", status: "active", expires_at: null },
    ],
  });

  assert.equal(report.totalMemberships, 4);
  assert.equal(report.totalActive, 2);
  assert.equal(report.totalExpired, 1);
  assert.equal(report.totalRevoked, 1);
  assert.equal(report.recordedRevenueInr, null);
  assert.match(report.revenueNote, /deferred/i);
});

test("Phase 15 — evaluateMembershipAccess blocks expired and revoked memberships from restricted features", () => {
  const now = new Date("2026-12-07T00:00:00Z");
  const expired = evaluateMembershipAccess({
    now,
    membership: {
      status: "active",
      expires_at: "2026-12-01T00:00:00Z",
      membership_plans: { tier_code: "premium", access_rules: { features: ["advanced_cycle_insights"] } },
    },
    requiredFeature: "advanced_cycle_insights",
  });
  assert.equal(expired.allowed, false);
  assert.equal(expired.effectiveStatus, "expired");

  const revoked = evaluateMembershipAccess({
    now,
    membership: {
      status: "revoked",
      revoked_at: "2026-12-01T00:00:00Z",
      membership_plans: { tier_code: "premium", access_rules: { features: ["advanced_cycle_insights"] } },
    },
    requiredFeature: "advanced_cycle_insights",
  });
  assert.equal(revoked.allowed, false);
  assert.equal(revoked.effectiveStatus, "revoked");
});

test("Phase 15 — Superadmin grants route supports status filtering, pagination, and reporting", () => {
  const grantsSrc = readFile("src/app/api/superadmin/memberships/grants/route.js");
  assert.match(grantsSrc, /authorizeMembershipAdmin/);
  assert.match(grantsSrc, /computeMembershipReport/);
  assert.match(grantsSrc, /pagination/);
  assert.match(grantsSrc, /statusFilter === "cancelled" \? "revoked"/);
});
