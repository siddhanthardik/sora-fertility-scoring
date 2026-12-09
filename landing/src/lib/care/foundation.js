import {
  verifyRazorpayCheckoutSignature,
  verifyRazorpayWebhookSignature,
} from "../commerce/security.js";
import {
  CONSUMER_ACCESS_COOKIE,
  CONSUMER_REFRESH_COOKIE,
} from "../consumer-auth.js";
import { evaluateMembershipAccess } from "../membership/service.js";

/**
 * Phase 10: SORA Care Booking & Clinician Network — Hardened Domain & Security Foundation
 *
 * Pure server-side domain rules mirroring `supabase/phase10_care_booking_network.sql`.
 * PostgreSQL remains the final transactional and RLS authority in production;
 * these functions enforce defense-in-depth server-authoritative pricing, symmetric buffers,
 * DST/IANA timezone boundaries, multi-membership credit serialization, Razorpay signature/webhook
 * verification, short-lived booking-specific document authorization, and clinician session isolation.
 */

export const CLINICIAN_ACCESS_COOKIE = "sora_clinician_at";
export const CLINICIAN_REFRESH_COOKIE = "sora_clinician_rt";
export const MAX_CLINICIAN_DOC_SIGNED_URL_TTL_SECONDS = 300;
export const DEFAULT_CLINICIAN_DOC_SIGNED_URL_TTL_SECONDS = 120;

export const BOOKING_STATUSES = Object.freeze([
  "reserved",
  "pending_payment",
  "confirmed",
  "expired",
  "cancelled",
  "completed",
]);

export const ACTIVE_SLOT_HOLDING_STATUSES = Object.freeze([
  "reserved",
  "pending_payment",
  "confirmed",
]);

export const TERMINAL_BOOKING_STATUSES = Object.freeze([
  "expired",
  "cancelled",
  "completed",
]);

export const ALLOWED_BOOKING_TRANSITIONS = Object.freeze({
  reserved: Object.freeze(["pending_payment", "confirmed", "expired", "cancelled"]),
  pending_payment: Object.freeze(["confirmed", "expired", "cancelled"]),
  confirmed: Object.freeze(["completed", "cancelled"]),
  expired: Object.freeze([]),
  cancelled: Object.freeze([]),
  completed: Object.freeze([]),
});

export const PUBLIC_CLINICIAN_PROFILE_FIELDS = Object.freeze([
  "id",
  "slug",
  "display_name",
  "designation",
  "qualifications",
  "registration_council",
  "years_experience",
  "primary_category_id",
  "specialisations",
  "expertise_areas",
  "languages",
  "bio",
  "photo_url",
  "city",
  "state",
  "supports_online",
  "supports_in_person",
  "default_duration_minutes",
  "standard_fee_paise",
  "member_fee_paise",
  "currency",
  "scheduling_timezone",
  "verification_status",
  "is_published",
]);

export const FORBIDDEN_PUBLIC_CLINICIAN_FIELDS = Object.freeze([
  "private_email",
  "email",
  "private_phone",
  "phone",
  "mobile",
  "password",
  "password_hash",
  "auth_user_id",
  "onboarding_notes",
  "profile_update_request",
  "verification_documents",
  "review_notes",
  "payout_reference",
  "clinical_observations",
]);

/**
 * Validates that a monetary amount is a safe non-negative integer in minor units (paise).
 */
export function assertIntegerPaise(value, fieldName = "amount_paise", { allowZero = true } = {}) {
  if (typeof value !== "number" || !Number.isInteger(value) || !Number.isSafeInteger(value)) {
    throw new TypeError(`${fieldName} must be an integer in paise.`);
  }
  if (allowZero ? value < 0 : value <= 0) {
    throw new RangeError(
      `${fieldName} must be ${allowZero ? "a non-negative" : "a positive"} integer in paise.`
    );
  }
  return value;
}

export function assertIsoCurrencyCode(currency, fieldName = "currency") {
  if (typeof currency !== "string" || !/^[A-Z]{3}$/.test(currency.trim().toUpperCase())) {
    throw new TypeError(`${fieldName} must be a 3-letter ISO currency code.`);
  }
  return currency.trim().toUpperCase();
}

/**
 * Validates an IANA timezone identifier (rejects raw numeric/POSIX offsets and legacy 3-letter abbreviations).
 */
export function assertValidIanaTimezone(timezone, fieldName = "timezone") {
  if (typeof timezone !== "string" || !timezone.trim()) {
    throw new Error(`invalid_iana_timezone:${fieldName}`);
  }
  const clean = timezone.trim();
  if (
    /^[+-]/.test(clean) ||
    /^(UTC|GMT)[+-]/i.test(clean) ||
    /^POSIX\//i.test(clean) ||
    (clean !== "UTC" && !clean.includes("/"))
  ) {
    throw new Error(`invalid_iana_timezone:${clean}`);
  }

  try {
    new Intl.DateTimeFormat("en-US", { timeZone: clean }).format(new Date(0));
  } catch {
    throw new Error(`unknown_iana_timezone:${clean}`);
  }
  return clean;
}

/**
 * Deterministically selects the best genuinely active, non-expired, non-revoked membership
 * when a user holds multiple historical or concurrent `user_memberships` rows.
 */
export function selectDeterministicActiveMembership(
  membershipsForUser = [],
  { requiredPlanId = null, now = new Date() } = {}
) {
  const nowDate = now instanceof Date ? now : new Date(now);
  const list = Array.isArray(membershipsForUser) ? membershipsForUser : [];

  const valid = list.filter((m) => {
    if (!m || typeof m !== "object") return false;
    if (requiredPlanId && m.plan_id !== requiredPlanId) return false;
    const plan = m.membership_plans || null;
    if (plan && (plan.is_active === false || plan.tier_code === "free")) return false;

    const decision = evaluateMembershipAccess({
      membership: m,
      entitlements: [],
      now: nowDate,
    });
    return decision.effectiveStatus === "active" && decision.effectiveTier !== "free";
  });

  if (valid.length === 0) return null;

  valid.sort((a, b) => {
    // 1. Exact requiredPlanId match first
    if (requiredPlanId) {
      const aMatch = a.plan_id === requiredPlanId ? 0 : 1;
      const bMatch = b.plan_id === requiredPlanId ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
    }
    // 2. Non-expiring (null expires_at) outranks finite expiry; otherwise latest expires_at first
    if (!a.expires_at && b.expires_at) return -1;
    if (a.expires_at && !b.expires_at) return 1;
    if (a.expires_at && b.expires_at) {
      const diffExp = new Date(b.expires_at).getTime() - new Date(a.expires_at).getTime();
      if (diffExp !== 0) return diffExp;
    }
    // 3. Latest starts_at, then created_at, then lexicographical id
    const diffStart =
      new Date(b.starts_at || 0).getTime() - new Date(a.starts_at || 0).getTime();
    if (diffStart !== 0) return diffStart;
    const diffCreated =
      new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
    if (diffCreated !== 0) return diffCreated;
    return String(a.id || "").localeCompare(String(b.id || ""));
  });

  return valid[0];
}

/**
 * Computes and validates integer-paise consultation pricing invariants.
 */
export function computeBookingPricingInvariants({
  standardFeePaise,
  memberFeePaise,
  currency = "INR",
  isActiveMember = false,
  memberDiscountBps = 0,
  maxDiscountPaise = null,
  creditRedeemed = false,
  taxRateBps = 0,
  taxPaise = null,
}) {
  assertIntegerPaise(standardFeePaise, "standard_fee_paise");
  assertIntegerPaise(memberFeePaise, "member_fee_paise");
  const validCurrency = assertIsoCurrencyCode(currency);

  if (memberFeePaise > standardFeePaise) {
    throw new RangeError("member_fee_paise cannot exceed standard_fee_paise.");
  }
  if (!Number.isInteger(memberDiscountBps) || memberDiscountBps < 0 || memberDiscountBps > 10000) {
    throw new RangeError("member_discount_bps must be an integer between 0 and 10000.");
  }
  if (!Number.isInteger(taxRateBps) || taxRateBps < 0 || taxRateBps > 5000) {
    throw new RangeError("tax_rate_bps must be an integer between 0 and 5000.");
  }
  if (maxDiscountPaise !== null && maxDiscountPaise !== undefined) {
    assertIntegerPaise(maxDiscountPaise, "max_discount_paise");
  }

  const appliedBaseFeePaise = isActiveMember ? memberFeePaise : standardFeePaise;
  let discountPaise = 0;

  if (creditRedeemed) {
    discountPaise = appliedBaseFeePaise;
  } else if (isActiveMember && memberDiscountBps > 0) {
    discountPaise = Math.floor((appliedBaseFeePaise * memberDiscountBps) / 10000);
    if (maxDiscountPaise !== null && maxDiscountPaise !== undefined) {
      discountPaise = Math.min(discountPaise, maxDiscountPaise);
    }
    discountPaise = Math.min(discountPaise, appliedBaseFeePaise);
  }

  const taxableSubtotal = Math.max(0, appliedBaseFeePaise - discountPaise);
  const computedTaxPaise =
    taxPaise !== null && taxPaise !== undefined
      ? assertIntegerPaise(taxPaise, "tax_paise")
      : Math.floor((taxableSubtotal * taxRateBps) / 10000);

  const effectiveTaxPaise = creditRedeemed ? 0 : computedTaxPaise;
  const payablePaise = taxableSubtotal + effectiveTaxPaise;

  return {
    currency: validCurrency,
    standard_fee_paise: standardFeePaise,
    member_fee_paise: memberFeePaise,
    applied_base_fee_paise: appliedBaseFeePaise,
    discount_paise: discountPaise,
    tax_rate_bps: creditRedeemed ? 0 : taxRateBps,
    tax_paise: effectiveTaxPaise,
    payable_paise: payablePaise,
    payment_status: payablePaise === 0 ? "not_required" : "pending",
  };
}

