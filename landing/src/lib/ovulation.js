/**
 * Calculates an estimated ovulation date and six-day fertile window
 * (five days preceding ovulation through ovulation day itself, per ASRM)
 * using a standard 14-day luteal-phase assumption.
 */
export function calculateOvulationWindow({ lastPeriod, cycleLength, locale } = {}) {
  if (!lastPeriod || cycleLength === undefined || cycleLength === null || cycleLength === "") {
    return null;
  }

  const cycleDays = parseInt(cycleLength, 10);
  if (!Number.isFinite(cycleDays) || cycleDays < 20 || cycleDays > 45) {
    return null;
  }

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(lastPeriod).trim());
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const periodDate = new Date(year, month - 1, day);
  if (
    periodDate.getFullYear() !== year ||
    periodDate.getMonth() !== month - 1 ||
    periodDate.getDate() !== day
  ) {
    return null;
  }

  const lutealPhase = 14;

  const ovulationDate = new Date(periodDate);
  ovulationDate.setDate(periodDate.getDate() + (cycleDays - lutealPhase));

  const nextPeriodDate = new Date(periodDate);
  nextPeriodDate.setDate(periodDate.getDate() + cycleDays);

  const windowStart = new Date(ovulationDate);
  windowStart.setDate(ovulationDate.getDate() - 5);

  const windowEnd = new Date(ovulationDate);

  const formatOpts = { day: "numeric", month: "long" };

  return {
    ovulation: ovulationDate.toLocaleDateString(locale, formatOpts),
    windowStart: windowStart.toLocaleDateString(locale, formatOpts),
    windowEnd: windowEnd.toLocaleDateString(locale, formatOpts),
    nextPeriod: nextPeriodDate.toLocaleDateString(locale, formatOpts),
    cycleDays,
    windowDayStart: Math.max(1, cycleDays - lutealPhase - 5),
    windowDayEnd: Math.max(1, cycleDays - lutealPhase),
  };
}
