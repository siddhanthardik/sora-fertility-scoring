import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { validatePlanPayload } from "../src/lib/membership/validation.js";
import {
  computeMembershipReport,
  evaluateMembershipAccess,
} from "../src/lib/membership/service.js";

const ROOT = process.cwd();
const readFile = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

test("Phase 15 — validatePlanPayload supports INR pricing, billing intervals, and rejects negative prices", () => {
  const valid = validatePlanPayload({
    slug: "sora-plus",
    name: "SORA+ Membership",
    tier_code: "premium",
    description: "Expanded cycle insights",
    monthly_price_inr: 499,
    annual_price_inr: 4999,
    billing_intervals: ["monthly", "annual"],
    benefits: "Insight 1\nInsight 2",
  });

  assert.equal(valid.ok, true);
  assert.equal(valid.value.access_rules.monthly_price_inr, 499);
  assert.equal(valid.value.access_rules.annual_price_inr, 4999);
  assert.deepEqual(valid.value.access_rules.billing_intervals, ["monthly", "annual"]);
  assert.deepEqual(valid.value.benefits, ["Insight 1", "Insight 2"]);

  const invalidPrice = validatePlanPayload({
    slug: "bad-plan",
    name: "Bad Plan",
    monthly_price_inr: -10,
  });
  assert.equal(invalidPrice.ok, false);
  assert.match(invalidPrice.message, /non-negative/i);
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
