/**
 * Pure, non-fabricating helpers for Consumer Panel cycle, fertility & wellness visualizations.
 * Clearly distinguishes three certainty levels:
 *   1. Recorded: actual period dates, symptoms, and test results entered by the user
 *   2. Estimated: historical-average predictions (requires >= 2 valid recorded cycles)
 *   3. Confirmed observation: logged ovulation test or clinician-confirmed finding
 *
 * Distinct cycle states:
 *   - NO_CYCLE_DATA: no valid period records exist
 *   - INSUFFICIENT_HISTORY: records exist, but < 2 valid recorded cycles for predictions
 *   - UPCOMING_PERIOD: a recorded period start exists in the future (> todayIso)
 *   - ACTIVE_CYCLE: latest valid recorded period start <= todayIso and ongoing cycle can be calculated
 */

export const CYCLE_STATES = {
  ACTIVE_CYCLE: "ACTIVE_CYCLE",
  UPCOMING_PERIOD: "UPCOMING_PERIOD",
  NO_CYCLE_DATA: "NO_CYCLE_DATA",
  INSUFFICIENT_HISTORY: "INSUFFICIENT_HISTORY",
};

export function parseIsoDate(iso) {
  if (!iso || typeof iso !== "string") return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const d = new Date(Date.UTC(year, month - 1, day));
  if (
    Number.isNaN(d.getTime()) ||
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month - 1 ||
    d.getUTCDate() !== day
  ) {
    return null;
  }
  return d;
}

/**
 * Formats a Date object as local calendar YYYY-MM-DD (avoiding UTC shifts around midnight).
 */
