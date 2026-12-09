export const FREE_FEATURES = [
  "basic_profile",
  "basic_cycle",
  "basic_journal",
  "basic_timeline",
  "free_guides",
];

export const PREMIUM_FEATURES = [
  "advanced_cycle_insights",
  "appointment_prep_summary",
  "member_learning_guides",
];

export const DEFAULT_MEMBERSHIP_PLANS = [
  {
    id: "fallback-free",
    slug: "free",
    name: "SORA Free Account",
    tier_code: "free",
    description:
      "Private personal fertility journal, basic cycle records, daily check-ins, and free educational tools.",
    is_active: true,
    benefits: [
      "Private personal profile and data export",
      "Cycle date logging and basic calendar view",
      "Daily symptom, mood, and energy journal",
      "Basic chronological timeline",
      "Free educational guides and calculators",
    ],
    access_rules: {
      tier: "free",
      features: FREE_FEATURES,
    },
    display_order: 1,
  },
  {
    id: "fallback-premium",
    slug: "premium",
    name: "SORA+ Membership",
    tier_code: "premium",
    description:
      "Expanded cycle pattern insights, appointment preparation summaries, and member-only fertility education guides.",
    is_active: true,
    benefits: [
      "Everything in SORA Free Account",
      "Server-verified cycle length & symptom pattern insights",
      "Structured appointment preparation summary",
      "Member-only fertility & IVF preparation guides",
    ],
    access_rules: {
      tier: "premium",
      features: [...FREE_FEATURES, ...PREMIUM_FEATURES],
    },
    display_order: 2,
  },
];

export const FREE_LEARNING_GUIDES = [
  {
    id: "guide-cycle-basics",
    slug: "understanding-cycle-tracking",
    tier: "free",
    title: "Understanding Cycle Tracking & Personal Logs",
    summary:
      "How consistent period-start dates and daily symptom notes help you prepare clearer questions for your fertility specialist.",
    sections: [
      "Record Day 1 as the first day of full menstrual flow rather than light spotting.",
      "Track sleep, energy, and recurring discomfort alongside cycle days to spot patterns over 3+ cycles.",
      "Remember that personal calendar logs summarize past dates and are not a clinical diagnosis.",
    ],
  },
  {
    id: "guide-first-consult",
    slug: "preparing-for-first-fertility-visit",
    tier: "free",
    title: "Preparing for Your First Fertility Consultation",
    summary:
      "A practical checklist of documents, timeline dates, and questions to bring to an initial appointment.",
    sections: [
      "Gather recent lab reports, thyroid/AMH panels, and ultrasound summaries in your private Document Vault.",
      "Note your last 3 cycle start dates and any current supplements or medications.",
    ],
  },
];

export const PREMIUM_LEARNING_GUIDES = [
  {
    id: "member-ivf-prep",
    slug: "structured-ivf-cycle-preparation",
    tier: "premium",
    requiredFeature: "member_learning_guides",
    title: "Structured IVF Cycle Preparation Workbook",
    summary:
      "Member-only walkthrough on organizing stimulation schedules, baseline scan questions, and medication logs.",
    sections: [
      "Pre-cycle baseline checklist: confirming recent infectious screening, hormone panel dates, and consent forms.",
      "Medication log structure: recording exact clinic-prescribed timing windows and injection site rotation notes.",
      "Trigger-day & retrieval readiness: transport logistics, fasting instructions from your clinic, and post-retrieval check-in prompts.",
    ],
  },
  {
    id: "member-lab-literacy",
    slug: "interpreting-fertility-lab-terminology",
    tier: "premium",
    requiredFeature: "member_learning_guides",
    title: "Fertility Lab Terminology: AMH, AFC & Hormone Context",
    summary:
      "Member-only reference explaining common hormone and ultrasound terms so you can have more informed clinic discussions.",
    sections: [
      "AMH (Anti-Müllerian Hormone) reflects ovarian reserve markers alongside antral follicle count (AFC), not a standalone pregnancy guarantee.",
      "Cycle-day 2/3 FSH, LH, and Estradiol levels are interpreted together by your clinician relative to your baseline scan.",
    ],
  },
];

export function normalizePlanSlug(raw) {
  if (typeof raw !== "string") return "";
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 64);
}