/**
 * Server-authoritative consultation pricing calculator.
 * Never trusts client-submitted prices, discounts, tax amounts, membership flags, or currency.
 */
export function calculateAuthoritativeConsultationPricing({
  clinician,
  service,
  assignment,
  userMemberships = [],
  benefitRules = [],
  taxRateBps = 0,
  expectedPayablePaise = null,
  expectedCurrency = null,
  clientPricingSnapshot = null,
  now = new Date().toISOString(),
}) {
  if (!clinician || !service || !assignment || !assignment.is_active) {
    throw new Error("clinician_service_assignment_inactive");
  }

  const assignmentCurrency = assertIsoCurrencyCode(assignment.currency || "INR");
  const serviceCurrency = assertIsoCurrencyCode(service.currency || "INR");
  const clinicianCurrency = assertIsoCurrencyCode(clinician.currency || "INR");

  if (assignmentCurrency !== serviceCurrency || assignmentCurrency !== clinicianCurrency) {
    throw new Error("service_assignment_currency_mismatch");
  }
  if (expectedCurrency !== null && expectedCurrency !== undefined) {
    if (assertIsoCurrencyCode(expectedCurrency, "expected_currency") !== assignmentCurrency) {
      throw new Error("currency_mismatch");
    }
  }

  const nowDate = new Date(now);
  const activeMembership = selectDeterministicActiveMembership(userMemberships, { now: nowDate });
  const isActiveMember = Boolean(activeMembership);

  let bestDiscountPaise = 0;
  let appliedDiscountRuleId = null;
  let appliedDiscountBps = 0;
  let appliedMaxDiscountPaise = null;

  if (isActiveMember) {
    const baseForDiscount = assignment.member_fee_paise;
    for (const rule of benefitRules) {
      if (!rule || !rule.is_active) continue;
      if (rule.plan_id !== activeMembership.plan_id) continue;
      if (!Number.isInteger(rule.member_discount_bps) || rule.member_discount_bps <= 0) continue;
      if (rule.effective_from && new Date(rule.effective_from).getTime() > nowDate.getTime()) {
        continue;
      }
      if (rule.effective_until && new Date(rule.effective_until).getTime() <= nowDate.getTime()) {
        continue;
      }
      if (rule.service_id && rule.service_id !== service.id) continue;
      if (rule.category_id && rule.category_id !== service.category_id) continue;

      let candidate = Math.floor((baseForDiscount * rule.member_discount_bps) / 10000);
      if (rule.max_discount_paise !== null && rule.max_discount_paise !== undefined) {
        candidate = Math.min(candidate, rule.max_discount_paise);
      }
      candidate = Math.min(candidate, baseForDiscount);

      if (candidate > bestDiscountPaise) {
        bestDiscountPaise = candidate;
        appliedDiscountRuleId = rule.id;
        appliedDiscountBps = rule.member_discount_bps;
        appliedMaxDiscountPaise = rule.max_discount_paise ?? null;
      }
    }
  }

  const computed = computeBookingPricingInvariants({
    standardFeePaise: assignment.standard_fee_paise,
    memberFeePaise: assignment.member_fee_paise,
    currency: assignmentCurrency,
    isActiveMember,
    memberDiscountBps: appliedDiscountBps,
    maxDiscountPaise: appliedMaxDiscountPaise,
    creditRedeemed: false,
    taxRateBps,
  });

  if (expectedPayablePaise !== null && expectedPayablePaise !== undefined) {
    assertIntegerPaise(expectedPayablePaise, "expected_payable_paise");
    if (expectedPayablePaise !== computed.payable_paise) {
      throw new Error("stale_or_manipulated_pricing_rejected");
    }
  }

  if (clientPricingSnapshot !== null && clientPricingSnapshot !== undefined) {
    validatePricingSnapshotConsistency(clientPricingSnapshot, computed);
  }

  const authoritativeSnapshot = {
    calculated_at: new Date(now).toISOString(),
    currency: computed.currency,
    standard_fee_paise: computed.standard_fee_paise,
    member_fee_paise: computed.member_fee_paise,
    applied_base_fee_paise: computed.applied_base_fee_paise,
    discount_paise: computed.discount_paise,
    discount_rule_id: appliedDiscountRuleId,
    tax_rate_bps: computed.tax_rate_bps,
    tax_paise: computed.tax_paise,
    payable_paise: computed.payable_paise,
    is_active_member: isActiveMember,
    membership_id: activeMembership?.id || null,
    assignment_id: assignment.id || null,
  };

  return {
    ...computed,
    is_active_member: isActiveMember,
    membership_id: activeMembership?.id || null,
    pricing_snapshot: authoritativeSnapshot,
  };
}

export function validatePricingSnapshotConsistency(snapshot, authoritativePricing) {
  if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) {
    throw new Error("pricing_snapshot_mismatch");
  }

  const numericKeys = [
    "standard_fee_paise",
    "member_fee_paise",
    "applied_base_fee_paise",
    "discount_paise",
    "tax_paise",
    "payable_paise",
  ];
  for (const key of numericKeys) {
    if (Object.prototype.hasOwnProperty.call(snapshot, key)) {
      if (snapshot[key] !== authoritativePricing[key]) {
        throw new Error("pricing_snapshot_mismatch");
      }
    }
  }
  if (
    Object.prototype.hasOwnProperty.call(snapshot, "currency") &&
    String(snapshot.currency).toUpperCase() !== authoritativePricing.currency
  ) {
    throw new Error("pricing_snapshot_mismatch");
  }
  return true;
}

/**
 * Checks whether a booking status transition is valid under the Phase 10 state machine.
 */
export function canTransitionBookingStatus(fromStatus, toStatus) {
  if (!BOOKING_STATUSES.includes(fromStatus) || !BOOKING_STATUSES.includes(toStatus)) {
    return false;
  }
  if (fromStatus === toStatus) {
    return true;
  }
  const allowed = ALLOWED_BOOKING_TRANSITIONS[fromStatus] || [];
  return allowed.includes(toStatus);
}

export function assertValidBookingTransition(fromStatus, toStatus) {
  if (!canTransitionBookingStatus(fromStatus, toStatus)) {
    throw new Error(`illegal_booking_status_transition: ${fromStatus} -> ${toStatus}`);
  }
}

/**
 * Half-open interval `[start, end)` overlap test matching PostgreSQL `tstzrange(a, b, '[)') && tstzrange(c, d, '[)')`.
 */
export function intervalsOverlapHalfOpen(startA, endA, startB, endB) {
  const a0 = new Date(startA).getTime();
  const a1 = new Date(endA).getTime();
  const b0 = new Date(startB).getTime();
  const b1 = new Date(endB).getTime();

  if (!Number.isFinite(a0) || !Number.isFinite(a1) || !Number.isFinite(b0) || !Number.isFinite(b1)) {
    throw new TypeError("Invalid timestamp supplied to intervalsOverlapHalfOpen.");
  }
  if (a1 <= a0 || b1 <= b0) {
    throw new RangeError("Half-open interval end must be strictly greater than start.");
  }

  return a0 < b1 && b0 < a1;
}

function parseWallTimeToSeconds(timeStr) {
  if (typeof timeStr !== "string" || !/^\d{2}:\d{2}(:\d{2})?$/.test(timeStr.trim())) {
    throw new Error(`invalid_wall_time:${timeStr}`);
  }
  const [hh, mm, ss = "00"] = timeStr.trim().split(":");
  const h = Number(hh);
  const m = Number(mm);
  const s = Number(ss);
  if (h < 0 || h > 23 || m < 0 || m > 59 || s < 0 || s > 59) {
    throw new Error(`invalid_wall_time:${timeStr}`);
  }
  return h * 3600 + m * 60 + s;
}

/**
 * Validates clinician weekly availability rules against duplicate/overlapping active shifts and malformed break_ranges,
 * mirroring `clinician_availability_rules_no_overlap_excl` and `trg_validate_clinician_availability_rule`.
 */