export function formatLocalIsoDate(dateObj = new Date()) {
  if (!(dateObj instanceof Date) || Number.isNaN(dateObj.getTime())) return "";
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatUtcIsoDate(dateObj) {
  if (!(dateObj instanceof Date) || Number.isNaN(dateObj.getTime())) return "";
  const y = dateObj.getUTCFullYear();
  const m = String(dateObj.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function diffDaysCalendar(laterIso, earlierIso) {
  const a = parseIsoDate(laterIso);
  const b = parseIsoDate(earlierIso);
  if (!a || !b) return null;
  return Math.round((a.getTime() - b.getTime()) / (24 * 60 * 60 * 1000));
}

// Keep alias for any external callers
export const diffDaysUtc = diffDaysCalendar;

export function addDaysIso(iso, days) {
  const d = parseIsoDate(iso);
  if (!d || !Number.isFinite(days)) return null;
  const next = new Date(d.getTime() + days * 24 * 60 * 60 * 1000);
  return formatUtcIsoDate(next);
}

export function formatShortDisplayDate(iso) {
  const d = parseIsoDate(iso);
  if (!d) return "—";
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

export function formatFullDisplayDate(iso) {
  const d = parseIsoDate(iso);
  if (!d) return "—";
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export const formatDisplayDate = formatFullDisplayDate;

export function formatDateRangeDisplay(startIso, endIso) {
  const start = parseIsoDate(startIso);
  const end = parseIsoDate(endIso);
  if (!start) return "—";
  if (!end) return formatFullDisplayDate(startIso);
  if (start.getUTCFullYear() === end.getUTCFullYear()) {
    return `${formatShortDisplayDate(startIso)} – ${formatFullDisplayDate(endIso)}`;
  }
  return `${formatFullDisplayDate(startIso)} – ${formatFullDisplayDate(endIso)}`;
}

export const PHASE_EDUCATION = {
  menstrual: {
    id: "menstrual",
    name: "Menstrual Phase",
    shortName: "Menstrual",
    color: "#BD6578",
    tint: "#F8ECEE",
    summary:
      "Your uterine lining is shedding, marking Day 1 of a new cycle. Hormone levels are typically at their baseline.",
    commonExperiences: [
      "Uterine cramping or pelvic heaviness",
      "Lower energy or fatigue during heavier flow days",
      "Changes in sleep or digestion",
    ],
    whatToRecord: [
      "Period start and end dates",
      "Flow intensity (spotting, light, moderate, heavy)",
      "Cramping severity and energy level",
    ],
    guidanceTitle: "Rest, track flow, and establish Day 1",
    guidanceText:
      "Recording your first day of full flow helps refine your personal cycle history over time without relying on generic 28-day assumptions.",
    resources: [
      { label: "Period Calculator", href: "/tools/period-calculator" },
      { label: "Cycle Records", href: "/my-journey/cycle" },
    ],
  },
  follicular: {
    id: "follicular",
    name: "Follicular Phase",
    shortName: "Follicular",
    color: "#E8A0B0",
    tint: "#FDF3F5",
    summary:
      "Following menstruation, follicles in the ovary mature as estrogen rises and the uterine lining begins to rebuild.",
    commonExperiences: [
      "Gradually rising energy and clearer focus",
      "Changes in cervical mucus as ovulation approaches",
      "Lighter mood compared to late luteal days",
    ],
    whatToRecord: [
      "Daily energy and mood check-ins",
      "Cervical mucus changes (creamy, watery, egg-white)",
      "Early ovulation test strips as the fertile window approaches",
    ],
    guidanceTitle: "Prepare for your fertile window",
    guidanceText:
      "As estrogen rises later in the follicular phase, noticing cervical mucus changes or starting LH test strips can help you spot your personal fertile window.",
    resources: [
      { label: "Ovulation Calculator", href: "/tools/ovulation-calculator" },
      { label: "Fertility Assessment", href: "/fertility-assessment" },
    ],
  },
  ovulation: {
    id: "ovulation",
    name: "Ovulation Phase",
    shortName: "Ovulation",
    color: "#A47BB8",
    tint: "#F4EEF8",
    summary:
      "An LH surge triggers the release of an egg from the ovary. Pregnancy is most likely during the days leading up to and including ovulation.",
    commonExperiences: [
      "Clear, stretchy cervical mucus",
      "Mild one-sided pelvic twinge (mittelschmerz)",
      "Heightened energy or libido for some individuals",
    ],
    whatToRecord: [
      "Ovulation test (LH strip) results — Positive, High, or Negative",
      "Cervical mucus observations",
      "Any pelvic tenderness or spotting",
    ],
    guidanceTitle: "Distinguish estimates from observations",
    guidanceText:
      "Calendar ovulation dates are estimates. Logging an LH ovulation test result provides an observation of a hormone surge, though it cannot independently confirm egg release.",
    resources: [
      { label: "Record Ovulation Test", href: "/my-journey/journal" },
      { label: "SORA Articles & Education", href: "/blog" },
    ],
  },
  luteal: {
    id: "luteal",
    name: "Luteal Phase",
    shortName: "Luteal",
    color: "#668B79",
    tint: "#EDF2EE",
    summary:
      "After ovulation, progesterone rises to support the uterine lining. If pregnancy does not occur, hormone levels fall before the next period.",
    commonExperiences: [
      "Breast tenderness or mild bloating",
      "Shifts in mood, appetite, or sleep quality",
      "Lower energy in the days just before menstruation",
    ],
    whatToRecord: [
      "Daily mood, sleep disruption, and physical symptoms",
      "Any spotting before your next period",
      "Medications or supplements taken",
    ],
    guidanceTitle: "Track late-cycle symptoms calmly",
    guidanceText:
      "Logging energy, mood, and premenstrual symptoms helps you and your clinician spot patterns across cycles.",
    resources: [
      { label: "Daily Journal", href: "/my-journey/journal" },
      { label: "PCOS Assessment", href: "/pcos-assessment" },
    ],
  },
};

export function extractOvulationObservations(journal = []) {
  if (!Array.isArray(journal)) return [];
  const observations = [];
  for (const entry of journal) {
    if (!entry?.entry_date) continue;
    const symptoms = Array.isArray(entry.symptoms) ? entry.symptoms : [];
    const testTag = symptoms.find((s) =>
      String(s).toLowerCase().startsWith("ovulation test:")
    );
    if (testTag) {
      const rawResult = testTag.split(":").slice(1).join(":").trim();
      const norm = rawResult.toLowerCase();
      observations.push({
        date: entry.entry_date,
        result: rawResult || "Recorded",
        isPositive: norm === "positive" || norm === "peak" || norm === "high",
        notes: entry.notes || "",
      });
    }
  }
  return observations.sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

export function computeCycleAnalytics(
  cycles = [],
  todayIso = formatLocalIsoDate(new Date()),
  journal = [],
  profile = null
) {
  const validCycles = [...(Array.isArray(cycles) ? cycles : [])]
    .filter((c) => Boolean(parseIsoDate(c?.period_start)))
    .sort((a, b) => String(a.period_start).localeCompare(String(b.period_start)));

  // Separate past/current cycles (<= todayIso) from future-dated cycles (> todayIso)
  const pastOrCurrentCycles = validCycles.filter((c) => c.period_start <= todayIso);
  const futureCycles = validCycles.filter((c) => c.period_start > todayIso);

  const lastPastCycle =
    pastOrCurrentCycles.length > 0
      ? pastOrCurrentCycles[pastOrCurrentCycles.length - 1]
      : null;
  const nextUpcomingRecordedCycle = futureCycles.length > 0 ? futureCycles[0] : null;

  const profileAnchorStart =
    !lastPastCycle &&
    profile?.last_period_start &&
    parseIsoDate(profile.last_period_start) &&
    profile.last_period_start <= todayIso
      ? profile.last_period_start
      : null;

  const effectiveAnchorCycle =
    lastPastCycle ||
    (profileAnchorStart
      ? { period_start: profileAnchorStart, period_end: null, isFromProfile: true }
      : null);

  // Compute valid historical cycle intervals across all consecutive valid cycles
  const lengthSeries = [];
  for (let i = 1; i < validCycles.length; i += 1) {
    const prev = validCycles[i - 1];
    const curr = validCycles[i];
    const days = diffDaysCalendar(curr.period_start, prev.period_start);
    if (days !== null && days >= 14 && days <= 90) {
      lengthSeries.push({
        cycleNumber: lengthSeries.length + 1,
        cycleId: prev.id || null,
        nextCycleId: curr.id || null,
        label: `Cycle ${lengthSeries.length + 1}`,
        shortDate: formatShortDisplayDate(prev.period_start),
        startDate: prev.period_start,
        endDate: curr.period_start,
        nextStartDate: curr.period_start,
        cycleLength: days,
      });
    }
  }

  const observedIntervalsCount = lengthSeries.length;
  const hasReliablePersonalAverage = observedIntervalsCount >= 2;
  const observedIntervalDays =
    observedIntervalsCount === 1 ? lengthSeries[0].cycleLength : null;

  const rawReportedCycleLen = Number(profile?.usual_cycle_length);
  const reportedUsualCycleLength =
    profile?.usual_cycle_length !== null &&
    profile?.usual_cycle_length !== undefined &&
    profile?.usual_cycle_length !== "" &&
    Number.isInteger(rawReportedCycleLen) &&
    rawReportedCycleLen >= 14 &&
    rawReportedCycleLen <= 90
      ? rawReportedCycleLen
      : null;

  let predictionSource = "none";
  let averageCycleLength = null;
  if (observedIntervalsCount >= 2) {
    predictionSource = "recorded_history";
    averageCycleLength = Math.round(
      lengthSeries.reduce((sum, item) => sum + item.cycleLength, 0) / lengthSeries.length
    );
  } else if (observedIntervalsCount === 1) {
    predictionSource = "single_observed_interval";
    averageCycleLength = lengthSeries[0].cycleLength;
  } else if (reportedUsualCycleLength !== null && effectiveAnchorCycle) {
    predictionSource = "user_reported";
    averageCycleLength = reportedUsualCycleLength;
  }

  const isUserReportedEstimate = predictionSource === "user_reported";
  const hasSufficientPredictionData = Boolean(
    averageCycleLength !== null &&
      (observedIntervalsCount >= 1 || (effectiveAnchorCycle && reportedUsualCycleLength !== null))
  );

  let cycleVariationDays = null;
  let regularityLabel = null;
  if (lengthSeries.length >= 2) {
    const lengths = lengthSeries.map((l) => l.cycleLength);
    cycleVariationDays = Math.max(...lengths) - Math.min(...lengths);
    if (cycleVariationDays <= 4) regularityLabel = "Consistent";
    else if (cycleVariationDays <= 7) regularityLabel = "Moderate variation";
    else regularityLabel = "Irregular";
  }

  // Determine cycle state strictly without treating a future period start as an active cycle start
  let cycleState = CYCLE_STATES.NO_CYCLE_DATA;
  let currentCycleDay = null;

  if (validCycles.length === 0 && !effectiveAnchorCycle) {
    cycleState = CYCLE_STATES.NO_CYCLE_DATA;
  } else if (nextUpcomingRecordedCycle) {
    // A future period start is recorded -> UPCOMING_PERIOD (never use future date as active cycle start)
    cycleState = CYCLE_STATES.UPCOMING_PERIOD;
  } else if (effectiveAnchorCycle) {
    const rawCycleDay = diffDaysCalendar(todayIso, effectiveAnchorCycle.period_start);
    if (rawCycleDay !== null && rawCycleDay >= 0 && rawCycleDay <= 90) {
      currentCycleDay = rawCycleDay + 1;
      cycleState = hasSufficientPredictionData
        ? CYCLE_STATES.ACTIVE_CYCLE
        : CYCLE_STATES.INSUFFICIENT_HISTORY;
    } else {
      cycleState = CYCLE_STATES.INSUFFICIENT_HISTORY;
    }
  } else {
    cycleState = CYCLE_STATES.INSUFFICIENT_HISTORY;
  }

  // Anchor predictions:
  // - If UPCOMING_PERIOD, anchor next period to the recorded upcoming period start.
  // - If ACTIVE_CYCLE, anchor to effectiveAnchorCycle + averageCycleLength.
  const anchorCycle =
    cycleState === CYCLE_STATES.UPCOMING_PERIOD
      ? nextUpcomingRecordedCycle
      : effectiveAnchorCycle;

  const estimatedNextPeriodStart =
    cycleState === CYCLE_STATES.UPCOMING_PERIOD
      ? nextUpcomingRecordedCycle.period_start
      : effectiveAnchorCycle && hasSufficientPredictionData && averageCycleLength !== null
      ? addDaysIso(effectiveAnchorCycle.period_start, averageCycleLength)
      : null;

  const estimatedOvulationDate =
    estimatedNextPeriodStart && hasSufficientPredictionData && averageCycleLength >= 21
      ? addDaysIso(estimatedNextPeriodStart, -14)
      : null;

  const fertileWindowStart = estimatedOvulationDate
    ? addDaysIso(estimatedOvulationDate, -5)
    : null;
  const fertileWindowEnd = estimatedOvulationDate || null;

  const ovulationObservations = extractOvulationObservations(journal);
  const currentCycleObservations = effectiveAnchorCycle
    ? ovulationObservations.filter((obs) => obs.date >= effectiveAnchorCycle.period_start)
    : ovulationObservations;
  const latestOvulationTest = currentCycleObservations[0] || null;
  const latestPositiveOvulationTest =
    currentCycleObservations.find((obs) => obs.isPositive) || null;

  // Build phases ONLY for an active/past cycle (never highlight a future cycle's phases as current before it starts)
  const phases = [];
  if (cycleState !== CYCLE_STATES.UPCOMING_PERIOD && effectiveAnchorCycle) {
    const menstrualStart = effectiveAnchorCycle.period_start;
    const menstrualEnd =
      effectiveAnchorCycle.period_end && effectiveAnchorCycle.period_end >= menstrualStart
        ? effectiveAnchorCycle.period_end
        : addDaysIso(menstrualStart, 4);

    phases.push({
      id: "menstrual",
      name: "Menstrual",
      startDate: menstrualStart,
      endDate: menstrualEnd,
      isEstimate: !effectiveAnchorCycle.period_end,
    });

    if (estimatedOvulationDate && estimatedNextPeriodStart) {
      const follicularStart = addDaysIso(menstrualEnd, 1);
      const follicularEnd = addDaysIso(estimatedOvulationDate, -1);
      if (follicularStart && follicularEnd && follicularStart <= follicularEnd) {
        phases.push({
          id: "follicular",
          name: "Follicular",
          startDate: follicularStart,
          endDate: follicularEnd,
          isEstimate: true,
        });
      }

      phases.push({
        id: "ovulation",
        name: "Ovulation",
        startDate: estimatedOvulationDate,
        endDate: estimatedOvulationDate,
        isEstimate: true,
      });

      const lutealStart = addDaysIso(estimatedOvulationDate, 1);
      const lutealEnd = addDaysIso(estimatedNextPeriodStart, -1);
      if (lutealStart && lutealEnd && lutealStart <= lutealEnd) {
        phases.push({
          id: "luteal",
          name: "Luteal",
          startDate: lutealStart,
          endDate: lutealEnd,
          isEstimate: true,
        });
      }
    }
  }

  let currentPhase = null;
  if (
    cycleState !== CYCLE_STATES.UPCOMING_PERIOD &&
    phases.length > 0 &&
    currentCycleDay !== null
  ) {
    currentPhase =
      phases.find((p) => todayIso >= p.startDate && todayIso <= p.endDate) || null;
  }

  const daysUntilUpcomingPeriod = nextUpcomingRecordedCycle
    ? diffDaysCalendar(nextUpcomingRecordedCycle.period_start, todayIso)
    : null;
  const daysUntilOvulation = estimatedOvulationDate
    ? diffDaysCalendar(estimatedOvulationDate, todayIso)
    : null;
  const daysUntilNextPeriod = estimatedNextPeriodStart
    ? diffDaysCalendar(estimatedNextPeriodStart, todayIso)
    : null;

  const isInFertileWindow = Boolean(
    cycleState !== CYCLE_STATES.UPCOMING_PERIOD &&
      fertileWindowStart &&
      fertileWindowEnd &&
      todayIso >= fertileWindowStart &&
      todayIso <= fertileWindowEnd
  );
  const daysUntilFertileStart = fertileWindowStart
    ? diffDaysCalendar(fertileWindowStart, todayIso)
    : null;
  const daysRemainingInFertileWindow =
    isInFertileWindow && fertileWindowEnd
      ? diffDaysCalendar(fertileWindowEnd, todayIso) + 1
      : null;

  return {
    cycleState,
    totalCycles: validCycles.length,
    latestCycle: lastPastCycle,
    lastPastCycle,
    effectiveAnchorCycle,
    upcomingPeriodCycle: nextUpcomingRecordedCycle,
    anchorCycle,
    currentCycleDay,
    hasSufficientPredictionData,
    predictionSource,
    isUserReportedEstimate,
    hasReliablePersonalAverage,
    observedIntervalsCount,
    observedIntervalDays,
    reportedUsualCycleLength,
    lengthSeries,
    averageCycleLength,
    cycleVariationDays,
    regularityLabel,
    estimatedNextPeriodStart,
    estimatedOvulationDate,
    fertileWindowStart,
    fertileWindowEnd,
    isInFertileWindow,
    daysUntilUpcomingPeriod,
    daysUntilFertileStart,
    daysRemainingInFertileWindow,
    daysUntilOvulation,
    daysUntilNextPeriod,
    phases,
    currentPhase,
    ovulationObservations,
    latestOvulationTest,
    latestPositiveOvulationTest,
  };
}

export function computeWellnessAnalytics(
  journal = [],
  rangeDays = 30,
  todayIso = formatLocalIsoDate(new Date())
) {
  const safeRange = Number(rangeDays) || 30;
  const cutoffIso = addDaysIso(todayIso, -(safeRange - 1));
  const filtered = [...(Array.isArray(journal) ? journal : [])]
    .filter(
      (entry) =>
        entry?.entry_date &&
        (!cutoffIso || entry.entry_date >= cutoffIso) &&
        entry.entry_date <= todayIso
    )
    .sort((a, b) => String(a.entry_date).localeCompare(String(b.entry_date)));

  const entryByDate = new Map();
  for (const entry of filtered) {
    entryByDate.set(entry.entry_date, entry);
  }

  const energySeries = filtered
    .filter(
      (e) =>
        e.energy_level !== null &&
        e.energy_level !== undefined &&
        e.energy_level !== "" &&
        Number.isFinite(Number(e.energy_level))
    )
    .map((e) => ({
      entryId: e.id || null,
      date: e.entry_date,
      label: formatShortDisplayDate(e.entry_date),
      energy: Number(e.energy_level),
      mood: e.mood || "Not logged",
      symptoms: Array.isArray(e.symptoms) ? e.symptoms : [],
    }));

  // Build continuous calendar-date series so missing days remain null (rendered as gaps, never zero)
  const dailySeries = [];
  if (filtered.length > 0) {
    const startIso = filtered[0].entry_date;
    const endIso = filtered[filtered.length - 1].entry_date;
    const spanDays = Math.min(90, Math.max(0, diffDaysCalendar(endIso, startIso) || 0));
    for (let offset = 0; offset <= spanDays; offset += 1) {
      const iso = addDaysIso(startIso, offset);
      if (!iso) continue;
      const entry = entryByDate.get(iso) || null;
      const hasEnergy =
        entry &&
        entry.energy_level !== null &&
        entry.energy_level !== undefined &&
        entry.energy_level !== "" &&
        Number.isFinite(Number(entry.energy_level));
      const symptomList = entry && Array.isArray(entry.symptoms) ? entry.symptoms : [];
      dailySeries.push({
        date: iso,
        label: formatShortDisplayDate(iso),
        hasEntry: Boolean(entry),
        entryId: entry?.id || null,
        energy: hasEnergy ? Number(entry.energy_level) : null,
        symptomCount: entry ? symptomList.length : null,
        mood: entry?.mood || null,
        symptoms: symptomList,
        notes: entry?.notes || "",
      });
    }
  }

  const avgEnergy =
    energySeries.length > 0
      ? Number(
          (energySeries.reduce((sum, e) => sum + e.energy, 0) / energySeries.length).toFixed(1)
        )
      : null;

  const moodCountsMap = new Map();
  const symptomCountsMap = new Map();

  for (const entry of filtered) {
    const m = String(entry.mood || "").trim();
    if (m) {
      moodCountsMap.set(m, (moodCountsMap.get(m) || 0) + 1);
    }
    if (Array.isArray(entry.symptoms)) {
      for (const sym of entry.symptoms) {
        const clean = String(sym || "").trim();
        if (clean) {
          symptomCountsMap.set(clean, (symptomCountsMap.get(clean) || 0) + 1);
        }
      }
    }
  }

  const moodCounts = [...moodCountsMap.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  const symptomCounts = [...symptomCountsMap.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  return {
    entryCount: filtered.length,
    avgEnergy,
    energySeries,
    dailySeries,
    moodCounts,
    symptomCounts,
  };
}

/**
 * Builds proportional 4-phase SVG donut wheel segments from cycleAnalytics without
 * inventing dates when insufficient history exists or highlighting future cycles as active.
 */
export function buildCycleWheelSegments(
  cycleAnalytics,
  todayIso = formatLocalIsoDate(new Date())
) {
  const {
    cycleState,
    phases = [],
    currentPhase,
    currentCycleDay,
    averageCycleLength,
    lastPastCycle,
    upcomingPeriodCycle,
    estimatedOvulationDate,
    hasSufficientPredictionData,
  } = cycleAnalytics || {};

  const isUpcoming = cycleState === CYCLE_STATES.UPCOMING_PERIOD;
  const isActive = cycleState === CYCLE_STATES.ACTIVE_CYCLE;

  // Determine phase durations and dates
  let rawSpecs = [];

  if (isActive && phases.length >= 2) {
    rawSpecs = ["menstrual", "follicular", "ovulation", "luteal"].map((id) => {
      const p = phases.find((item) => item.id === id);
      const durationDays = p
        ? Math.max(1, (diffDaysCalendar(p.endDate, p.startDate) ?? 0) + 1)
        : id === "ovulation"
        ? 1
        : 5;
      return {
        id,
        startDate: p?.startDate || null,
        endDate: p?.endDate || null,
        durationDays,
        isEstimate: p ? p.isEstimate : true,
        hasDates: Boolean(p),
      };
    });
  } else if (isUpcoming && upcomingPeriodCycle && averageCycleLength >= 21) {
    // Build prospective phase proportions from the recorded upcoming cycle without marking any phase active
    const mStart = upcomingPeriodCycle.period_start;
    const mEnd =
      upcomingPeriodCycle.period_end && upcomingPeriodCycle.period_end >= mStart
        ? upcomingPeriodCycle.period_end
        : addDaysIso(mStart, 4);
    const nextEnd = addDaysIso(mStart, averageCycleLength);
    const estOv = addDaysIso(nextEnd, -14);
    const mDays = Math.max(1, (diffDaysCalendar(mEnd, mStart) ?? 4) + 1);
    const fDays = Math.max(1, (diffDaysCalendar(addDaysIso(estOv, -1), addDaysIso(mEnd, 1)) ?? 7) + 1);
    const oDays = 1;
    const lDays = Math.max(1, averageCycleLength - mDays - fDays - oDays);

    rawSpecs = [
      { id: "menstrual", startDate: mStart, endDate: mEnd, durationDays: mDays, isEstimate: !upcomingPeriodCycle.period_end, hasDates: true },
      { id: "follicular", startDate: addDaysIso(mEnd, 1), endDate: addDaysIso(estOv, -1), durationDays: fDays, isEstimate: true, hasDates: true },
      { id: "ovulation", startDate: estOv, endDate: estOv, durationDays: oDays, isEstimate: true, hasDates: true },
      { id: "luteal", startDate: addDaysIso(estOv, 1), endDate: addDaysIso(nextEnd, -1), durationDays: lDays, isEstimate: true, hasDates: true },
    ];
  } else {
    // Insufficient history or no data: proportional educational segments, no invented dates
    const mRecorded = lastPastCycle
      ? Math.max(
          1,
          lastPastCycle.period_end && lastPastCycle.period_end >= lastPastCycle.period_start
            ? (diffDaysCalendar(lastPastCycle.period_end, lastPastCycle.period_start) ?? 4) + 1
            : 5
        )
      : 5;
    const mStart = lastPastCycle?.period_start || null;
    const mEnd = lastPastCycle?.period_end || (mStart ? addDaysIso(mStart, 4) : null);
    rawSpecs = [
      {
        id: "menstrual",
        startDate: mStart,
        endDate: mEnd,
        durationDays: mRecorded,
        isEstimate: !lastPastCycle?.period_end,
        hasDates: Boolean(mStart),
      },
      { id: "follicular", startDate: null, endDate: null, durationDays: 8, isEstimate: true, hasDates: false },
      { id: "ovulation", startDate: null, endDate: null, durationDays: 2, isEstimate: true, hasDates: false },
      { id: "luteal", startDate: null, endDate: null, durationDays: 13, isEstimate: true, hasDates: false },
    ];
  }

  const totalDays = rawSpecs.reduce((sum, s) => sum + s.durationDays, 0) || 28;
  const gapDeg = 5; // subtle gap between rounded arc ends

  let cursorDay = 0;
  const segments = rawSpecs.map((spec) => {
    const edu = PHASE_EDUCATION[spec.id];
    const rawStartAngle = (cursorDay / totalDays) * 360;
    cursorDay += spec.durationDays;
    const rawEndAngle = (cursorDay / totalDays) * 360;

    // Ensure minimum visible arc for 1-day ovulation segment while preserving proportions
    const span = rawEndAngle - rawStartAngle;
    const startAngle = rawStartAngle + gapDeg / 2;
    const endAngle = Math.max(startAngle + 4, rawEndAngle - gapDeg / 2);

    const isCurrent = Boolean(!isUpcoming && currentPhase?.id === spec.id);
    let progressStatus = "future";
    if (isUpcoming || !spec.hasDates) {
      progressStatus = isUpcoming ? "future" : "unscheduled";
    } else if (isCurrent) {
      progressStatus = "current";
    } else if (spec.endDate && spec.endDate < todayIso) {
      progressStatus = "completed";
    }

    return {
      id: spec.id,
      name: edu.name,
      shortName: edu.shortName,
      color: edu.color,
      tint: edu.tint,
      startDate: spec.startDate,
      endDate: spec.endDate,
      durationDays: spec.durationDays,
      isEstimate: spec.isEstimate,
      hasDates: spec.hasDates,
      startAngle,
      endAngle,
      rawSpanDeg: span,
      isCurrent,
      progressStatus,
    };
  });

  // Today's marker angle ONLY when an active/ongoing cycle day exists (never for upcoming period)
  const todayAngle =
    !isUpcoming && currentCycleDay !== null
      ? Math.max(2, Math.min(358, ((currentCycleDay - 0.5) / totalDays) * 360))
      : null;

  return {
    segments,
    totalDays,
    todayAngle,
    hasSufficientPredictionData: Boolean(hasSufficientPredictionData),
    estimatedOvulationDate: estimatedOvulationDate || null,
  };
}
