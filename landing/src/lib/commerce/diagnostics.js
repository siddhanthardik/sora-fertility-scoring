/**
 * Shared payment failure diagnostics, E.164 phone normalization/validation,
 * and Superadmin order diagnostics classification helpers.
 */

export const COUNTRY_CALLING_CODES = [
  { code: "IN", dialCode: "+91", label: "India (+91)" },
  { code: "US", dialCode: "+1", label: "United States / Canada (+1)" },
  { code: "GB", dialCode: "+44", label: "United Kingdom (+44)" },
  { code: "AE", dialCode: "+971", label: "United Arab Emirates (+971)" },
  { code: "SG", dialCode: "+65", label: "Singapore (+65)" },
  { code: "AU", dialCode: "+61", label: "Australia (+61)" },
  { code: "DE", dialCode: "+49", label: "Germany (+49)" },
  { code: "SA", dialCode: "+966", label: "Saudi Arabia (+966)" },
  { code: "QA", dialCode: "+974", label: "Qatar (+974)" },
  { code: "MY", dialCode: "+60", label: "Malaysia (+60)" },
];

export const UNAVAILABLE_FAILURE_REASON = "Not provided by Razorpay";
export const NO_PAYMENT_ATTEMPT_EXPLANATION =
  "No payment attempt has been recorded by Razorpay for this order.";
export const ACTIVE_CREATED_PAYMENT_WINDOW_MINUTES = 15;

/**
 * Distinguishes genuinely active/in-progress payments (`authorized`, or `created` within 15 min)
 * from stale/abandoned `created` attempts so old `created` payments never block recovery indefinitely.
 */
export function isPaymentAttemptActiveInProgress(
  payment,
  now = new Date(),
  createdWindowMinutes = ACTIVE_CREATED_PAYMENT_WINDOW_MINUTES
) {
  if (!payment || typeof payment !== "object") return false;
  if (payment.status === "authorized") return true;
  if (payment.status !== "created") return false;

  const rawTs = payment.attempt_timestamp ?? payment.created_at;
  let tsMs = NaN;
  if (typeof rawTs === "number" && Number.isFinite(rawTs)) {
    tsMs = rawTs * 1000;
  } else if (rawTs) {
    tsMs = new Date(rawTs).getTime();
  }
  if (!Number.isFinite(tsMs)) return false;

  const nowMs = new Date(now).getTime();
  return nowMs - tsMs < createdWindowMinutes * 60_000;
}

/**
 * Normalize and validate a customer mobile number into E.164 format.
 * Defaults to India (+91) with strict 10-digit [6-9] validation for +91.
 */
export function normalizeAndValidatePhone({ phone, countryCode = "+91" } = {}) {
  const rawInput = String(phone || "").trim();
  const rawCode = String(countryCode || "+91").trim();
  const dialCode = rawCode.startsWith("+") ? rawCode : `+${rawCode.replace(/[^\d]/g, "")}`;

  if (!/^\+[1-9]\d{0,3}$/.test(dialCode)) {
    return {
      ok: false,
      message: "Please select a valid country calling code.",
    };
  }

  if (!rawInput) {
    return {
      ok: false,
      message: "Please enter your mobile number.",
    };
  }

  // Strip spaces, dashes, parentheses, dots
  const stripped = rawInput.replace(/[\s\-().]/g, "");

  // Handle explicit + prefix (international E.164 entered directly)
  if (stripped.startsWith("+")) {
    if (!/^\+[1-9]\d{6,14}$/.test(stripped)) {
      return {
        ok: false,
        message: "Please enter a valid international mobile number.",
      };
    }
    if (stripped.startsWith("+91")) {
      const national = stripped.slice(3);
      if (!/^[6-9]\d{9}$/.test(national)) {
        return {
          ok: false,
          message: "Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.",
        };
      }
      return {
        ok: true,
        e164: `+91${national}`,
        countryCode: "+91",
        nationalNumber: national,
      };
    }
    return {
      ok: true,
      e164: stripped,
      countryCode: dialCode,
      nationalNumber: stripped.slice(dialCode.length),
    };
  }

  // National digits only
  let digits = stripped.replace(/[^\d]/g, "");
  if (dialCode === "+91") {
    // Allow users who type 91XXXXXXXXXX or 0XXXXXXXXXX
    if (digits.length === 12 && digits.startsWith("91")) {
      digits = digits.slice(2);
    } else if (digits.length === 11 && digits.startsWith("0")) {
      digits = digits.slice(1);
    }
    if (!/^[6-9]\d{9}$/.test(digits)) {
      return {
        ok: false,
        message: "Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.",
      };
    }
    return {
      ok: true,
      e164: `+91${digits}`,
      countryCode: "+91",
      nationalNumber: digits,
    };
  }

  // Other international numbers
  digits = digits.replace(/^0+/, "");
  const e164 = `${dialCode}${digits}`;
  if (!/^\+[1-9]\d{6,14}$/.test(e164)) {
    return {
      ok: false,
      message: "Please enter a valid mobile number for the selected country code.",
    };
  }

  return {
    ok: true,
    e164,
    countryCode: dialCode,
    nationalNumber: digits,
  };
}