export function validateClinicianAvailabilityRuleset(rules = []) {
  const activeByClinicianDay = new Map();

  for (const rule of rules) {
    const startSec = parseWallTimeToSeconds(rule.start_time);
    const endSec = parseWallTimeToSeconds(rule.end_time);
    if (endSec <= startSec) {
      throw new Error("clinician_availability_rules_time_check");
    }
    if (rule.consultation_mode !== "online" && !rule.care_clinic_id) {
      throw new Error("clinician_availability_rules_in_person_clinic_check");
    }

    const breaks = rule.break_ranges ?? [];
    if (!Array.isArray(breaks)) {
      throw new Error("invalid_break_ranges_must_be_array");
    }
    const parsedBreaks = [];
    for (const br of breaks) {
      if (!br || typeof br !== "object" || !br.start || !br.end) {
        throw new Error("invalid_break_range_entry");
      }
      const bStart = parseWallTimeToSeconds(br.start);
      const bEnd = parseWallTimeToSeconds(br.end);
      if (bEnd <= bStart) {
        throw new Error("invalid_break_range_order");
      }
      if (bStart < startSec || bEnd > endSec) {
        throw new Error("break_range_outside_availability_window");
      }
      for (const prev of parsedBreaks) {
        if (bStart < prev.end && prev.start < bEnd) {
          throw new Error("overlapping_break_ranges_forbidden");
        }
      }
      parsedBreaks.push({ start: bStart, end: bEnd });
    }

    if (rule.is_active !== false) {
      const key = `${rule.clinician_id}:${rule.day_of_week}`;
      const existing = activeByClinicianDay.get(key) || [];
      for (const prev of existing) {
        if (startSec < prev.end && prev.start < endSec) {
          throw new Error("clinician_availability_rules_no_overlap_excl");
        }
      }
      existing.push({ start: startSec, end: endSec, id: rule.id });
      activeByClinicianDay.set(key, existing);
    }
  }

  return true;
}

function getLocalWallPartsInTimezone(isoInstant, ianaTimezone) {
  const dtf = new Intl.DateTimeFormat("en-CA", {
    timeZone: ianaTimezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const parts = Object.fromEntries(
    dtf.formatToParts(new Date(isoInstant)).map((p) => [p.type, p.value])
  );
  const dowMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const dateKey = `${parts.year}-${parts.month}-${parts.day}`;
  const secondsSinceMidnight =
    Number(parts.hour) * 3600 + Number(parts.minute) * 60 + Number(parts.second);
  const pseudoUtcWallMs = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second)
  );

  return {
    dateKey,
    dow: dowMap[parts.weekday],
    secondsSinceMidnight,
    pseudoUtcWallMs,
  };
}

/**
 * Strips any non-public or sensitive fields from a clinician profile DTO and rejects unverified/unpublished rows.
 */
export function sanitizePublicClinicianProfile(rawProfile) {
  if (!rawProfile || typeof rawProfile !== "object") return null;
  if (rawProfile.verification_status !== "verified" || rawProfile.is_published !== true) {
    return null;
  }

  const safe = {};
  for (const key of PUBLIC_CLINICIAN_PROFILE_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(rawProfile, key)) {
      safe[key] = rawProfile[key];
    }
  }
  return safe;
}

/**
 * Validates explicit per-booking consumer consent for sharing specific health documents or assessments.
 */
export function validateExplicitSharedRecordsConsent({
  bookingUserId,
  consentSharedRecords = false,
  requestedDocumentIds = [],
  requestedAssessmentIds = [],
  ownedDocuments = [],
  ownedAssessments = [],
}) {
  const docIds = Array.isArray(requestedDocumentIds) ? requestedDocumentIds : [];
  const assessmentIds = Array.isArray(requestedAssessmentIds) ? requestedAssessmentIds : [];

  if (!consentSharedRecords) {
    if (docIds.length > 0 || assessmentIds.length > 0) {
      throw new Error("explicit_health_record_consent_required");
    }
    return {
      consent_shared_records: false,
      shared_document_ids: [],
      shared_assessment_ids: [],
    };
  }

  const ownedDocSet = new Set(
    ownedDocuments.filter((d) => d && d.user_id === bookingUserId).map((d) => d.id)
  );
  const ownedAssessmentSet = new Set(
    ownedAssessments.filter((a) => a && a.user_id === bookingUserId).map((a) => a.id)
  );

  for (const docId of docIds) {
    if (!ownedDocSet.has(docId)) {
      throw new Error("shared_document_ownership_mismatch");
    }
  }

  for (const assessmentId of assessmentIds) {
    if (!ownedAssessmentSet.has(assessmentId)) {
      throw new Error("shared_assessment_ownership_mismatch");
    }
  }

  return {
    consent_shared_records: true,
    shared_document_ids: [...new Set(docIds)],
    shared_assessment_ids: [...new Set(assessmentIds)],
  };
}

/**
 * Authorizes short-lived, booking-specific clinician access to an explicitly shared consumer health document.
 */
export function authorizeClinicianSharedDocumentAccess({
  verifiedClinicianId,
  booking,
  document,
  sharedDocumentLinks = [],
  requestedTtlSeconds = DEFAULT_CLINICIAN_DOC_SIGNED_URL_TTL_SECONDS,
  now = new Date().toISOString(),
}) {
  if (!verifiedClinicianId || !booking || !document) {
    throw new Error("missing_shared_document_authorization_parameters");
  }
  if (
    !Number.isInteger(requestedTtlSeconds) ||
    requestedTtlSeconds < 1 ||
    requestedTtlSeconds > MAX_CLINICIAN_DOC_SIGNED_URL_TTL_SECONDS
  ) {
    throw new Error("signed_document_ttl_exceeds_security_bounds");
  }
  if (booking.clinician_id !== verifiedClinicianId) {
    throw new Error("clinician_not_assigned_to_booking");
  }
  if (!["confirmed", "completed"].includes(booking.status)) {
    throw new Error("booking_not_in_confirmed_clinical_state");
  }
  if (booking.consent_shared_records !== true) {
    throw new Error("explicit_health_record_consent_missing");
  }

  const linkMatch = sharedDocumentLinks.find(
    (link) =>
      link &&
      link.booking_id === booking.id &&
      link.document_id === document.id &&
      link.shared_by_user_id === booking.user_id
  );
  if (!linkMatch) {
    throw new Error("document_not_shared_for_this_booking");
  }
  if (document.user_id !== booking.user_id) {
    throw new Error("shared_document_ownership_invalid");
  }

  const nowMs = new Date(now).getTime();
  return {
    booking_id: booking.id,
    document_id: document.id,
    clinician_id: verifiedClinicianId,
    storage_bucket: document.storage_bucket || "consumer-health-docs",
    storage_object_path: document.storage_object_path,
    approved_ttl_seconds: requestedTtlSeconds,
    expires_at: new Date(nowMs + requestedTtlSeconds * 1000).toISOString(),
  };
}

/**
 * Resolves an isolated clinician session strictly from dedicated clinician cookies (`sora_clinician_at`).
 * Never accepts `sora_consumer_at` / `sora_consumer_rt` or B2B `sora_clinic_session` cookies,
 * and never triggers consumer fertility onboarding redirects.
 */
export async function resolveIsolatedClinicianSession({
  cookies = {},
  verifySupabaseJwt,
  lookupClinicianByAuthUserId,
}) {
  if (
    CONSUMER_ACCESS_COOKIE === CLINICIAN_ACCESS_COOKIE ||
    CONSUMER_REFRESH_COOKIE === CLINICIAN_REFRESH_COOKIE
  ) {
    throw new Error("clinician_cookie_namespace_collision");
  }

  const token =
    typeof cookies?.get === "function"
      ? cookies.get(CLINICIAN_ACCESS_COOKIE)?.value
      : cookies?.[CLINICIAN_ACCESS_COOKIE];

  if (!token || typeof token !== "string") {
    return {
      authenticated: false,
      reason: "missing_clinician_session_cookie",
      authDomain: "clinician",
      bypassConsumerOnboarding: true,
    };
  }

  const authUser = await verifySupabaseJwt(token);
  if (!authUser?.id) {
    return {
      authenticated: false,
      reason: "invalid_clinician_jwt",
      authDomain: "clinician",
      bypassConsumerOnboarding: true,
    };
  }

  const record = await lookupClinicianByAuthUserId(authUser.id);
  if (
    !record ||
    record.account_status !== "active" ||
    record.verification_status !== "verified" ||
    !record.clinician_id
  ) {
    return {
      authenticated: false,
      reason: "clinician_account_not_active_or_verified",
      authDomain: "clinician",
      bypassConsumerOnboarding: true,
    };
  }

  return {
    authenticated: true,
    authUserId: authUser.id,
    clinicianId: record.clinician_id,
    authDomain: "clinician",
    bypassConsumerOnboarding: true,
  };
}

/**
 * Evaluates Phase 10 role-based access boundaries matching the RLS policy matrix.
 */
