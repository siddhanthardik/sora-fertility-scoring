import { describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  CLINICIAN_ACCESS_COOKIE,
  CLINICIAN_REFRESH_COOKIE,
  authorizeClinicianSharedDocumentAccess,
  calculateAuthoritativeConsultationPricing,
  createInMemoryCareBookingStore,
  evaluateCareAccessBoundary,
  resolveIsolatedClinicianSession,
  selectDeterministicActiveMembership,
  validateClinicianAvailabilityRuleset,
} from "../src/lib/care/foundation.js";
import {
  CONSUMER_ACCESS_COOKIE,
  CONSUMER_REFRESH_COOKIE,
} from "../src/lib/consumer-auth.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sql = fs.readFileSync(
  path.join(__dirname, "..", "supabase", "phase10_care_booking_network.sql"),
  "utf8"
);

const NOW = "2026-12-10T08:00:00.000Z";
const PLAN_P = { id: "plan-p", slug: "premium", tier_code: "premium", is_active: true, access_rules: {} };
const PLAN_Q = { id: "plan-q", slug: "premium-plus", tier_code: "premium", is_active: true, access_rules: {} };

const mem = (id, plan, expires, extra = {}) => ({
  id,
  user_id: "user-m",
  plan_id: plan.id,
  status: "active",
  starts_at: "2026-01-01T00:00:00.000Z",
  expires_at: expires,
  revoked_at: null,
  membership_plans: plan,
  ...extra,
});

function makeStore(over = {}) {
  const base = {
    clinicians: [
      {
        id: "clin-1", verification_status: "verified", is_published: true,
        supports_online: true, supports_in_person: false,
        scheduling_timezone: "Asia/Kolkata", currency: "INR",
      },
    ],
    services: [
      { id: "svc-a", category_id: "cat-1", duration_minutes: 30, supports_online: true, credit_eligible: true, cancellation_window_hours: 24, min_notice_hours: 2, buffer_minutes: 15, status: "active", currency: "INR" },
      { id: "svc-b", category_id: "cat-1", duration_minutes: 30, supports_online: true, credit_eligible: true, cancellation_window_hours: 24, min_notice_hours: 2, buffer_minutes: 0, status: "active", currency: "INR" },
    ],
    assignments: [
      { id: "as-a", clinician_id: "clin-1", service_id: "svc-a", standard_fee_paise: 150000, member_fee_paise: 120000, duration_minutes: 30, supports_online: true, credit_eligible: true, buffer_minutes: 15, is_active: true, currency: "INR" },
      { id: "as-b", clinician_id: "clin-1", service_id: "svc-b", standard_fee_paise: 150000, member_fee_paise: 120000, duration_minutes: 30, supports_online: true, credit_eligible: true, buffer_minutes: 0, is_active: true, currency: "INR" },
    ],
    memberships: [mem("m-1", PLAN_P, "2027-11-01T00:00:00.000Z", { user_id: "user-m" })],
    benefitRules: [
      { id: "rule-1", plan_id: "plan-p", category_id: "cat-1", service_id: null, allowance_count: 1, reset_period: "membership_term", carry_forward: false, restore_on_timely_cancel: true, restore_on_failed_payment: true, member_discount_bps: 0, is_active: true },
    ],
  };
  return createInMemoryCareBookingStore({ ...base, ...over });
}

const slot = (startIso, mins = 30) => ({
  slotStartAt: startIso,
  slotEndAt: new Date(new Date(startIso).getTime() + mins * 60_000).toISOString(),
});

let seq = 0;
const reserve = (store, o = {}) =>
  store.reserveSlot({
    idempotencyKey: `idem-key-${++seq}`,
    bookingRef: `REF-${seq}-XYZ`,
    userId: "user-m",
    clinicianId: "clin-1",
    serviceId: "svc-b",
    now: NOW,
    ...slot("2026-12-14T05:00:00.000Z"),
    ...o,
  });