/**
 * Extract structured Razorpay failure diagnostics from either:
 * - Razorpay webhook / API payment entity (snake_case fields)
 * - Razorpay Checkout JS failure callback (`error: { code, description, source, step, reason, metadata }`)
 */
export function extractPaymentFailureDiagnostics(source = {}, fallbackOrderId = null) {
  const errObj = source?.error && typeof source.error === "object" ? source.error : null;
  const meta = errObj?.metadata && typeof errObj.metadata === "object" ? errObj.metadata : null;

  const razorpayPaymentId =
    source?.razorpay_payment_id ||
    source?.id ||
    meta?.payment_id ||
    null;

  const razorpayOrderId =
    source?.razorpay_order_id ||
    source?.order_id ||
    meta?.order_id ||
    fallbackOrderId ||
    null;

  const paymentMethod =
    source?.payment_method ||
    source?.method ||
    meta?.payment_method ||
    null;

  const errorCode = cleanNullableText(source?.error_code ?? errObj?.code);
  const errorDescription = cleanNullableText(source?.error_description ?? errObj?.description);
  const errorSource = cleanNullableText(source?.error_source ?? errObj?.source);
  const errorStep = cleanNullableText(source?.error_step ?? errObj?.step);
  const errorReason = cleanNullableText(source?.error_reason ?? errObj?.reason);
  const acquirer =
    source?.acquirer_data && typeof source.acquirer_data === "object" ? source.acquirer_data : null;
  const bankReferenceId = cleanNullableText(
    source?.bank_reference_id ??
      acquirer?.rrn ??
      acquirer?.upi_transaction_id ??
      acquirer?.bank_transaction_id ??
      acquirer?.auth_code ??
      meta?.bank_reference_id
  );

  let failedAt = null;
  if (source?.failed_at) {
    const parsed = new Date(source.failed_at);
    if (!Number.isNaN(parsed.getTime())) failedAt = parsed.toISOString();
  } else if (typeof source?.created_at === "number" && Number.isFinite(source.created_at)) {
    failedAt = new Date(source.created_at * 1000).toISOString();
  } else if (typeof source?.created_at === "string") {
    const parsed = new Date(source.created_at);
    if (!Number.isNaN(parsed.getTime())) failedAt = parsed.toISOString();
  }

  return {
    razorpayPaymentId: cleanNullableText(razorpayPaymentId),
    razorpayOrderId: cleanNullableText(razorpayOrderId),
    paymentMethod: cleanNullableText(paymentMethod),
    errorCode,
    errorDescription,
    errorSource,
    errorStep,
    errorReason,
    bankReferenceId,
    failedAt: failedAt || new Date().toISOString(),
  };
}

function cleanNullableText(val) {
  if (val === undefined || val === null) return null;
  const str = String(val).trim();
  return str.length > 0 ? str : null;
}

/**
 * Format a human-readable failure reason from a payment attempt or diagnostic object.
 * Never invents a reason when Razorpay provided none.
 */
export function formatPaymentFailureReason(diag = {}) {
  const raw = diag?.raw_summary && typeof diag.raw_summary === "object" ? diag.raw_summary : {};
  return (
    cleanNullableText(diag?.error_description) ||
    cleanNullableText(raw?.error_description) ||
    cleanNullableText(diag?.error_reason) ||
    cleanNullableText(raw?.error_reason) ||
    cleanNullableText(diag?.error_code) ||
    cleanNullableText(raw?.error_code) ||
    UNAVAILABLE_FAILURE_REASON
  );
}

/**
 * Build a complete Superadmin diagnostics summary for an order, clearly distinguishing:
 * - successful
 * - failed_payment
 * - abandoned_checkout
 * - pending_unknown
 */