export function evaluateCareAccessBoundary({
  actorRole, // 'anon' | 'consumer' | 'clinician' | 'superadmin'
  actorUserId = null,
  verifiedClinicianId = null,
  resourceType,
  resource = {},
  action = "SELECT",
}) {
  if (actorRole === "superadmin") {
    return { allowed: true, via: "service_role_superadmin" };
  }

  if (
    [
      "clinician_accounts",
      "clinician_verification_documents",
      "clinician_settlement_ledger",
      "care_audit_log",
      "consultation_notifications",
    ].includes(resourceType)
  ) {
    return { allowed: false, reason: "private_operational_table_restricted" };
  }

  // Blocked slots contain private clinician leave/holiday notes: owning verified clinician only
  if (resourceType === "clinician_blocked_slots") {
    if (
      actorRole === "clinician" &&
      verifiedClinicianId &&
      resource.clinician_id === verifiedClinicianId
    ) {
      return { allowed: ["SELECT", "INSERT", "UPDATE", "DELETE"].includes(action) };
    }
    return { allowed: false, reason: "blocked_slots_private_to_owning_clinician" };
  }

  if (resourceType === "clinician_profiles") {
    if (action !== "SELECT") return { allowed: false, reason: "read_only_table" };
    if (resource.verification_status === "verified" && resource.is_published === true) {
      return { allowed: true };
    }
    if (actorRole === "clinician" && verifiedClinicianId && resource.id === verifiedClinicianId) {
      return { allowed: true };
    }
    return { allowed: false, reason: "clinician_not_published" };
  }

  if (resourceType === "care_clinics") {
    if (action !== "SELECT") return { allowed: false, reason: "read_only_table" };
    return resource.verification_status === "verified" && resource.is_published === true
      ? { allowed: true }
      : { allowed: false, reason: "clinic_not_published" };
  }

  if (resourceType === "consultation_bookings") {
    if (action !== "SELECT") return { allowed: false, reason: "direct_client_mutation_forbidden" };
    if (actorRole === "consumer" && actorUserId && resource.user_id === actorUserId) {
      return { allowed: true };
    }
    if (
      actorRole === "clinician" &&
      verifiedClinicianId &&
      resource.clinician_id === verifiedClinicianId &&
      ["confirmed", "completed", "cancelled"].includes(resource.status)
    ) {
      return { allowed: true };
    }
    return { allowed: false, reason: "booking_access_denied" };
  }

  if (resourceType === "booking_clinical_notes") {
    if (actorRole !== "clinician" || !verifiedClinicianId) {
      return { allowed: false, reason: "clinical_notes_restricted_to_assigned_clinician" };
    }
    if (
      resource.clinician_id === verifiedClinicianId &&
      resource.booking_clinician_id === verifiedClinicianId &&
      ["confirmed", "completed"].includes(resource.booking_status)
    ) {
      return { allowed: ["SELECT", "INSERT", "UPDATE"].includes(action) };
    }
    return { allowed: false, reason: "clinician_not_assigned_to_confirmed_booking" };
  }

  if (resourceType === "booking_shared_records") {
    if (actorRole === "consumer" && actorUserId && resource.shared_by_user_id === actorUserId) {
      return { allowed: ["SELECT", "INSERT", "DELETE"].includes(action) };
    }
    if (
      actorRole === "clinician" &&
      action === "SELECT" &&
      verifiedClinicianId &&
      resource.booking_clinician_id === verifiedClinicianId &&
      resource.consent_shared_records === true &&
      ["confirmed", "completed"].includes(resource.booking_status)
    ) {
      return { allowed: true };
    }
    return { allowed: false, reason: "shared_health_record_consent_or_assignment_missing" };
  }

  if (
    [
      "membership_consultation_credit_ledger",
      "consultation_payments",
      "consultation_refunds",
    ].includes(resourceType)
  ) {
    if (action !== "SELECT") {
      return { allowed: false, reason: "ledger_is_read_only_for_consumers" };
    }
    if (actorRole === "consumer" && actorUserId && resource.user_id === actorUserId) {
      return { allowed: true };
    }
    return { allowed: false, reason: "financial_record_ownership_mismatch" };
  }

  return { allowed: false, reason: "default_deny" };
}

/**
 * In-memory reference transactional booking, credit, payment, refund & webhook engine for deterministic testing.
 * NOTE: Simulates per-clinician row serialization (`FOR UPDATE`), per-user credit advisory locks,
 * half-open `[)` GiST exclusion constraints, symmetric buffers, DST boundaries, and Razorpay HMAC verification
 * in memory. Real PostgreSQL GiST exclusion & RLS execution requires staging Supabase migration execution.
 */