describe("Phase 10 hardening [in-memory domain tests — not live PostgreSQL]", () => {
  describe("server-authoritative pricing", () => {
    it("ignores browser-claimed membership/prices and computes from trusted assignment", async () => {
      const store = makeStore();
      const b = await reserve(store, {
        userId: "user-free",
        isActiveMember: true,
        appliedBaseFeePaise: 1,
        payablePaise: 1,
        discountPaise: 149999,
      });
      assert.equal(b.payable_paise, 150000);
      assert.equal(b.discount_paise, 0);
      assert.equal(b.currency, "INR");
    });

    it("applies member fee and benefit-rule discount for a genuinely active member", async () => {
      const store = makeStore({
        benefitRules: [
          { id: "d1", plan_id: "plan-p", category_id: "cat-1", member_discount_bps: 1000, is_active: true, allowance_count: 0 },
        ],
      });
      const b = await reserve(store, { taxRateBps: 1800 });
      assert.equal(b.applied_base_fee_paise, 120000);
      assert.equal(b.discount_paise, 12000);
      assert.equal(b.tax_paise, 19440);
      assert.equal(b.payable_paise, 108000 + 19440);
    });

    it("rejects stale/manipulated quotes, snapshot mismatch and currency mismatch", async () => {
      const store = makeStore();
      await assert.rejects(
        () => reserve(store, { userId: "u1", expectedPayablePaise: 100 }),
        /stale_or_manipulated_pricing_rejected/
      );
      await assert.rejects(
        () => reserve(store, { userId: "u1", clientPricingSnapshot: { discount_paise: 120000 } }),
        /pricing_snapshot_mismatch/
      );
      await assert.rejects(
        () => reserve(store, { userId: "u1", expectedCurrency: "USD" }),
        /currency_mismatch/
      );
    });

    it("rejects clinician/service/assignment currency disagreement", () => {
      assert.throws(
        () =>
          calculateAuthoritativeConsultationPricing({
            clinician: { currency: "INR" },
            service: { id: "s", currency: "INR" },
            assignment: { is_active: true, currency: "USD", standard_fee_paise: 10, member_fee_paise: 5 },
          }),
        /service_assignment_currency_mismatch/
      );
    });
  });

  describe("multiple memberships", () => {
    it("selects deterministically and honours the benefit rule plan", () => {
      const list = [
        mem("m-expired", PLAN_P, "2026-01-02T00:00:00.000Z"),
        mem("m-p", PLAN_P, "2027-06-01T00:00:00.000Z"),
        mem("m-q", PLAN_Q, "2027-11-01T00:00:00.000Z"),
        mem("m-revoked", PLAN_P, "2028-01-01T00:00:00.000Z", { revoked_at: "2026-02-01T00:00:00.000Z" }),
      ];
      const now = new Date(NOW);
      assert.equal(selectDeterministicActiveMembership(list, { now }).id, "m-q");
      assert.equal(selectDeterministicActiveMembership([...list].reverse(), { now }).id, "m-q");
      assert.equal(selectDeterministicActiveMembership(list, { now, requiredPlanId: "plan-p" }).id, "m-p");
      assert.equal(selectDeterministicActiveMembership([list[0], list[3]], { now }), null);
    });
  });

  describe("credit lifecycle", () => {
    const redeemArgs = (bookingId, key, extra = {}) => ({
      userId: "user-m", bookingId, ruleId: "rule-1",
      explicitConsumerChoice: true, idempotencyKey: key, now: NOW, ...extra,
    });

    it("allows only one concurrent redemption of a single credit across different bookings", async () => {
      const store = makeStore();
      const b1 = await reserve(store, slot("2026-12-14T05:00:00.000Z"));
      const b2 = await reserve(store, slot("2026-12-14T06:00:00.000Z"));
      const res = await Promise.allSettled([
        store.redeemCredit(redeemArgs(b1.id, "redeem-key-aaaa")),
        store.redeemCredit(redeemArgs(b2.id, "redeem-key-bbbb")),
      ]);
      assert.equal(res.filter((r) => r.status === "fulfilled").length, 1);
      assert.match(res.find((r) => r.status === "rejected").reason.message, /insufficient_consultation_credits/);
      const redemptions = store.getCreditLedger().filter((r) => r.entry_type === "redemption");
      assert.equal(redemptions.length, 1);
      assert.equal(store.getCreditLedger().filter((r) => r.entry_type === "allocation").length, 1);
    });

    it("blocks double redemption on one booking even with different idempotency keys, concurrently", async () => {
      const store = makeStore({
        benefitRules: [{ id: "rule-1", plan_id: "plan-p", category_id: "cat-1", allowance_count: 5, reset_period: "membership_term", is_active: true, restore_on_timely_cancel: true }],
      });
      const b = await reserve(store);
      const res = await Promise.allSettled([
        store.redeemCredit(redeemArgs(b.id, "redeem-key-1111")),
        store.redeemCredit(redeemArgs(b.id, "redeem-key-2222")),
        store.redeemCredit(redeemArgs(b.id, "redeem-key-3333")),
      ]);
      assert.equal(res.filter((r) => r.status === "fulfilled").length, 1);
      assert.equal(store.getCreditLedger().filter((r) => r.entry_type === "redemption").length, 1);
    });

    it("rolls back ledger, booking and settlement when the transaction aborts", async () => {
      const store = makeStore();
      const b = await reserve(store);
      const before = store.getBooking(b.id);
      await assert.rejects(
        () => store.redeemCredit(redeemArgs(b.id, "redeem-key-fail", { simulateFailureAfterLedgerWrite: true })),
        /simulated_db_transaction_abort/
      );
      assert.deepEqual(store.getCreditLedger(), []);
      assert.deepEqual(store.getBooking(b.id), before);
      assert.equal(store.getSettlements().length, 0);
      // credit still redeemable afterwards
      const ok = await store.redeemCredit(redeemArgs(b.id, "redeem-key-ok-1"));
      assert.equal(ok.credits_delta, -1);
    });

    it("restores only on eligible cancellation, never twice, never beyond the redemption", async () => {
      const store = makeStore();
      const b = await reserve(store);
      await store.redeemCredit(redeemArgs(b.id, "redeem-key-r1"));

      // confirmed booking: no restoration of any kind while it is live
      for (const reason of ["timely_cancellation", "failed_payment", "expired_reservation", "admin_override"]) {
        await assert.rejects(
          () => store.restoreCredit({ bookingId: b.id, restoreReason: reason, idempotencyKey: `restore-${reason}`, now: NOW }),
          /credit_restore_requires/
        );
      }

      await store.cancelBooking({ bookingId: b.id, now: "2026-12-11T08:00:00.000Z" });
      const again = await store.restoreCredit({ bookingId: b.id, restoreReason: "admin_override", idempotencyKey: "restore-again-1", now: NOW });
      const restorations = store.getCreditLedger().filter((r) => r.entry_type === "restoration");
      assert.equal(restorations.length, 1);
      assert.equal(again.id, restorations[0].id);
      const balance = store.getCreditLedger().reduce((s, r) => s + r.credits_delta, 0);
      assert.equal(balance, 1);
    });

    it("does not restore for late (inside window) consumer cancellation", async () => {
      const store = makeStore();
      const b = await reserve(store);
      await store.redeemCredit(redeemArgs(b.id, "redeem-key-late"));
      await store.cancelBooking({ bookingId: b.id, now: "2026-12-14T03:00:00.000Z" });
      assert.equal(store.getCreditLedger().filter((r) => r.entry_type === "restoration").length, 0);
    });

    it("restores for clinician cancellation even inside the window", async () => {
      const store = makeStore();
      const b = await reserve(store);
      await store.redeemCredit(redeemArgs(b.id, "redeem-key-clin"));
      await store.cancelBooking({ bookingId: b.id, actorType: "clinician", now: "2026-12-14T03:00:00.000Z" });
      assert.equal(store.getCreditLedger().filter((r) => r.entry_type === "restoration").length, 1);
    });

    it("restores credit when a held reservation expires, exactly once", async () => {
      const store = makeStore();
      const b = await reserve(store);
      await store.redeemCredit(redeemArgs(b.id, "redeem-key-exp", { confirmZeroPayableBooking: false }));
      assert.equal(store.releaseExpiredReservations({ now: "2026-12-10T08:30:00.000Z" }), 1);
      assert.equal(store.releaseExpiredReservations({ now: "2026-12-10T09:30:00.000Z" }), 0);
      assert.equal(store.getBooking(b.id).status, "expired");
      assert.equal(store.getCreditLedger().filter((r) => r.entry_type === "restoration").length, 1);
    });
  });

  describe("availability, buffers, DST", () => {
    it("enforces buffers symmetrically (buffered-first and unbuffered-first)", async () => {
      const s1 = makeStore();
      await reserve(s1, { serviceId: "svc-a", ...slot("2026-12-14T05:00:00.000Z") });
      await assert.rejects(
        () => reserve(s1, { userId: "u2", serviceId: "svc-b", ...slot("2026-12-14T05:30:00.000Z") }),
        /slot_conflicts_with_clinician_buffer/
      );
      await assert.rejects(
        () => reserve(s1, { userId: "u2", serviceId: "svc-b", ...slot("2026-12-14T04:30:00.000Z") }),
        /slot_conflicts_with_clinician_buffer/
      );
      // a 15-minute gap on either side is allowed
      await reserve(s1, { userId: "u2", serviceId: "svc-b", ...slot("2026-12-14T05:45:00.000Z") });

      const s2 = makeStore();
      await reserve(s2, { serviceId: "svc-b", ...slot("2026-12-14T05:00:00.000Z") });
      await assert.rejects(
        () => reserve(s2, { userId: "u2", serviceId: "svc-a", ...slot("2026-12-14T05:30:00.000Z") }),
        /slot_conflicts_with_clinician_buffer/
      );
    });

    it("rejects duplicate / overlapping active availability rules and malformed breaks", () => {
      const r = (id, s, e, extra = {}) => ({ id, clinician_id: "c", day_of_week: 1, consultation_mode: "online", start_time: s, end_time: e, is_active: true, ...extra });
      assert.throws(() => validateClinicianAvailabilityRuleset([r("1", "09:00", "12:00"), r("2", "09:00", "12:00")]), /no_overlap_excl/);
      assert.throws(() => validateClinicianAvailabilityRuleset([r("1", "09:00", "12:00"), r("2", "11:00", "14:00")]), /no_overlap_excl/);
      assert.doesNotThrow(() => validateClinicianAvailabilityRuleset([r("1", "09:00", "12:00"), r("2", "12:00", "14:00")]));
      assert.doesNotThrow(() => validateClinicianAvailabilityRuleset([r("1", "09:00", "12:00"), r("2", "09:00", "12:00", { is_active: false })]));
      assert.throws(() => validateClinicianAvailabilityRuleset([r("1", "09:00", "12:00", { break_ranges: [{ start: "13:00", end: "14:00" }] })]), /outside_availability_window/);
      assert.throws(() => validateClinicianAvailabilityRuleset([r("1", "09:00", "17:00", { break_ranges: [{ start: "12:00", end: "13:00" }, { start: "12:30", end: "13:30" }] })]), /overlapping_break_ranges/);
      assert.throws(() => validateClinicianAvailabilityRuleset([r("1", "09:00", "17:00", { consultation_mode: "in_person" })]), /in_person_clinic_check/);
    });

    it("honours breaks, blocked slots and clinic association", async () => {
      const store = makeStore({
        availabilityRules: [
          { id: "r1", clinician_id: "clin-1", day_of_week: 1, consultation_mode: "online", start_time: "10:00:00", end_time: "17:00:00", break_ranges: [{ start: "13:00", end: "14:00" }], is_active: true },
        ],
        blockedSlots: [{ clinician_id: "clin-1", starts_at: "2026-12-14T09:00:00.000Z", ends_at: "2026-12-14T10:00:00.000Z" }],
      });
      // 13:00-13:30 IST (07:30Z) is a break
      await assert.rejects(() => reserve(store, slot("2026-12-14T07:30:00.000Z")), /slot_outside_clinician_availability/);
      // 14:30 IST (09:00Z) is blocked
      await assert.rejects(() => reserve(store, slot("2026-12-14T09:00:00.000Z")), /slot_blocked_by_clinician/);
      // before opening
      await assert.rejects(() => reserve(store, slot("2026-12-14T03:00:00.000Z")), /slot_outside_clinician_availability/);
      await reserve(store, slot("2026-12-14T05:00:00.000Z"));
      // in-person without association
      await assert.rejects(
        () => reserve(store, { consultationMode: "in_person", careClinicId: "clinic-x", ...slot("2026-12-14T06:00:00.000Z") }),
        /in_person_mode_not_supported|care_clinic_not_available/
      );
    });

    it("evaluates schedules in the clinician timezone across the US DST boundary", async () => {
      const store = makeStore({
        clinicians: [{ id: "clin-1", verification_status: "verified", is_published: true, supports_online: true, scheduling_timezone: "America/New_York", currency: "INR" }],
        services: [{ id: "svc-b", category_id: "cat-1", duration_minutes: 60, supports_online: true, min_notice_hours: 0, buffer_minutes: 0, status: "active", currency: "INR" }],
        assignments: [{ id: "as-b", clinician_id: "clin-1", service_id: "svc-b", standard_fee_paise: 1000, member_fee_paise: 1000, duration_minutes: 60, supports_online: true, is_active: true, currency: "INR", min_notice_hours: 0 }],
        availabilityRules: [
          { id: "mon", clinician_id: "clin-1", day_of_week: 1, consultation_mode: "online", start_time: "09:00:00", end_time: "17:00:00", min_notice_hours: 0, is_active: true },
          { id: "sun", clinician_id: "clin-1", day_of_week: 0, consultation_mode: "online", start_time: "00:00:00", end_time: "23:00:00", min_notice_hours: 0, is_active: true },
        ],
        memberships: [],
        benefitRules: [],
      });
      const now = "2026-03-01T00:00:00.000Z";
      const go = (start, o = {}) => reserve(store, { serviceId: "svc-b", now, ...slot(start, 60), ...o });

      // 09:00 local is 14:00Z in EST (Mar 2) and 13:00Z in EDT (Mar 9)
      await go("2026-03-02T14:00:00.000Z");
      await go("2026-03-09T13:00:00.000Z");
      // the same UTC hours are outside availability on the other side of the boundary
      await assert.rejects(() => go("2026-03-02T13:00:00.000Z", { userId: "u2" }), /slot_outside_clinician_availability/);
      await assert.rejects(() => go("2026-03-09T12:00:00.000Z", { userId: "u2" }), /slot_outside_clinician_availability/);
      // 06:30Z-07:30Z on spring-forward day spans 01:30 EST -> 03:30 EDT
      await assert.rejects(() => go("2026-03-08T06:30:00.000Z", { userId: "u3" }), /slot_straddles_dst_transition/);
    });

    it("rejects invalid IANA timezones", async () => {
      const store = makeStore();
      for (const tz of ["+05:30", "UTC+5", "IST", "Mars/Olympus"]) {
        await assert.rejects(() => reserve(store, { consumerTimezone: tz }), /iana_timezone/);
      }
    });

    it("releases an expired slot so another consumer can book it", async () => {
      const store = makeStore();
      const first = await reserve(store, { userId: "u1" });
      await assert.rejects(() => reserve(store, { userId: "u2", now: "2026-12-10T08:05:00.000Z" }), /exclusion_violation/);
      const second = await reserve(store, { userId: "u2", now: "2026-12-10T08:20:00.000Z" });
      assert.equal(store.getBooking(first.id).status, "expired");
      assert.equal(second.status, "pending_payment");
    });
  });

  describe("payments, webhooks and refunds", () => {
    const KEY = "rzp_test_secret_value_123";
    const WH = "whsec_test_secret_value_123";
    const sign = (secret, body) => crypto.createHmac("sha256", secret).update(body).digest("hex");

    async function paidSetup() {
      const store = makeStore({ memberships: [] });
      const b = await reserve(store, { userId: "user-pay" });
      const p = store.createPaymentOrder({ bookingId: b.id, userId: "user-pay", razorpayOrderId: "order_1", idempotencyKey: "pay-idem-0001", amountPaise: 150000, currency: "INR" });
      return { store, b, p };
    }
    const event = (b, over = {}) => {
      const body = JSON.stringify({
        event: "payment.captured",
        payload: { payment: { entity: { id: "pay_1", order_id: "order_1", amount: 150000, currency: "INR", notes: { booking_id: b.id, user_id: "user-pay" }, ...over } } },
      });
      return { rawBody: body, signature: sign(WH, body), webhookSecret: WH };
    };

    it("never confirms from a browser callback alone", async () => {
      const { store, b } = await paidSetup();
      const sig = sign(KEY, "order_1|pay_1");
      const gw = { id: "pay_1", order_id: "order_1", status: "captured", amount: 150000, currency: "INR" };
      const base = { bookingId: b.id, authenticatedUserId: "user-pay", razorpayOrderId: "order_1", razorpayPaymentId: "pay_1", keySecret: KEY, gatewayFetchedPayment: gw };

      assert.throws(() => store.verifyCheckoutAndConfirmPayment({ ...base, razorpaySignature: "bad" }), /invalid_razorpay_checkout_signature/);
      assert.throws(() => store.verifyCheckoutAndConfirmPayment({ ...base, razorpaySignature: sig, gatewayFetchedPayment: { ...gw, status: "authorized" } }), /payment_not_captured_on_gateway/);
      assert.throws(() => store.verifyCheckoutAndConfirmPayment({ ...base, razorpaySignature: sig, gatewayFetchedPayment: { ...gw, order_id: "order_other" } }), /gateway_payment_order_association_mismatch/);
      assert.throws(() => store.verifyCheckoutAndConfirmPayment({ ...base, razorpaySignature: sig, authenticatedUserId: "intruder" }), /booking_ownership_mismatch/);
      assert.throws(() => store.verifyCheckoutAndConfirmPayment({ ...base, razorpaySignature: sig, gatewayFetchedPayment: { ...gw, amount: 100 } }), /payment_amount_or_currency_mismatch/);
      assert.throws(() => store.verifyCheckoutAndConfirmPayment({ ...base, razorpaySignature: sig, gatewayFetchedPayment: { ...gw, currency: "USD" } }), /payment_amount_or_currency_mismatch/);
      assert.equal(store.getBooking(b.id).status, "pending_payment");

      const ok = store.verifyCheckoutAndConfirmPayment({ ...base, razorpaySignature: sig });
      assert.equal(ok.status, "confirmed");
    });

    it("rejects payment orders that disagree with the booking amount/currency", async () => {
      const store = makeStore({ memberships: [] });
      const b = await reserve(store, { userId: "user-pay" });
      assert.throws(() => store.createPaymentOrder({ bookingId: b.id, userId: "user-pay", razorpayOrderId: "o2", idempotencyKey: "pay-idem-0002", amountPaise: 1 }), /payment_order_amount_mismatch/);
      assert.throws(() => store.createPaymentOrder({ bookingId: b.id, userId: "user-pay", razorpayOrderId: "o2", idempotencyKey: "pay-idem-0002", currency: "USD" }), /payment_order_currency_mismatch/);
      assert.throws(() => store.createPaymentOrder({ bookingId: b.id, userId: "intruder", razorpayOrderId: "o2", idempotencyKey: "pay-idem-0002" }), /booking_ownership_mismatch/);
    });

    it("processes duplicate webhook deliveries idempotently with a single settlement", async () => {
      const { store, b } = await paidSetup();
      const ev = event(b);
      const first = store.processVerifiedConsultationWebhook({ providerEventId: "evt_1", ...ev });
      const dup = store.processVerifiedConsultationWebhook({ providerEventId: "evt_1", ...ev });
      const replayNewId = store.processVerifiedConsultationWebhook({ providerEventId: "evt_2", ...ev });
      assert.equal(first.deduplicated, false);
      assert.equal(dup.deduplicated, true);
      assert.equal(replayNewId.booking.status, "confirmed");
      assert.equal(store.getSettlements().length, 1);
      assert.equal(store.getBooking(b.id).payment_status, "paid");
    });

    it("rejects bad signatures, wrong amount, wrong currency and different payment id on same order", async () => {
      const { store, b } = await paidSetup();
      assert.throws(() => store.processVerifiedConsultationWebhook({ providerEventId: "evt_x", ...event(b), signature: "00" }), /invalid_razorpay_webhook_signature/);
      assert.throws(() => store.processVerifiedConsultationWebhook({ providerEventId: "evt_y", ...event(b, { amount: 1 }) }), /payment_amount_or_currency_mismatch/);
      assert.throws(() => store.processVerifiedConsultationWebhook({ providerEventId: "evt_z", ...event(b, { currency: "USD" }) }), /payment_amount_or_currency_mismatch/);
      assert.throws(() => store.processVerifiedConsultationWebhook({ providerEventId: "evt_o", ...event(b, { order_id: "order_zzz" }) }), /payment_order_record_not_found/);
      assert.equal(store.getBooking(b.id).status, "pending_payment");
      store.processVerifiedConsultationWebhook({ providerEventId: "evt_ok", ...event(b) });
      assert.throws(() => store.processVerifiedConsultationWebhook({ providerEventId: "evt_dup", ...event(b, { id: "pay_other" }) }), /duplicate_payment_capture_conflict/);
      assert.equal(store.getSettlements().length, 1);
    });

    it("handles failed payments without inconsistent state and never downgrades paid bookings", async () => {
      const { store, b } = await paidSetup();
      const failBody = JSON.stringify({ event: "payment.failed", payload: { payment: { entity: { id: "pay_f", order_id: "order_1", amount: 150000, currency: "INR", notes: { booking_id: b.id, user_id: "user-pay" } } } } });
      const failed = store.processVerifiedConsultationWebhook({ providerEventId: "evt_f", rawBody: failBody, signature: sign(WH, failBody), webhookSecret: WH });
      assert.equal(failed.booking.payment_status, "failed");
      assert.equal(failed.booking.status, "pending_payment");

      // Razorpay retry on same order succeeds afterwards
      store.processVerifiedConsultationWebhook({ providerEventId: "evt_c", ...event(b) });
      assert.equal(store.getBooking(b.id).status, "confirmed");

      // out-of-order late failure must not downgrade
      store.processVerifiedConsultationWebhook({ providerEventId: "evt_f2", rawBody: failBody, signature: sign(WH, failBody), webhookSecret: WH });
      assert.equal(store.getBooking(b.id).status, "confirmed");
      assert.equal(store.getBooking(b.id).payment_status, "paid");
    });

    it("records refunds idempotently, bounded by the captured amount, updating settlement once", async () => {
      const { store, b, p } = await paidSetup();
      store.processVerifiedConsultationWebhook({ providerEventId: "evt_c", ...event(b) });
      await store.cancelBooking({ bookingId: b.id, now: "2026-12-11T08:00:00.000Z" });

      const r1 = store.recordRefund({ bookingId: b.id, paymentId: p.id, idempotencyKey: "refund-key-0001", razorpayRefundId: "rfnd_1", amountPaise: 50000 });
      const r1b = store.recordRefund({ bookingId: b.id, paymentId: p.id, idempotencyKey: "refund-key-0001", razorpayRefundId: "rfnd_1", amountPaise: 50000 });
      assert.equal(r1b.id, r1.id);
      assert.equal(store.getRefunds().length, 1);
      assert.equal(store.getBooking(b.id).payment_status, "partially_refunded");
      assert.equal(store.getSettlements()[0].refund_paise, 50000);

      assert.throws(() => store.recordRefund({ bookingId: b.id, paymentId: p.id, idempotencyKey: "refund-key-0002", amountPaise: 100001 }), /refund_exceeds_captured_amount/);
      assert.throws(() => store.recordRefund({ bookingId: b.id, paymentId: p.id, idempotencyKey: "refund-key-0001", razorpayRefundId: "rfnd_1", amountPaise: 60000 }), /refund_idempotency_conflict/);
      assert.throws(() => store.recordRefund({ bookingId: b.id, paymentId: p.id, idempotencyKey: "refund-key-0003", amountPaise: 10, currency: "USD" }), /refund_currency_mismatch/);

      store.recordRefund({ bookingId: b.id, paymentId: p.id, idempotencyKey: "refund-key-0004", amountPaise: 100000 });
      assert.equal(store.getBooking(b.id).payment_status, "refunded");
      assert.equal(store.getSettlements()[0].settlement_status, "cancelled");
      assert.equal(store.getSettlements()[0].net_payable_paise, 0);
    });

    it("refuses refunds on uncaptured payments", async () => {
      const { store, b, p } = await paidSetup();
      assert.throws(() => store.recordRefund({ bookingId: b.id, paymentId: p.id, idempotencyKey: "refund-key-0009", amountPaise: 10 }), /cannot_refund_uncaptured_payment/);
    });
  });

  describe("clinician/consumer access and record sharing", () => {
    it("isolates clinician sessions from consumer cookies and onboarding", async () => {
      assert.notEqual(CLINICIAN_ACCESS_COOKIE, CONSUMER_ACCESS_COOKIE);
      assert.notEqual(CLINICIAN_REFRESH_COOKIE, CONSUMER_REFRESH_COOKIE);
      let verified = false;
      const verifySupabaseJwt = async () => { verified = true; return { id: "auth-1" }; };
      const lookup = async () => ({ clinician_id: "clin-1", account_status: "active", verification_status: "verified" });

      const viaConsumer = await resolveIsolatedClinicianSession({ cookies: { [CONSUMER_ACCESS_COOKIE]: "consumer-jwt" }, verifySupabaseJwt, lookupClinicianByAuthUserId: lookup });
      assert.equal(viaConsumer.authenticated, false);
      assert.equal(verified, false, "consumer JWT must never be verified as clinician");
      assert.equal(viaConsumer.bypassConsumerOnboarding, true);

      const ok = await resolveIsolatedClinicianSession({ cookies: { [CLINICIAN_ACCESS_COOKIE]: "jwt" }, verifySupabaseJwt, lookupClinicianByAuthUserId: lookup });
      assert.equal(ok.authenticated, true);
      assert.equal(ok.clinicianId, "clin-1");

      for (const rec of [
        { clinician_id: "c", account_status: "suspended", verification_status: "verified" },
        { clinician_id: "c", account_status: "active", verification_status: "pending_verification" },
        null,
      ]) {
        const r = await resolveIsolatedClinicianSession({ cookies: { [CLINICIAN_ACCESS_COOKIE]: "jwt" }, verifySupabaseJwt, lookupClinicianByAuthUserId: async () => rec });
        assert.equal(r.authenticated, false);
      }
    });

    it("issues only short-lived, booking-specific document access", () => {
      const booking = { id: "b1", user_id: "u1", clinician_id: "c1", status: "confirmed", consent_shared_records: true };
      const doc = { id: "d1", user_id: "u1", storage_bucket: "consumer-health-docs", storage_object_path: "u1/x.pdf" };
      const links = [{ booking_id: "b1", document_id: "d1", shared_by_user_id: "u1" }];
      const base = { verifiedClinicianId: "c1", booking, document: doc, sharedDocumentLinks: links, now: NOW };

      const grant = authorizeClinicianSharedDocumentAccess(base);
      assert.equal(grant.approved_ttl_seconds, 120);
      assert.equal(new Date(grant.expires_at).getTime() - new Date(NOW).getTime(), 120_000);

      assert.throws(() => authorizeClinicianSharedDocumentAccess({ ...base, requestedTtlSeconds: 301 }), /ttl_exceeds/);
      assert.throws(() => authorizeClinicianSharedDocumentAccess({ ...base, requestedTtlSeconds: 0 }), /ttl_exceeds/);
      assert.throws(() => authorizeClinicianSharedDocumentAccess({ ...base, verifiedClinicianId: "c2" }), /not_assigned/);
      assert.throws(() => authorizeClinicianSharedDocumentAccess({ ...base, booking: { ...booking, consent_shared_records: false } }), /consent_missing/);
      assert.throws(() => authorizeClinicianSharedDocumentAccess({ ...base, booking: { ...booking, status: "pending_payment" } }), /confirmed_clinical_state/);
      assert.throws(() => authorizeClinicianSharedDocumentAccess({ ...base, sharedDocumentLinks: [] }), /not_shared_for_this_booking/);
      assert.throws(() => authorizeClinicianSharedDocumentAccess({ ...base, sharedDocumentLinks: [{ ...links[0], booking_id: "b-other" }] }), /not_shared_for_this_booking/);
    });

    it("keeps blocked slots, ledgers and notes private", () => {
      const probe = (actorRole, resourceType, resource, extra = {}) =>
        evaluateCareAccessBoundary({ actorRole, resourceType, resource, ...extra }).allowed;
      assert.equal(probe("anon", "clinician_blocked_slots", { clinician_id: "c1" }), false);
      assert.equal(probe("consumer", "clinician_blocked_slots", { clinician_id: "c1" }, { actorUserId: "u" }), false);
      assert.equal(probe("clinician", "clinician_blocked_slots", { clinician_id: "c1" }, { verifiedClinicianId: "c1" }), true);
      assert.equal(probe("clinician", "clinician_blocked_slots", { clinician_id: "c1" }, { verifiedClinicianId: "c2" }), false);
      assert.equal(probe("consumer", "membership_consultation_credit_ledger", { user_id: "u" }, { actorUserId: "u", action: "UPDATE" }), false);
    });
  });

  describe("static SQL security audit [file inspection — not live PostgreSQL]", () => {
    const fnHeaders = [...sql.matchAll(/CREATE OR REPLACE FUNCTION public\.(\w+)\s*\(([\s\S]*?)\$\$/g)].map((m) => ({
      name: m[1],
      header: m[0],
    }));

    it("pins search_path on every SECURITY DEFINER function and revokes PUBLIC execute", () => {
      const definers = fnHeaders.filter((f) => /SECURITY DEFINER/.test(f.header));
      assert.ok(definers.length >= 12);
      for (const f of definers) {
        assert.match(f.header, /SET search_path = ''/, `${f.name} must pin search_path`);
        assert.match(
          sql,
          new RegExp(`REVOKE ALL ON FUNCTION public\\.${f.name}\\([^)]*\\)\\s+FROM PUBLIC`),
          `${f.name} must revoke PUBLIC execute`
        );
      }
    });

    it("grants EXECUTE to anon/authenticated only for current_verified_clinician_id", () => {
      const grants = [...sql.matchAll(/GRANT EXECUTE ON FUNCTION public\.(\w+)[\s\S]*?;/g)];
      for (const g of grants) {
        if (/\b(anon|authenticated)\b/.test(g[0])) {
          assert.equal(g[1], "current_verified_clinician_id");
        }
      }
    });

    it("does not expose blocked-slot notes to anon or consumers", () => {
      assert.doesNotMatch(sql, /GRANT SELECT ON[^;]*clinician_blocked_slots[^;]*TO anon/);
      assert.doesNotMatch(sql, /CREATE POLICY "Public view blocked slots/);
      assert.match(sql, /DROP POLICY IF EXISTS "Public view blocked slots of published clinicians"/);
    });

    it("computes pricing server-side: reserve function takes no client price/discount/tax amounts", () => {
      const m = sql.match(/FUNCTION public\.reserve_consultation_slot\(([\s\S]*?)\)\s*RETURNS/);
      assert.ok(m);
      for (const forbidden of ["p_applied_base_fee_paise", "p_discount_paise", "p_tax_paise", "p_payable_paise"]) {
        assert.ok(!m[1].includes(forbidden), `${forbidden} must not be a client input`);
      }
      assert.match(sql, /stale_or_manipulated_pricing_rejected/);
      assert.match(sql, /pricing_snapshot_mismatch/);
      assert.match(sql, /service_assignment_currency_mismatch/);
    });

    it("serialises credit mutations per user and restores only on inactive bookings", () => {
      assert.match(sql, /pg_advisory_xact_lock[\s\S]*sora_care_credit/);
      assert.match(sql, /duplicate_credit_redemption_for_booking/);
      assert.match(sql, /restoration_cannot_exceed_original_redemption/);
      assert.match(sql, /credit_restore_requires_inactive_booking/);
      assert.match(sql, /resolve_active_user_membership/);
    });

    it("preserves symmetric buffers, immutable availability exclusion, and definition-level post-DDL verification", () => {
      assert.match(sql, /GREATEST\(cb\.booked_buffer_minutes, v_buffer_minutes\) > 0/);
      assert.match(sql, /clinician_availability_rules_no_overlap_excl/);
      assert.match(sql, /int4range\(start_second_of_day, end_second_of_day, '\[\)'\)/);
      assert.doesNotMatch(sql, /tsrange\(\s*DATE\s+'2000-01-01'\s*\+\s*start_time/i);
      assert.match(sql, /consultation_bookings_no_overlap_excl/);
      assert.match(sql, /SECTION I: POST-DDL COMPATIBILITY/);
      assert.match(sql, /pg_get_constraintdef\(c\.oid\)/);
      assert.match(sql, /Incompatible pre-existing constraint definition/);
    });

    it("has idempotent failed-payment, cancellation, refund and document-authorization RPCs", () => {
      for (const fn of [
        "record_failed_consultation_payment",
        "cancel_consultation_booking",
        "record_consultation_refund",
        "authorize_clinician_shared_document_access",
      ]) {
        assert.match(sql, new RegExp(`FUNCTION public\\.${fn}\\(`));
      }
      assert.match(sql, /refund_exceeds_captured_amount/);
      assert.match(sql, /signed_document_ttl_exceeds_security_bounds/);
      assert.match(sql, /duplicate_payment_capture_conflict/);
    });
  });
});