export function buildOrderDiagnosticsSummary({
  order,
  payments = [],
  webhookEvents = [],
  recovery = null,
} = {}) {
  const sortedPayments = [...payments].sort((a, b) => {
    const attA = Number(a?.attempt_number || 0);
    const attB = Number(b?.attempt_number || 0);
    if (attA !== attB) return attB - attA;
    return new Date(b?.created_at || 0).getTime() - new Date(a?.created_at || 0).getTime();
  });

  const capturedPayment = sortedPayments.find((p) => p.status === "captured" || p.status === "refunded") || null;
  const authorizedPayment = sortedPayments.find((p) => p.status === "authorized") || null;
  const processingPayment =
    sortedPayments.find((p) => p.status === "pending" || isPaymentAttemptActiveInProgress(p)) || null;
  const staleCreatedPayment =
    sortedPayments.find((p) => p.status === "created" && !isPaymentAttemptActiveInProgress(p)) || null;
  const latestFailed = sortedPayments.find((p) => p.status === "failed") || null;
  const latestPayment = sortedPayments[0] || null;

  let classification = "pending_unknown";
  let classificationLabel = "Payment status unknown";
  let attemptState = "unknown";

  if (order?.status === "paid" || order?.status === "refunded" || capturedPayment) {
    classification = "successful";
    classificationLabel = order?.status === "refunded" ? "Payment refunded" : "Payment captured";
    attemptState = "captured";
  } else if (authorizedPayment) {
    classification = "pending_unknown";
    classificationLabel = "Payment authorized";
    attemptState = "authorized";
  } else if (processingPayment) {
    classification = "pending_unknown";
    classificationLabel = "Payment processing";
    attemptState = "processing";
  } else if (latestFailed || order?.status === "failed") {
    classification = "failed_payment";
    classificationLabel = "Payment attempted and failed";
    attemptState = "failed";
  } else if (sortedPayments.length === 0 || staleCreatedPayment) {
    attemptState = sortedPayments.length === 0 ? "no_attempt" : "unknown";
    if (
      recovery?.trigger_type === "abandoned_checkout" ||
      (order?.created_at && Date.now() - new Date(order.created_at).getTime() >= 15 * 60_000)
    ) {
      classification = "abandoned_checkout";
      classificationLabel = "No payment attempt (Abandoned checkout)";
    } else {
      classification = "pending_unknown";
      classificationLabel = sortedPayments.length === 0 ? "No payment attempt" : "Payment status unknown";
    }
  }

  let latestFailureReason = null;
  let failureReasonExplanation = null;

  if (classification === "successful") {
    latestFailureReason = latestFailed
      ? `Captured after earlier failure: ${formatPaymentFailureReason(latestFailed)}`
      : "Payment captured successfully";
  } else if (attemptState === "authorized") {
    latestFailureReason = "Payment is authorized by the bank and awaiting capture";
  } else if (attemptState === "processing") {
    latestFailureReason = "Payment attempt is currently processing";
  } else if (latestFailed) {
    latestFailureReason = formatPaymentFailureReason(latestFailed);
    if (latestFailureReason === UNAVAILABLE_FAILURE_REASON) {
      failureReasonExplanation =
        "Razorpay recorded a failed payment attempt without an error description or reason.";
    }
  } else if (recovery?.failure_reason) {
    latestFailureReason = recovery.failure_reason;
  } else if (attemptState === "no_attempt") {
    latestFailureReason = NO_PAYMENT_ATTEMPT_EXPLANATION;
    failureReasonExplanation =
      classification === "abandoned_checkout"
        ? "Customer closed or abandoned checkout before submitting a payment attempt."
        : "Use 'Reconcile with Razorpay' to fetch any payment attempts directly from Razorpay.";
  } else if (order?.status === "cancelled") {
    latestFailureReason = "Order was cancelled before payment completion";
  } else {
    latestFailureReason = "Payment status unknown";
  }

  const activeDiagPayment =
    capturedPayment || authorizedPayment || processingPayment || latestFailed || latestPayment;
  const activeRaw =
    activeDiagPayment?.raw_summary && typeof activeDiagPayment.raw_summary === "object"
      ? activeDiagPayment.raw_summary
      : {};

  return {
    classification,
    classificationLabel,
    attemptState,
    customerPhone: order?.customer_phone || null,
    paymentStatus: order?.status || "unknown",
    paymentMethod:
      activeDiagPayment?.payment_method ||
      cleanNullableText(activeRaw?.method) ||
      null,
    attemptCount: sortedPayments.length,
    latestFailureReason,
    failureReasonExplanation,
    errorCode: latestFailed?.error_code || cleanNullableText(activeRaw?.error_code) || null,
    errorSource: latestFailed?.error_source || cleanNullableText(activeRaw?.error_source) || null,
    errorStep: latestFailed?.error_step || cleanNullableText(activeRaw?.error_step) || null,
    errorReason: latestFailed?.error_reason || cleanNullableText(activeRaw?.error_reason) || null,
    bankReferenceId:
      activeDiagPayment?.bank_reference_id ||
      cleanNullableText(activeRaw?.bank_reference_id) ||
      null,
    razorpayPaymentId: activeDiagPayment?.razorpay_payment_id || null,
    webhookEventCount: webhookEvents.length,
    lastReconciledAt: order?.last_reconciled_at || null,
  };
}