export function createInMemoryCareBookingStore(initial = {}) {
  const clinicians = new Map((initial.clinicians || []).map((c) => [c.id, { currency: "INR", ...c }]));
  const clinicianAccounts = new Map(
    (initial.clinicianAccounts || []).map((a) => [a.clinician_id, { ...a }])
  );
  const clinics = new Map((initial.clinics || []).map((c) => [c.id, { ...c }]));
  const clinicAssociations = [...(initial.clinicAssociations || [])];
  const services = new Map((initial.services || []).map((s) => [s.id, { currency: "INR", ...s }]));
  const assignments = new Map(
    (initial.assignments || []).map((a) => [
      `${a.clinician_id}:${a.service_id}`,
      { currency: "INR", ...a },
    ])
  );

  const availabilityRules = [];
  for (const r of initial.availabilityRules || []) {
    availabilityRules.push({ ...r });
  }
  validateClinicianAvailabilityRuleset(availabilityRules);

  const blockedSlots = [...(initial.blockedSlots || [])];

  // Store ALL memberships per user_id as an array to handle multiple historical/concurrent memberships deterministically
  const membershipsByUser = new Map();
  for (const m of initial.memberships || []) {
    const arr = membershipsByUser.get(m.user_id) || [];
    arr.push({ ...m });
    membershipsByUser.set(m.user_id, arr);
  }

  const benefitRules = new Map((initial.benefitRules || []).map((r) => [r.id, { ...r }]));

  const bookings = new Map();
  const statusHistory = [];
  const creditLedger = [];
  const payments = new Map();
  const refunds = new Map();
  const settlements = new Map();
  const processedWebhookEvents = new Map();

  const keyLocks = new Map();
  async function withSerializedLock(lockKey, fn) {
    const prev = keyLocks.get(lockKey) || Promise.resolve();
    let release;
    const next = new Promise((resolve) => {
      release = resolve;
    });
    keyLocks.set(lockKey, prev.then(() => next));
    await prev;
    try {
      return await fn();
    } finally {
      release();
    }
  }

  const withClinicianLock = (clinicianId, fn) =>
    withSerializedLock(`clinician:${clinicianId}`, fn);
  const withUserCreditLock = (userId, fn) =>
    withSerializedLock(`credit:${userId}`, fn);

  function addAvailabilityRule(rule) {
    const candidate = [...availabilityRules, { ...rule }];
    validateClinicianAvailabilityRuleset(candidate);
    availabilityRules.push({ ...rule });
    return { ...rule };
  }

  function computePeriodKey(rule, membership, nowDate) {
    if (rule.reset_period === "monthly") {
      return `monthly:${nowDate.toISOString().slice(0, 7)}`;
    }
    if (rule.reset_period === "quarterly") {
      const quarter = Math.floor(nowDate.getUTCMonth() / 3) + 1;
      return `quarterly:${nowDate.getUTCFullYear()}-Q${quarter}`;
    }
    if (rule.reset_period === "annual") {
      return `annual:${nowDate.toISOString().slice(0, 4)}`;
    }
    return `term:${membership.id}`;
  }

  function restoreCreditInternal({
    bookingId,
    restoreReason,
    idempotencyKey,
    actorType = "system",
    now = new Date().toISOString(),
  }) {
    if (!bookingId || typeof idempotencyKey !== "string" || idempotencyKey.trim().length < 8) {
      throw new Error("invalid_credit_restoration_parameters");
    }
    if (
      ![
        "timely_cancellation",
        "clinician_cancelled",
        "failed_payment",
        "expired_reservation",
        "admin_override",
      ].includes(restoreReason)
    ) {
      throw new Error("invalid_credit_restore_reason");
    }

    const booking = bookings.get(bookingId);
    if (!booking) throw new Error("booking_not_found");

    const cleanKey = idempotencyKey.trim();
    const existingByKey = creditLedger.find((row) => row.idempotency_key === cleanKey);
    if (existingByKey) {
      if (existingByKey.booking_id !== bookingId) {
        throw new Error("credit_restoration_idempotency_conflict");
      }
      return { ...existingByKey };
    }
    const existingForBooking = creditLedger.find(
      (row) => row.booking_id === bookingId && row.entry_type === "restoration"
    );
    if (existingForBooking) {
      return { ...existingForBooking };
    }

    if (
      ["timely_cancellation", "clinician_cancelled"].includes(restoreReason) &&
      booking.status !== "cancelled"
    ) {
      throw new Error("credit_restore_requires_cancelled_booking");
    }
    if (restoreReason === "expired_reservation" && booking.status !== "expired") {
      throw new Error("credit_restore_requires_expired_booking");
    }
    if (
      restoreReason === "failed_payment" &&
      !["cancelled", "expired"].includes(booking.status)
    ) {
      throw new Error("credit_restore_requires_inactive_failed_booking");
    }
    if (restoreReason === "admin_override" && !["cancelled", "expired"].includes(booking.status)) {
      throw new Error("credit_restore_requires_inactive_booking");
    }

    const redemption = creditLedger.find(
      (row) => row.booking_id === bookingId && row.entry_type === "redemption"
    );
    if (!redemption) return null;

    const alreadyRestoredSum = creditLedger
      .filter((r) => r.related_ledger_id === redemption.id && r.entry_type === "restoration")
      .reduce((sum, r) => sum + r.credits_delta, 0);

    if (alreadyRestoredSum + 1 > Math.abs(redemption.credits_delta)) {
      throw new Error("restoration_cannot_exceed_original_redemption");
    }

    const rule = benefitRules.get(redemption.rule_id);
    const service = services.get(booking.service_id);
    const assignment = assignments.get(`${booking.clinician_id}:${booking.service_id}`);
    const cancelWindowHours =
      assignment?.cancellation_window_hours ?? service?.cancellation_window_hours ?? 24;

    if (restoreReason === "timely_cancellation") {
      if (!rule?.restore_on_timely_cancel) return null;
      const effectiveCancelMs = new Date(booking.cancelled_at || now).getTime();
      const latestAllowedCancelMs =
        new Date(booking.slot_start_at).getTime() - cancelWindowHours * 3600_000;
      if (effectiveCancelMs > latestAllowedCancelMs) {
        return null;
      }
    } else if (["failed_payment", "expired_reservation"].includes(restoreReason)) {
      if (rule && rule.restore_on_failed_payment === false) return null;
    }

    const restored = {
      id: `cred-rest-${creditLedger.length + 1}`,
      user_id: redemption.user_id,
      membership_id: redemption.membership_id,
      rule_id: redemption.rule_id,
      booking_id: bookingId,
      related_ledger_id: redemption.id,
      period_key: redemption.period_key,
      entry_type: "restoration",
      credits_delta: 1,
      idempotency_key: cleanKey,
      expires_at: redemption.expires_at,
      actor_type: actorType,
      created_at: now,
    };
    creditLedger.push(restored);
    return { ...restored };
  }

  async function restoreCredit(params) {
    const booking = bookings.get(params?.bookingId);
    if (!booking) throw new Error("booking_not_found");
    return withUserCreditLock(booking.user_id, async () => restoreCreditInternal(params));
  }

  function releaseExpiredReservations({ now = new Date().toISOString(), clinicianId = null } = {}) {
    const nowMs = new Date(now).getTime();
    let released = 0;

    for (const booking of bookings.values()) {
      if (clinicianId && booking.clinician_id !== clinicianId) continue;
      if (!["reserved", "pending_payment"].includes(booking.status)) continue;
      if (!booking.reservation_expires_at) continue;
      if (new Date(booking.reservation_expires_at).getTime() <= nowMs) {
        const prevStatus = booking.status;
        assertValidBookingTransition(prevStatus, "expired");
        booking.status = "expired";
        if (booking.payment_status === "pending") {
          booking.payment_status = "failed";
        }
        booking.updated_at = now;
        statusHistory.push({
          booking_id: booking.id,
          from_status: prevStatus,
          to_status: "expired",
          reason: "reservation_ttl_expired",
          created_at: now,
        });

        if (booking.credit_applied && booking.credit_applied_id) {
          restoreCreditInternal({
            bookingId: booking.id,
            restoreReason: "expired_reservation",
            idempotencyKey: `restore:expired:${booking.id}`,
            now,
          });
        }
        released += 1;
      }
    }

    return released;
  }

  async function reserveSlot({
    idempotencyKey,
    bookingRef,
    userId,
    clinicianId,
    serviceId,
    careClinicId = null,
    consultationMode = "online",
    slotStartAt,
    slotEndAt,
    consumerTimezone = "Asia/Kolkata",
    taxRateBps = 0,
    expectedPayablePaise = null,
    expectedCurrency = null,
    clientPricingSnapshot = null,
    reservationTtlMinutes = 15,
    now = new Date().toISOString(),
  }) {
    if (!idempotencyKey || String(idempotencyKey).trim().length < 8) {
      throw new Error("invalid_idempotency_key");
    }
    if (!userId || !clinicianId || !serviceId) {
      throw new Error("missing_required_booking_identifiers");
    }
    if (!["online", "in_person"].includes(consultationMode)) {
      throw new Error("invalid_consultation_mode");
    }
    if (!slotStartAt || !slotEndAt || new Date(slotEndAt).getTime() <= new Date(slotStartAt).getTime()) {
      throw new Error("invalid_slot_interval");
    }
    if (!Number.isInteger(reservationTtlMinutes) || reservationTtlMinutes < 1 || reservationTtlMinutes > 60) {
      throw new Error("invalid_reservation_ttl");
    }
    if (!Number.isInteger(taxRateBps) || taxRateBps < 0 || taxRateBps > 5000) {
      throw new Error("invalid_tax_rate_bps");
    }
    const validConsumerTz = assertValidIanaTimezone(consumerTimezone, "consumer_timezone");

    for (const existing of bookings.values()) {
      if (existing.idempotency_key === idempotencyKey.trim()) {
        if (existing.user_id !== userId) throw new Error("idempotency_key_conflict");
        return { ...existing };
      }
    }

    return withClinicianLock(clinicianId, async () => {
      await Promise.resolve();

      for (const existing of bookings.values()) {
        if (existing.idempotency_key === idempotencyKey.trim()) {
          if (existing.user_id !== userId) throw new Error("idempotency_key_conflict");
          return { ...existing };
        }
      }

      const clinician = clinicians.get(clinicianId);
      if (!clinician || clinician.verification_status !== "verified" || !clinician.is_published) {
        throw new Error("clinician_not_available");
      }
      const validClinicianTz = assertValidIanaTimezone(
        clinician.scheduling_timezone || "Asia/Kolkata",
        "scheduling_timezone"
      );

      const clinicianAccount = clinicianAccounts.get(clinicianId);
      if (clinicianAccount && clinicianAccount.auth_user_id === userId) {
        throw new Error("clinician_self_booking_forbidden");
      }

      releaseExpiredReservations({ now, clinicianId });

      const service = services.get(serviceId);
      if (!service || service.status !== "active") {
        throw new Error("consultation_service_inactive");
      }

      const assignment = assignments.get(`${clinicianId}:${serviceId}`);
      if (!assignment || !assignment.is_active) {
        throw new Error("clinician_service_assignment_inactive");
      }

      if (consultationMode === "online") {
        if (!clinician.supports_online || !service.supports_online || !assignment.supports_online) {
          throw new Error("online_mode_not_supported");
        }
        if (careClinicId !== null) {
          throw new Error("online_booking_must_not_bind_clinic_location");
        }
      } else if (consultationMode === "in_person") {
        if (
          !clinician.supports_in_person ||
          !service.supports_in_person ||
          !assignment.supports_in_person
        ) {
          throw new Error("in_person_mode_not_supported");
        }
        if (!careClinicId) {
          throw new Error("in_person_booking_requires_care_clinic");
        }
        const clinic = clinics.get(careClinicId);
        if (!clinic || clinic.verification_status !== "verified" || !clinic.is_published) {
          throw new Error("care_clinic_not_available");
        }
        const assoc = clinicAssociations.find(
          (a) =>
            a.clinician_id === clinicianId &&
            a.care_clinic_id === careClinicId &&
            a.is_active !== false
        );
        if (!assoc) {
          throw new Error("clinician_not_associated_with_clinic");
        }
      } else {
        throw new Error("invalid_consultation_mode");
      }

      const utcDurationSec =
        (new Date(slotEndAt).getTime() - new Date(slotStartAt).getTime()) / 1000;
      if (utcDurationSec !== assignment.duration_minutes * 60) {
        throw new Error("slot_duration_mismatch");
      }

      const minNoticeHours = assignment.min_notice_hours ?? service.min_notice_hours ?? 2;
      if (new Date(slotStartAt).getTime() < new Date(now).getTime() + minNoticeHours * 3600_000) {
        throw new Error("slot_violates_minimum_notice_period");
      }

      // Evaluate local schedule & DST transitions in clinician's IANA timezone
      const localStart = getLocalWallPartsInTimezone(slotStartAt, validClinicianTz);
      const localEnd = getLocalWallPartsInTimezone(slotEndAt, validClinicianTz);
      const localWallDiffSec = (localEnd.pseudoUtcWallMs - localStart.pseudoUtcWallMs) / 1000;

      if (localWallDiffSec <= 0 || localWallDiffSec !== assignment.duration_minutes * 60) {
        throw new Error("slot_straddles_dst_transition");
      }
      if (localEnd.dateKey !== localStart.dateKey) {
        throw new Error("slot_crosses_clinician_local_midnight");
      }

      let matchedRule = null;
      const rulesForClinician = availabilityRules.filter(
        (r) => r.clinician_id === clinicianId && r.is_active !== false
      );
      if (rulesForClinician.length > 0) {
        matchedRule = rulesForClinician.find((r) => {
          if (r.day_of_week !== localStart.dow) return false;
          if (r.consultation_mode !== "both" && r.consultation_mode !== consultationMode) {
            return false;
          }
          if (consultationMode === "in_person" && r.care_clinic_id !== careClinicId) {
            return false;
          }
          const ruleStartSec = parseWallTimeToSeconds(r.start_time);
          const ruleEndSec = parseWallTimeToSeconds(r.end_time);
          if (
            localStart.secondsSinceMidnight < ruleStartSec ||
            localEnd.secondsSinceMidnight > ruleEndSec
          ) {
            return false;
          }
          const advanceDays = r.advance_booking_days ?? 30;
          if (
            new Date(slotStartAt).getTime() >
            new Date(now).getTime() + advanceDays * 86400_000
          ) {
            return false;
          }
          const effectiveNoticeHours = Math.max(minNoticeHours, r.min_notice_hours ?? 0);
          if (
            new Date(slotStartAt).getTime() <
            new Date(now).getTime() + effectiveNoticeHours * 3600_000
          ) {
            return false;
          }
          const breaks = Array.isArray(r.break_ranges) ? r.break_ranges : [];
          const overlapsBreak = breaks.some((br) => {
            const bStart = parseWallTimeToSeconds(br.start);
            const bEnd = parseWallTimeToSeconds(br.end);
            return bStart < localEnd.secondsSinceMidnight && bEnd > localStart.secondsSinceMidnight;
          });
          return !overlapsBreak;
        });

        if (!matchedRule) {
          throw new Error("slot_outside_clinician_availability");
        }
      }

      // Blocked slots check
      for (const blocked of blockedSlots) {
        if (
          blocked.clinician_id === clinicianId &&
          intervalsOverlapHalfOpen(blocked.starts_at, blocked.ends_at, slotStartAt, slotEndAt)
        ) {
          throw new Error("slot_blocked_by_clinician");
        }
      }

      const incomingBufferMinutes = Math.max(
        assignment.buffer_minutes ?? 0,
        service.buffer_minutes ?? 0,
        matchedRule?.buffer_minutes ?? 0
      );

      // PostgreSQL GiST exclusion + SYMMETRIC buffer check across active bookings
      for (const active of bookings.values()) {
        if (active.clinician_id !== clinicianId) continue;
        if (!ACTIVE_SLOT_HOLDING_STATUSES.includes(active.status)) continue;

        if (
          intervalsOverlapHalfOpen(
            active.slot_start_at,
            active.slot_end_at,
            slotStartAt,
            slotEndAt
          )
        ) {
          throw new Error("exclusion_violation_overlapping_slot");
        }

        const effectiveBufferMins = Math.max(
          active.booked_buffer_minutes ?? 0,
          incomingBufferMinutes
        );
        if (effectiveBufferMins > 0) {
          const bufferedStart = new Date(
            new Date(active.slot_start_at).getTime() - effectiveBufferMins * 60_000
          ).toISOString();
          const bufferedEnd = new Date(
            new Date(active.slot_end_at).getTime() + effectiveBufferMins * 60_000
          ).toISOString();
          if (intervalsOverlapHalfOpen(bufferedStart, bufferedEnd, slotStartAt, slotEndAt)) {
            throw new Error("slot_conflicts_with_clinician_buffer");
          }
        }
      }

      // Server-authoritative pricing calculation (ignores client-claimed fees/discounts/memberships)
      const authoritativePricing = calculateAuthoritativeConsultationPricing({
        clinician,
        service,
        assignment,
        userMemberships: membershipsByUser.get(userId) || [],
        benefitRules: [...benefitRules.values()],
        taxRateBps,
        expectedPayablePaise,
        expectedCurrency,
        clientPricingSnapshot,
        now,
      });

      const initialStatus =
        authoritativePricing.payable_paise > 0 ? "pending_payment" : "reserved";
      const booking = {
        id: `bk-${bookings.size + 1}`,
        booking_ref: bookingRef,
        idempotency_key: idempotencyKey.trim(),
        user_id: userId,
        clinician_id: clinicianId,
        service_id: serviceId,
        assignment_id: assignment.id || null,
        care_clinic_id: careClinicId,
        consultation_mode: consultationMode,
        slot_start_at: slotStartAt,
        slot_end_at: slotEndAt,
        booked_buffer_minutes: incomingBufferMinutes,
        clinician_timezone: validClinicianTz,
        consumer_timezone: validConsumerTz,
        status: initialStatus,
        reservation_expires_at: new Date(
          new Date(now).getTime() + reservationTtlMinutes * 60_000
        ).toISOString(),
        pricing_snapshot: authoritativePricing.pricing_snapshot,
        standard_fee_paise: authoritativePricing.standard_fee_paise,
        member_fee_paise: authoritativePricing.member_fee_paise,
        applied_base_fee_paise: authoritativePricing.applied_base_fee_paise,
        discount_paise: authoritativePricing.discount_paise,
        credit_applied: false,
        credit_applied_id: null,
        tax_paise: authoritativePricing.tax_paise,
        payable_paise: authoritativePricing.payable_paise,
        currency: authoritativePricing.currency,
        payment_status: authoritativePricing.payment_status,
        consent_shared_records: false,
        shared_document_ids: [],
        shared_assessment_ids: [],
        created_at: now,
        updated_at: now,
      };

      bookings.set(booking.id, booking);
      statusHistory.push({
        booking_id: booking.id,
        from_status: null,
        to_status: initialStatus,
        reason: "slot_reserved",
        created_at: now,
      });

      return { ...booking };
    });
  }

  async function redeemCredit({
    userId,
    bookingId,
    ruleId,
    explicitConsumerChoice,
    idempotencyKey,
    confirmZeroPayableBooking = true,
    simulateFailureAfterLedgerWrite = false,
    now = new Date().toISOString(),
  }) {
    if (explicitConsumerChoice !== true) {
      throw new Error("explicit_credit_redemption_choice_required");
    }
    if (!userId || !bookingId || !ruleId || !idempotencyKey || idempotencyKey.trim().length < 8) {
      throw new Error("invalid_credit_redemption_parameters");
    }

    return withUserCreditLock(userId, async () => {
      await Promise.resolve();

      const booking = bookings.get(bookingId);
      if (!booking || booking.user_id !== userId) {
        throw new Error("booking_ownership_mismatch");
      }

      const cleanKey = idempotencyKey.trim();
      const replay = creditLedger.find((row) => row.idempotency_key === cleanKey);
      if (replay) {
        if (replay.user_id !== userId || replay.booking_id !== bookingId) {
          throw new Error("credit_idempotency_key_conflict");
        }
        return { ...replay };
      }

      if (
        booking.credit_applied ||
        booking.credit_applied_id ||
        creditLedger.some((r) => r.booking_id === bookingId && r.entry_type === "redemption")
      ) {
        throw new Error("duplicate_credit_redemption_for_booking");
      }

      if (!["reserved", "pending_payment"].includes(booking.status)) {
        throw new Error("booking_not_eligible_for_credit_redemption");
      }
      if (
        booking.reservation_expires_at &&
        new Date(booking.reservation_expires_at).getTime() <= new Date(now).getTime()
      ) {
        throw new Error("booking_reservation_expired");
      }

      const nowDate = new Date(now);
      const rule = benefitRules.get(ruleId);
      if (!rule || !rule.is_active || rule.allowance_count <= 0) {
        throw new Error("benefit_rule_not_applicable");
      }
      if (rule.effective_from && new Date(rule.effective_from).getTime() > nowDate.getTime()) {
        throw new Error("benefit_rule_not_applicable");
      }
      if (rule.effective_until && new Date(rule.effective_until).getTime() <= nowDate.getTime()) {
        throw new Error("benefit_rule_not_applicable");
      }

      // Deterministic multi-membership resolution matching rule.plan_id
      const userMemberships = membershipsByUser.get(userId) || [];
      const membership = selectDeterministicActiveMembership(userMemberships, {
        requiredPlanId: rule.plan_id,
        now: nowDate,
      });
      if (!membership) {
        const anyDecision = evaluateMembershipAccess({
          membership: userMemberships[0] || null,
          entitlements: [],
          now: nowDate,
        });
        throw new Error(`membership_${anyDecision.effectiveStatus || "inactive"}`);
      }

      const service = services.get(booking.service_id);
      const assignment = assignments.get(`${booking.clinician_id}:${booking.service_id}`);
      if (!service?.credit_eligible || !assignment?.credit_eligible) {
        throw new Error("service_not_credit_eligible");
      }
      if (rule.service_id && rule.service_id !== booking.service_id) {
        throw new Error("service_excluded_by_benefit_rule");
      }
      if (rule.category_id && rule.category_id !== service.category_id) {
        throw new Error("category_excluded_by_benefit_rule");
      }

      const periodKey = computePeriodKey(rule, membership, nowDate);
      const allocKey = `alloc:${membership.id}:${rule.id}:${periodKey}`;

      // Transactional savepoint snapshot for atomic rollback if any post-ledger step fails
      const ledgerSnapshotLength = creditLedger.length;
      const bookingBackup = structuredClone(booking);
      const settlementsHasBefore = settlements.has(booking.id);

      try {
        if (
          !creditLedger.some(
            (r) =>
              r.membership_id === membership.id &&
              r.rule_id === rule.id &&
              r.period_key === periodKey &&
              r.entry_type === "allocation"
          )
        ) {
          creditLedger.push({
            id: `cred-alloc-${creditLedger.length + 1}`,
            user_id: userId,
            membership_id: membership.id,
            rule_id: rule.id,
            booking_id: null,
            period_key: periodKey,
            entry_type: "allocation",
            credits_delta: rule.allowance_count,
            idempotency_key: allocKey,
            expires_at: membership.expires_at || null,
            actor_type: "system",
            created_at: now,
          });
        }

        const available = creditLedger
          .filter(
            (r) =>
              r.user_id === userId &&
              r.membership_id === membership.id &&
              r.rule_id === rule.id &&
              (rule.carry_forward || r.period_key === periodKey) &&
              (!r.expires_at || new Date(r.expires_at).getTime() > nowDate.getTime())
          )
          .reduce((sum, r) => sum + r.credits_delta, 0);

        if (available < 1) {
          throw new Error("insufficient_consultation_credits");
        }

        const redemption = {
          id: `cred-red-${creditLedger.length + 1}`,
          user_id: userId,
          membership_id: membership.id,
          rule_id: rule.id,
          booking_id: bookingId,
          period_key: periodKey,
          entry_type: "redemption",
          credits_delta: -1,
          idempotency_key: cleanKey,
          expires_at: membership.expires_at || null,
          actor_type: "consumer_booking",
          created_at: now,
        };
        creditLedger.push(redemption);

        if (simulateFailureAfterLedgerWrite) {
          throw new Error("simulated_db_transaction_abort");
        }

        booking.credit_applied = true;
        booking.credit_applied_id = redemption.id;
        booking.applied_base_fee_paise = assignment.member_fee_paise;
        booking.discount_paise = assignment.member_fee_paise;
        booking.tax_paise = 0;
        booking.payable_paise = 0;
        booking.payment_status = "not_required";
        booking.pricing_snapshot = {
          ...booking.pricing_snapshot,
          credit_redeemed: true,
          credit_ledger_id: redemption.id,
          applied_base_fee_paise: assignment.member_fee_paise,
          discount_paise: assignment.member_fee_paise,
          tax_paise: 0,
          payable_paise: 0,
        };

        if (confirmZeroPayableBooking) {
          assertValidBookingTransition(booking.status, "confirmed");
          booking.status = "confirmed";
          booking.confirmed_at = now;
          booking.reservation_expires_at = null;

          if (!settlements.has(booking.id)) {
            settlements.set(booking.id, {
              id: `settle-${settlements.size + 1}`,
              booking_id: booking.id,
              clinician_id: booking.clinician_id,
              payment_id: null,
              gross_paise: assignment.member_fee_paise,
              tax_paise: 0,
              refund_paise: 0,
              sora_fee_paise: 0,
              tds_withheld_paise: 0,
              net_payable_paise: assignment.member_fee_paise,
              currency: booking.currency,
              settlement_mode: "manual_operational",
              settlement_status: "operational_pending",
            });
          }
        }
        booking.updated_at = now;

        return { ...redemption };
      } catch (err) {
        // Atomic rollback of credit ledger, booking mutation, and settlement
        creditLedger.length = ledgerSnapshotLength;
        bookings.set(bookingId, bookingBackup);
        if (!settlementsHasBefore) {
          settlements.delete(bookingId);
        }
        throw err;
      }
    });
  }

  function createPaymentOrder({
    bookingId,
    userId,
    razorpayOrderId,
    idempotencyKey,
    amountPaise = null,
    currency = null,
  }) {
    const booking = bookings.get(bookingId);
    if (!booking || booking.user_id !== userId) throw new Error("booking_ownership_mismatch");
    if (booking.payable_paise <= 0) {
      throw new Error("zero_payable_booking_does_not_require_payment_order");
    }
    if (amountPaise !== null && amountPaise !== booking.payable_paise) {
      throw new Error("payment_order_amount_mismatch_with_booking");
    }
    if (currency !== null && assertIsoCurrencyCode(currency) !== booking.currency) {
      throw new Error("payment_order_currency_mismatch_with_booking");
    }

    for (const p of payments.values()) {
      if (p.idempotency_key === idempotencyKey || p.razorpay_order_id === razorpayOrderId) {
        if (p.booking_id !== bookingId || p.user_id !== userId) {
          throw new Error("payment_order_idempotency_conflict");
        }
        return { ...p };
      }
    }

    const payment = {
      id: `pay-${payments.size + 1}`,
      booking_id: bookingId,
      user_id: userId,
      razorpay_order_id: razorpayOrderId,
      razorpay_payment_id: null,
      idempotency_key: idempotencyKey,
      amount_paise: booking.payable_paise,
      currency: booking.currency,
      status: "created",
      verified_via: null,
    };
    payments.set(payment.id, payment);
    return { ...payment };
  }

  function confirmVerifiedPayment({
    bookingId,
    razorpayOrderId,
    razorpayPaymentId,
    amountPaise,
    currency = "INR",
    verifiedVia,
    expectedUserId = null,
    soraFeePaise = 0,
    now = new Date().toISOString(),
  }) {
    if (!["signature", "webhook", "api"].includes(verifiedVia)) {
      throw new Error("unverified_payment_source_rejected");
    }
    if (!Number.isInteger(soraFeePaise) || soraFeePaise < 0) {
      throw new Error("invalid_sora_fee_paise");
    }
    if (!razorpayOrderId || !razorpayPaymentId) {
      throw new Error("missing_razorpay_identifiers");
    }

    const booking = bookings.get(bookingId);
    if (!booking) throw new Error("booking_not_found");
    if (expectedUserId && booking.user_id !== expectedUserId) {
      throw new Error("booking_ownership_mismatch");
    }
    if (booking.payable_paise <= 0) {
      throw new Error("zero_payable_booking_cannot_capture_payment");
    }
    if (amountPaise !== booking.payable_paise || assertIsoCurrencyCode(currency) !== booking.currency) {
      throw new Error("payment_amount_or_currency_mismatch");
    }

    const payment = [...payments.values()].find(
      (p) => p.booking_id === bookingId && p.razorpay_order_id === razorpayOrderId
    );
    if (!payment) throw new Error("payment_order_record_not_found");
    if (payment.user_id !== booking.user_id) throw new Error("payment_user_mismatch");
    if (payment.amount_paise !== amountPaise || payment.currency !== booking.currency) {
      throw new Error("payment_order_amount_or_currency_mismatch");
    }

    if (["captured", "refunded", "partially_refunded"].includes(payment.status)) {
      if (payment.razorpay_payment_id === razorpayPaymentId) {
        return { ...booking };
      }
      throw new Error("duplicate_payment_capture_conflict");
    }

    assertValidBookingTransition(booking.status, "confirmed");
    payment.razorpay_payment_id = razorpayPaymentId;
    payment.status = "captured";
    payment.verified_via = verifiedVia;
    payment.captured_at = now;

    booking.status = "confirmed";
    booking.payment_status = "paid";
    booking.confirmed_at = now;
    booking.reservation_expires_at = null;
    booking.updated_at = now;

    if (!settlements.has(bookingId)) {
      settlements.set(bookingId, {
        id: `settle-${settlements.size + 1}`,
        booking_id: bookingId,
        clinician_id: booking.clinician_id,
        payment_id: payment.id,
        gross_paise: booking.payable_paise,
        tax_paise: booking.tax_paise,
        refund_paise: 0,
        sora_fee_paise: soraFeePaise,
        tds_withheld_paise: 0,
        net_payable_paise: Math.max(0, booking.payable_paise - booking.tax_paise - soraFeePaise),
        currency: booking.currency,
        settlement_mode: "manual_operational",
        settlement_status: "operational_pending",
      });
    }

    return { ...booking };
  }

  /**
   * Verifies a checkout callback using cryptographic Razorpay HMAC-SHA256 signature AND
   * authoritative server/gateway payment entity status === 'captured' (never browser claim alone).
   */
  function verifyCheckoutAndConfirmPayment({
    bookingId,
    authenticatedUserId,
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
    keySecret,
    gatewayFetchedPayment,
    soraFeePaise = 0,
    now = new Date().toISOString(),
  }) {
    const sigValid = verifyRazorpayCheckoutSignature({
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
      keySecret,
    });
    if (!sigValid) {
      throw new Error("invalid_razorpay_checkout_signature");
    }
    if (
      !gatewayFetchedPayment ||
      gatewayFetchedPayment.id !== razorpayPaymentId ||
      gatewayFetchedPayment.order_id !== razorpayOrderId
    ) {
      throw new Error("gateway_payment_order_association_mismatch");
    }
    if (gatewayFetchedPayment.status !== "captured") {
      throw new Error("payment_not_captured_on_gateway");
    }

    return confirmVerifiedPayment({
      bookingId,
      razorpayOrderId,
      razorpayPaymentId,
      amountPaise: gatewayFetchedPayment.amount,
      currency: gatewayFetchedPayment.currency,
      verifiedVia: "signature",
      expectedUserId: authenticatedUserId,
      soraFeePaise,
      now,
    });
  }

  function recordFailedPayment({
    bookingId,
    razorpayOrderId,
    failureReason = "payment_failed",
    cancelReservation = false,
    now = new Date().toISOString(),
  }) {
    const booking = bookings.get(bookingId);
    if (!booking) throw new Error("booking_not_found");

    const payment = [...payments.values()].find(
      (p) => p.booking_id === bookingId && p.razorpay_order_id === razorpayOrderId
    );
    if (!payment) throw new Error("payment_order_record_not_found");

    // Never downgrade an already captured/paid/confirmed booking on out-of-order failure events
    if (
      ["captured", "refunded", "partially_refunded"].includes(payment.status) ||
      ["confirmed", "completed"].includes(booking.status) ||
      ["paid", "refunded", "partially_refunded"].includes(booking.payment_status)
    ) {
      return { ...booking };
    }

    payment.status = "failed";
    payment.failed_at = payment.failed_at || now;
    payment.failure_reason = failureReason;

    if (cancelReservation && ["reserved", "pending_payment"].includes(booking.status)) {
      const prev = booking.status;
      assertValidBookingTransition(prev, "cancelled");
      booking.status = "cancelled";
      booking.payment_status = "failed";
      booking.cancelled_at = now;
      booking.cancelled_by_actor_type = "system";
      booking.cancellation_reason = failureReason;
      booking.reservation_expires_at = null;
      booking.updated_at = now;

      if (booking.credit_applied && booking.credit_applied_id) {
        restoreCreditInternal({
          bookingId,
          restoreReason: "failed_payment",
          idempotencyKey: `restore:payfail:${bookingId}`,
          actorType: "webhook",
          now,
        });
      }
    } else if (booking.payment_status === "pending") {
      booking.payment_status = "failed";
      booking.updated_at = now;
    }

    return { ...booking };
  }

  /**
   * Processes a signed Razorpay webhook event idempotently (`payment.captured`, `payment.failed`).
   */
  function processVerifiedConsultationWebhook({
    providerEventId,
    rawBody,
    signature,
    webhookSecret,
    soraFeePaise = 0,
    now = new Date().toISOString(),
  }) {
    if (!providerEventId || typeof providerEventId !== "string") {
      throw new Error("missing_webhook_event_id");
    }
    const valid = verifyRazorpayWebhookSignature({
      rawBody,
      signature,
      webhookSecret,
    });
    if (!valid) {
      throw new Error("invalid_razorpay_webhook_signature");
    }

    if (processedWebhookEvents.has(providerEventId)) {
      return { deduplicated: true, ...processedWebhookEvents.get(providerEventId) };
    }

    const payload = JSON.parse(rawBody);
    const eventType = payload?.event;
    const paymentEntity = payload?.payload?.payment?.entity;
    const bookingId = paymentEntity?.notes?.booking_id;
    const expectedUserId = paymentEntity?.notes?.user_id || null;

    let resultBooking = null;
    if (eventType === "payment.captured" || eventType === "order.paid") {
      resultBooking = confirmVerifiedPayment({
        bookingId,
        razorpayOrderId: paymentEntity.order_id,
        razorpayPaymentId: paymentEntity.id,
        amountPaise: paymentEntity.amount,
        currency: paymentEntity.currency,
        verifiedVia: "webhook",
        expectedUserId,
        soraFeePaise,
        now,
      });
    } else if (eventType === "payment.failed") {
      resultBooking = recordFailedPayment({
        bookingId,
        razorpayOrderId: paymentEntity.order_id,
        failureReason: paymentEntity.error_description || "payment_failed",
        cancelReservation: false,
        now,
      });
    }

    const outcome = { eventType, booking: resultBooking };
    processedWebhookEvents.set(providerEventId, outcome);
    return { deduplicated: false, ...outcome };
  }

  async function cancelBooking({
    bookingId,
    actorType = "consumer",
    actorId = null,
    reason = "consumer_requested",
    now = new Date().toISOString(),
  }) {
    if (!["consumer", "clinician", "superadmin", "system"].includes(actorType)) {
      throw new Error("invalid_cancellation_actor_type");
    }
    const booking = bookings.get(bookingId);
    if (!booking) throw new Error("booking_not_found");
    if (booking.status === "cancelled") return { ...booking };

    const prevStatus = booking.status;
    assertValidBookingTransition(prevStatus, "cancelled");
    booking.status = "cancelled";
    booking.cancelled_at = now;
    booking.cancelled_by_actor_type = actorType;
    booking.cancellation_reason = reason;
    booking.reservation_expires_at = null;
    booking.updated_at = now;

    statusHistory.push({
      booking_id: booking.id,
      from_status: prevStatus,
      to_status: "cancelled",
      reason,
      actor_type: actorType,
      actor_id: actorId,
      created_at: now,
    });

    if (booking.credit_applied && booking.credit_applied_id) {
      await withUserCreditLock(booking.user_id, async () => {
        restoreCreditInternal({
          bookingId,
          restoreReason:
            actorType === "clinician"
              ? "clinician_cancelled"
              : actorType === "superadmin"
                ? "admin_override"
                : "timely_cancellation",
          idempotencyKey: `restore:cancel:${bookingId}`,
          actorType,
          now,
        });
      });

      const settle = settlements.get(bookingId);
      if (settle) {
        if (settle.settlement_status === "reconciled") {
          settle.settlement_status = "on_hold";
        } else {
          settle.settlement_status = "cancelled";
          settle.gross_paise = 0;
          settle.net_payable_paise = 0;
        }
      }
    }

    return { ...booking };
  }

  function recordRefund({
    bookingId,
    paymentId,
    idempotencyKey,
    razorpayRefundId = null,
    amountPaise,
    currency = "INR",
    reason = "eligible_cancellation_refund",
    policyOutcome = "eligible_window",
    initiatedByActorType = "system",
    status = "processed",
    now = new Date().toISOString(),
  }) {
    assertIntegerPaise(amountPaise, "refund_amount_paise", { allowZero: false });
    if (!idempotencyKey || idempotencyKey.trim().length < 8) {
      throw new Error("invalid_refund_idempotency_key");
    }

    const booking = bookings.get(bookingId);
    if (!booking) throw new Error("booking_not_found");

    const payment = payments.get(paymentId);
    if (!payment || payment.booking_id !== bookingId) {
      throw new Error("payment_record_not_found_for_booking");
    }

    for (const r of refunds.values()) {
      if (
        r.idempotency_key === idempotencyKey.trim() ||
        (razorpayRefundId && r.razorpay_refund_id === razorpayRefundId)
      ) {
        if (r.payment_id !== paymentId || r.amount_paise !== amountPaise) {
          throw new Error("refund_idempotency_conflict");
        }
        return { ...r };
      }
    }

    if (!["captured", "partially_refunded", "refunded"].includes(payment.status)) {
      throw new Error("cannot_refund_uncaptured_payment");
    }
    if (assertIsoCurrencyCode(currency) !== payment.currency) {
      throw new Error("refund_currency_mismatch");
    }

    const existingRefunded = [...refunds.values()]
      .filter((r) => r.payment_id === paymentId && ["pending", "processed"].includes(r.status))
      .reduce((sum, r) => sum + r.amount_paise, 0);

    if (existingRefunded + amountPaise > payment.amount_paise) {
      throw new Error("refund_exceeds_captured_amount");
    }

    const refund = {
      id: `ref-${refunds.size + 1}`,
      booking_id: bookingId,
      payment_id: paymentId,
      user_id: booking.user_id,
      idempotency_key: idempotencyKey.trim(),
      razorpay_refund_id: razorpayRefundId,
      amount_paise: amountPaise,
      currency: payment.currency,
      reason,
      policy_outcome: policyOutcome,
      initiated_by_actor_type: initiatedByActorType,
      status,
      processed_at: status === "processed" ? now : null,
      created_at: now,
    };
    refunds.set(refund.id, refund);

    if (status === "processed") {
      const totalProcessed = [...refunds.values()]
        .filter((r) => r.payment_id === paymentId && r.status === "processed")
        .reduce((sum, r) => sum + r.amount_paise, 0);

      const nextStatus =
        totalProcessed >= payment.amount_paise ? "refunded" : "partially_refunded";
      payment.status = nextStatus;
      booking.payment_status = nextStatus;
      booking.updated_at = now;

      const settle = settlements.get(bookingId);
      if (settle) {
        settle.refund_paise = Math.min(settle.gross_paise, totalProcessed);
        settle.net_payable_paise = Math.max(
          0,
          settle.gross_paise -
            settle.tax_paise -
            settle.refund_paise -
            settle.sora_fee_paise -
            settle.tds_withheld_paise
        );
        if (settle.settlement_status === "reconciled") {
          settle.settlement_status = "on_hold";
        } else if (totalProcessed >= settle.gross_paise) {
          settle.settlement_status = "cancelled";
        }
      }
    }

    return { ...refund };
  }

  return {
    addAvailabilityRule,
    reserveSlot,
    releaseExpiredReservations,
    redeemCredit,
    restoreCredit,
    createPaymentOrder,
    confirmVerifiedPayment,
    verifyCheckoutAndConfirmPayment,
    recordFailedPayment,
    processVerifiedConsultationWebhook,
    cancelBooking,
    recordRefund,
    getBooking: (id) => (bookings.has(id) ? structuredClone(bookings.get(id)) : null),
    getPayment: (id) => (payments.has(id) ? structuredClone(payments.get(id)) : null),
    getRefunds: () => [...refunds.values()].map((r) => structuredClone(r)),
    getCreditLedger: () => creditLedger.map((r) => structuredClone(r)),
    getSettlements: () => [...settlements.values()].map((s) => structuredClone(s)),
    getStatusHistory: () => statusHistory.map((h) => structuredClone(h)),
  };
}
