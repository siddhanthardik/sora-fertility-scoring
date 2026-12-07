import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  buildCustomerDirectory,
  computeAssessmentAnalytics,
  computeGrowthIntelligence,
  sanitizeAuditSummary,
} from "../src/lib/operations/index.js";

const ROOT = process.cwd();
const readFile = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

test("Phase 16 — Customer directory isolates verified user_id orders and never mixes guest orders", () => {
  const dir = buildCustomerDirectory({
    authUsers: [
      { id: "u1", email: "asha@example.com", created_at: "2026-12-01T00:00:00Z", email_confirmed_at: "2026-12-01T00:01:00Z" },
      { id: "u2", email: "guestonly@example.com", created_at: "2026-12-02T00:00:00Z" },
    ],
    profiles: [{ user_id: "u1", display_name: "Asha" }],
    orders: [
      { id: "o1", user_id: "u1", status: "paid", total_paise: 49900, created_at: "2026-12-03T00:00:00Z" },
      // Guest order with matching email but null user_id must NOT be mixed automatically
      { id: "o2", user_id: null, customer_email: "guestonly@example.com", status: "paid", total_paise: 99900 },
      { id: "o3", user_id: "u1", status: "pending", total_paise: 49900 },
    ],
    memberships: [
      { id: "m1", user_id: "u1", status: "active", membership_plans: { name: "SORA+" }, created_at: "2026-12-01T00:00:00Z" },
    ],
  });

  const u1 = dir.find((c) => c.id === "u1");
  const u2 = dir.find((c) => c.id === "u2");

  assert.equal(u1.oneTimePurchaseCount, 1);
  assert.equal(u1.recordedPurchasePaise, 49900);
  assert.equal(u1.membershipStatus, "active");
  assert.equal(u2.oneTimePurchaseCount, 0);
  assert.equal(u2.recordedPurchasePaise, 0);
});

test("Phase 16 — Assessment analytics enforces privacy thresholds and avoids fabricating missing metrics", () => {
  const small = computeAssessmentAnalytics({
    assessments: [
      { id: "a1", risk_band: "Low", created_at: "2026-12-01T00:00:00Z" },
      { id: "a2", risk_band: "High", created_at: "2026-12-02T00:00:00Z" },
    ],
    leads: [{ id: "l1", consultation_request: true }],
    minGroupThreshold: 3,
  });

  assert.equal(small.riskDistribution, null);
  assert.equal(small.conversionRatePercent, null);

  const larger = computeAssessmentAnalytics({
    assessments: [
      { id: "a1", risk_band: "Low", created_at: "2026-12-01T00:00:00Z" },
      { id: "a2", risk_band: "Low", created_at: "2026-12-02T00:00:00Z" },
      { id: "a3", risk_band: "Low", created_at: "2026-12-03T00:00:00Z" },
      { id: "a4", risk_band: "High", created_at: "2026-12-04T00:00:00Z" },
    ],
    leads: [{ id: "l1", consultation_request: true }],
    minGroupThreshold: 3,
  });

  const lowBand = larger.riskDistribution.find((b) => b.band === "Low");
  const highBand = larger.riskDistribution.find((b) => b.band === "High");
  assert.equal(lowBand.count, 3);
  assert.equal(lowBand.suppressed, false);
  assert.equal(highBand.count, null);
  assert.equal(highBand.suppressed, true);
});

test("Phase 16 — Growth Intelligence separates digital commerce, memberships, clinics, and consumer growth", () => {
  const growth = computeGrowthIntelligence({
    products: [{ id: "p1", status: "published" }],
    orders: [
      { id: "o1", status: "paid", total_paise: 50000, customer_email: "a@x.com", created_at: "2026-12-05T00:00:00Z" },
      { id: "o2", status: "pending", total_paise: 50000, customer_email: "b@x.com", created_at: "2026-12-05T00:00:00Z" },
      { id: "o3", status: "refunded", total_paise: 50000, customer_email: "c@x.com", created_at: "2026-12-05T00:00:00Z" },
    ],
    orderItems: [
      { order_id: "o1", product_id: "p1", product_title: "Guide", product_slug: "guide", unit_price_paise: 50000, quantity: 1 },
    ],
    plans: [{ id: "pl1", slug: "premium", name: "SORA+" }],
    memberships: [{ id: "m1", plan_id: "pl1", status: "active", source: "admin_grant" }],
    clinics: [{ clinic_id: "c1", status: "active" }, { clinic_id: "c2", status: "trial" }],
    leads: [{ id: "l1", status: "new", consultation_request: true, created_at: "2026-12-05T00:00:00Z" }],
    subscribers: [{ id: "s1", status: "active" }, { id: "s2", status: "unsubscribed" }],
    soraEvents: [{ event_name: "tool_completed", created_at: "2026-12-05T00:00:00Z" }],
    authUsers: [{ id: "u1", created_at: "2026-12-05T00:00:00Z" }],
  });

  assert.equal(growth.digitalCommerce.totalPaidOrders, 1);
  assert.equal(growth.digitalCommerce.netSalesPaise, 50000);
  assert.equal(growth.memberships.totalActive, 1);
  assert.equal(growth.memberships.recordedRevenueInr, null);
  assert.equal(growth.clinicOperations.activeClinics, 1);
  assert.equal(growth.clinicOperations.consultationRequests, 1);
  assert.equal(growth.consumerGrowth.activeSubscribers, 1);
});

test("Phase 16 — Audit summary strips sensitive keys and routes enforce Superadmin & clinic isolation", () => {
  const clean = sanitizeAuditSummary({
    fromClinicId: "c1",
    toClinicId: "c2",
    password: "secret",
    accessToken: "tok",
    healthAnswer: "sensitive",
  });
  assert.deepEqual(clean, { fromClinicId: "c1", toClinicId: "c2" });

  const adminApis = [
    "src/app/api/superadmin/operations/customers/route.js",
    "src/app/api/superadmin/operations/customers/[id]/route.js",
    "src/app/api/superadmin/operations/assessments/route.js",
    "src/app/api/superadmin/operations/growth/route.js",
    "src/app/api/superadmin/operations/audit/route.js",
    "src/app/api/superadmin/leads/route.js",
    "src/app/api/superadmin/subscribers/route.js",
  ];
  for (const rel of adminApis) {
    assert.match(readFile(rel), /authorizeSuperadminRequest/, `${rel} must enforce authorizeSuperadminRequest`);
  }

  const subApi = readFile("src/app/api/superadmin/subscribers/route.js");
  assert.match(subApi, /action !== "unsubscribe"/);

  const clinicLeadsApi = readFile("src/app/api/clinic/leads/route.js");
  assert.match(clinicLeadsApi, /getVerifiedClinicId/);
  assert.match(clinicLeadsApi, /\.eq\("clinic_id",\s*clinicId\)/);
});