export function validatePlanPayload(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, message: "Invalid plan payload." };
  }

  const slug = normalizePlanSlug(body.slug);
  if (!slug || slug.length < 2) {
    return { ok: false, message: "Valid plan slug is required (e.g., free, premium, plus)." };
  }

  const name = typeof body.name === "string" ? body.name.trim().slice(0, 120) : "";
  if (!name) {
    return { ok: false, message: "Plan name is required." };
  }

  const tier_code =
    typeof body.tier_code === "string" && body.tier_code.trim()
      ? normalizePlanSlug(body.tier_code)
      : slug;

  const description =
    typeof body.description === "string" ? body.description.trim().slice(0, 1000) : "";

  const is_active = body.is_active !== false;

  const benefits = Array.isArray(body.benefits)
    ? body.benefits
        .filter((b) => typeof b === "string" && b.trim())
        .map((b) => b.trim().slice(0, 240))
        .slice(0, 20)
    : typeof body.benefits === "string"
    ? body.benefits
        .split(/\r?\n/)
        .map((b) => b.trim().slice(0, 240))
        .filter(Boolean)
        .slice(0, 20)
    : [];

  let features = FREE_FEATURES;
  if (body.access_rules && typeof body.access_rules === "object" && Array.isArray(body.access_rules.features)) {
    features = body.access_rules.features
      .filter((f) => typeof f === "string" && f.trim())
      .map((f) => f.trim().slice(0, 80))
      .slice(0, 30);
  } else if (Array.isArray(body.features)) {
    features = body.features
      .filter((f) => typeof f === "string" && f.trim())
      .map((f) => f.trim().slice(0, 80))
      .slice(0, 30);
  } else if (tier_code === "premium") {
    features = [...FREE_FEATURES, ...PREMIUM_FEATURES];
  }

  let monthly_price_inr = null;
  if (body.monthly_price_inr !== undefined && body.monthly_price_inr !== null && body.monthly_price_inr !== "") {
    const parsedMonthly = Number(body.monthly_price_inr);
    if (!Number.isFinite(parsedMonthly) || parsedMonthly < 0 || !Number.isInteger(parsedMonthly)) {
      return { ok: false, message: "Monthly INR price must be a non-negative integer." };
    }
    monthly_price_inr = parsedMonthly;
  }

  let quarterly_price_inr = null;
  if (
    body.quarterly_price_inr !== undefined &&
    body.quarterly_price_inr !== null &&
    body.quarterly_price_inr !== ""
  ) {
    const parsedQuarterly = Number(body.quarterly_price_inr);
    if (!Number.isFinite(parsedQuarterly) || parsedQuarterly < 0 || !Number.isInteger(parsedQuarterly)) {
      return { ok: false, message: "Quarterly INR price must be a non-negative integer." };
    }
    quarterly_price_inr = parsedQuarterly;
  }

  const allowedIntervals = ["monthly", "quarterly"];
  const billing_intervals = Array.isArray(body.billing_intervals)
    ? body.billing_intervals.filter((i) => allowedIntervals.includes(i))
    : tier_code === "free"
    ? []
    : ["monthly", "quarterly"];

  const razorpay_plan_id_monthly =
    typeof body.razorpay_plan_id_monthly === "string" && body.razorpay_plan_id_monthly.trim()
      ? body.razorpay_plan_id_monthly.trim().slice(0, 80)
      : null;
  const razorpay_plan_id_quarterly =
    typeof body.razorpay_plan_id_quarterly === "string" && body.razorpay_plan_id_quarterly.trim()
      ? body.razorpay_plan_id_quarterly.trim().slice(0, 80)
      : null;

  const display_order = Number.isInteger(Number(body.display_order))
    ? Math.max(0, Math.min(999, Number(body.display_order)))
    : 0;

  return {
    ok: true,
    value: {
      slug,
      name,
      tier_code,
      description,
      is_active,
      benefits,
      access_rules: {
        tier: tier_code,
        features,
        monthly_price_inr,
        quarterly_price_inr,
        billing_intervals,
        razorpay_plan_id_monthly,
        razorpay_plan_id_quarterly,
      },
      display_order,
    },
  };
}

export function validateMembershipGrantPayload(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, message: "Invalid membership grant payload." };
  }

  const userId = typeof body.userId === "string" ? body.userId.trim() : "";
  if (!userId) {
    return { ok: false, message: "Target userId is required." };
  }

  const planSlug = normalizePlanSlug(body.planSlug || "");
  if (!planSlug) {
    return { ok: false, message: "Valid planSlug is required." };
  }

  const startsAtDate = body.startsAt ? new Date(body.startsAt) : new Date();
  if (Number.isNaN(startsAtDate.getTime())) {
    return { ok: false, message: "Invalid startsAt timestamp." };
  }

  let expiresAtIso = null;
  if (body.expiresAt !== undefined && body.expiresAt !== null && body.expiresAt !== "") {
    const expDate = new Date(body.expiresAt);
    if (Number.isNaN(expDate.getTime())) {
      return { ok: false, message: "Invalid expiresAt timestamp." };
    }
    if (expDate.getTime() <= startsAtDate.getTime()) {
      return { ok: false, message: "Expiry date must be later than start date." };
    }
    expiresAtIso = expDate.toISOString();
  }

  const notes =
    typeof body.notes === "string" ? body.notes.trim().slice(0, 500) || null : null;

  return {
    ok: true,
    value: {
      userId,
      planSlug,
      startsAt: startsAtDate.toISOString(),
      expiresAt: expiresAtIso,
      notes,
    },
  };
}
