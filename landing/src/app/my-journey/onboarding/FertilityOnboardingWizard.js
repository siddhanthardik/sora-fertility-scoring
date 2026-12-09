"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  HeartHandshake,
  Sparkles,
} from "lucide-react";
import { AlertBanner } from "@/components/journey/JourneyPrimitives";
import styles from "../journey.module.css";

const GOAL_OPTIONS = [
  { id: "trying_to_conceive", label: "Trying to conceive", desc: "Highlight fertile windows and ovulation estimates" },
  { id: "planning_future", label: "Planning pregnancy in the future", desc: "Learn my cycle patterns ahead of time" },
  { id: "understanding_health", label: "Understanding my menstrual health", desc: "Track periods, symptoms, and energy calmly" },
  { id: "tracking_pcos", label: "Tracking PCOS and cycle health", desc: "Monitor irregular cycles and long-term trends" },
  { id: "not_sure", label: "Not sure yet", desc: "Keep things simple while I explore" },
];

const CYCLE_LENGTH_OPTIONS = [
  { id: "21_25", label: "21–25 days", value: 23 },
  { id: "26_30", label: "26–30 days", value: 28 },
  { id: "31_35", label: "31–35 days", value: 33 },
  { id: "36_40", label: "36–40 days", value: 38 },
  { id: "40_plus", label: "More than 40 days", value: 45 },
  { id: "varies", label: "It varies a lot", value: null },
  { id: "dont_know", label: "I don't know", value: null },
];

const REGULARITY_OPTIONS = [
  { id: "very_regular", label: "Very regular" },
  { id: "mostly_regular", label: "Mostly regular" },
  { id: "sometimes_irregular", label: "Sometimes irregular" },
  { id: "frequently_irregular", label: "Frequently irregular" },
  { id: "not_sure", label: "I am not sure" },
];

const PERIOD_DURATION_OPTIONS = [
  { id: "1_3", label: "1–3 days" },
  { id: "4_5", label: "4–5 days" },
  { id: "6_7", label: "6–7 days" },
  { id: "more_than_7", label: "More than 7 days" },
  { id: "varies", label: "It varies" },
  { id: "dont_know", label: "I don't know" },
];

const DRAFT_STORAGE_KEY = "sora_fertility_onboarding_draft_v1";

function inferCycleLengthOption(len, shortLen, longLen) {
  if (shortLen || longLen) return "varies";
  if (!len) return "";
  if (len <= 25) return "21_25";
  if (len <= 30) return "26_30";
  if (len <= 35) return "31_35";
  if (len <= 40) return "36_40";
  return "40_plus";
}

export default function FertilityOnboardingWizard({
  initialProfile,
  latestCycle,
  todayIso,
}) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [completedScreen, setCompletedScreen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [fertilityGoal, setFertilityGoal] = useState(initialProfile?.fertility_goal || "");
  const [lastPeriodStart, setLastPeriodStart] = useState(
    initialProfile?.last_period_start || latestCycle?.period_start || ""
  );
  const [unsureLastPeriod, setUnsureLastPeriod] = useState(false);

  const [cycleLengthChoice, setCycleLengthChoice] = useState(() =>
    inferCycleLengthOption(
      initialProfile?.usual_cycle_length,
      initialProfile?.shortest_cycle_length,
      initialProfile?.longest_cycle_length
    )
  );
  const [shortestCycleLength, setShortestCycleLength] = useState(
    initialProfile?.shortest_cycle_length ? String(initialProfile.shortest_cycle_length) : ""
  );
  const [longestCycleLength, setLongestCycleLength] = useState(
    initialProfile?.longest_cycle_length ? String(initialProfile.longest_cycle_length) : ""
  );

  const [cycleRegularity, setCycleRegularity] = useState(initialProfile?.cycle_regularity || "");
  const [periodDuration, setPeriodDuration] = useState(initialProfile?.usual_period_duration || "");

  const [tracksOvulationTests, setTracksOvulationTests] = useState(
    initialProfile?.tracks_ovulation_tests ?? null
  );
  const [tracksBasalTemp, setTracksBasalTemp] = useState(
    initialProfile?.tracks_basal_temperature ?? null
  );
  const [tracksCervicalMucus, setTracksCervicalMucus] = useState(
    initialProfile?.tracks_cervical_mucus ?? null
  );
  const [tracksSymptoms, setTracksSymptoms] = useState(
    initialProfile?.tracks_symptoms ?? null
  );

  // Restore unfinished local draft on refresh if profile isn't completed yet
  useEffect(() => {
    if (typeof window === "undefined") return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const raw = window.sessionStorage.getItem(DRAFT_STORAGE_KEY);
        if (!raw) return;
        const draft = JSON.parse(raw);
        if (draft?.step && draft.step >= 1 && draft.step <= 8) setStep(draft.step);
        if (draft.fertilityGoal && !initialProfile?.fertility_goal) setFertilityGoal(draft.fertilityGoal);
        if (draft.lastPeriodStart && !initialProfile?.last_period_start) setLastPeriodStart(draft.lastPeriodStart);
        if (draft.cycleLengthChoice && !initialProfile?.usual_cycle_length) setCycleLengthChoice(draft.cycleLengthChoice);
        if (draft.cycleRegularity && !initialProfile?.cycle_regularity) setCycleRegularity(draft.cycleRegularity);
        if (draft.periodDuration && !initialProfile?.usual_period_duration) setPeriodDuration(draft.periodDuration);
      } catch {
        // Ignore malformed draft
      }
    });
    return () => {
      active = false;
    };
  }, [initialProfile]);

  useEffect(() => {
    if (typeof window === "undefined" || completedScreen) return;
    try {
      window.sessionStorage.setItem(
        DRAFT_STORAGE_KEY,
        JSON.stringify({
          step,
          fertilityGoal,
          lastPeriodStart,
          cycleLengthChoice,
          cycleRegularity,
          periodDuration,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [step, fertilityGoal, lastPeriodStart, cycleLengthChoice, cycleRegularity, periodDuration, completedScreen]);

  const selectedCycleLengthObj = CYCLE_LENGTH_OPTIONS.find((o) => o.id === cycleLengthChoice);
  const resolvedUsualCycleLength = selectedCycleLengthObj?.value ?? null;

  const buildPayload = (extra = {}) => ({
    fertility_goal: fertilityGoal || null,
    last_period_start: unsureLastPeriod ? null : lastPeriodStart || null,
    usual_cycle_length: resolvedUsualCycleLength,
    shortest_cycle_length:
      cycleLengthChoice === "varies" && shortestCycleLength ? Number(shortestCycleLength) : null,
    longest_cycle_length:
      cycleLengthChoice === "varies" && longestCycleLength ? Number(longestCycleLength) : null,
    cycle_regularity: cycleRegularity || null,
    usual_period_duration: periodDuration || null,
    tracks_ovulation_tests: tracksOvulationTests,
    tracks_basal_temperature: tracksBasalTemp,
    tracks_cervical_mucus: tracksCervicalMucus,
    tracks_symptoms: tracksSymptoms,
    ...extra,
  });

  const handleDefer = async () => {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      await fetch("/api/my-journey/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deferred: true }),
      });
      if (typeof window !== "undefined") {
        window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
      }
      router.push("/my-journey");
      router.refresh();
    } catch {
      setError("Unable to skip right now. Please try again.");
      setSaving(false);
    }
  };

  const handleComplete = async () => {
    if (saving) return;
    setError("");

    if (cycleLengthChoice === "varies" && shortestCycleLength && longestCycleLength) {
      if (Number(longestCycleLength) < Number(shortestCycleLength)) {
        setError("Longest cycle length cannot be shorter than shortest cycle length.");
        return;
      }
    }

    setSaving(true);
    try {
      const res = await fetch("/api/my-journey/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildPayload({ completed: true })),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Unable to save your fertility profile.");
      }
      if (typeof window !== "undefined") {
        window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
      }
      setCompletedScreen(true);
    } catch (err) {
      setError(err.message || "Unable to save your fertility profile.");
    } finally {
      setSaving(false);
    }
  };

  const goNext = () => {
    setError("");
    if (step === 4 && cycleLengthChoice === "varies" && shortestCycleLength && longestCycleLength) {
      if (Number(longestCycleLength) < Number(shortestCycleLength)) {
        setError("Longest cycle length cannot be shorter than shortest cycle length.");
        return;
      }
    }
    setStep((s) => Math.min(8, s + 1));
  };

  const optionCardStyle = (active) => ({
    width: "100%",
    textAlign: "left",
    padding: "14px 16px",
    borderRadius: "14px",
    border: active ? "2px solid #B85D6F" : "1px solid #E9E2D9",
    background: active ? "#F8ECEE" : "#FFFFFF",
    color: "#3C1628",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px",
    transition: "border-color 0.15s ease, background-color 0.15s ease",
  });

  if (completedScreen) {
    return (
      <div style={{ maxWidth: "560px", margin: "24px auto" }}>
        <section
          className={styles.card}
          style={{ textAlign: "center", padding: "36px 28px", borderRadius: "20px" }}
        >
          <div
            style={{
              width: "64px",
              height: "64px",
              borderRadius: "50%",
              background: "#EDF2EE",
              color: "#5E7C6B",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: "16px",
            }}
          >
            <CheckCircle2 size={32} />
          </div>
          <h1 className={styles.pageTitle} style={{ marginBottom: "10px" }}>
            Your fertility profile is ready!
          </h1>
          <p className={styles.pageSubtitle} style={{ marginBottom: "24px" }}>
            Your cycle journey starts here. SORA will help you understand your patterns as you record more information.
          </p>
          <button
            type="button"
            onClick={() => {
              router.push("/my-journey");
              router.refresh();
            }}
            className={styles.btnPrimary}
            style={{ padding: "12px 24px", fontSize: "0.95rem" }}
          >
            Explore My Dashboard <ArrowRight size={16} />
          </button>
        </section>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: "660px", margin: "8px auto 32px", display: "grid", gap: "18px" }}>
      {/* Progress Bar */}
      <div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px", fontSize: "0.8rem", color: "#5C5658", fontWeight: 600 }}>
          <span>Fertility Profile Setup</span>
          <span>Step {step} of 8</span>
        </div>
        <div style={{ height: "8px", borderRadius: "999px", background: "#EAE0D8", overflow: "hidden" }}>
          <div
            style={{
              height: "100%",
              width: `${(step / 8) * 100}%`,
              background: "#B85D6F",
              borderRadius: "999px",
              transition: "width 240ms ease",
            }}
          />
        </div>
      </div>

      {error && <AlertBanner type="error" message={error} />}

      <section className={styles.card} style={{ padding: "28px", borderRadius: "20px", marginBottom: 0 }}>
        {step === 1 && (
          <div style={{ display: "grid", gap: "16px", textAlign: "center" }}>
            <div style={{ margin: "0 auto", width: "92px", height: "92px", borderRadius: "50%", background: "#F8ECEE", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <HeartHandshake size={42} color="#B85D6F" aria-hidden="true" />
            </div>
            <h1 className={styles.pageTitle}>Let&apos;s understand your fertility journey</h1>
            <p className={styles.pageSubtitle} style={{ maxWidth: "500px", margin: "0 auto" }}>
              A few details will help SORA understand your cycle and give you more relevant insights. Your information stays private.
            </p>
            <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", margin: "0 auto", padding: "6px 12px", borderRadius: "999px", background: "#FAF7F2", border: "1px solid #E9E2D9", fontSize: "0.8rem", color: "#5C5658", fontWeight: 600 }}>
              <Clock size={14} color="#5E7C6B" /> Estimated completion time: 2 minutes
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "12px", marginTop: "8px" }}>
              <button type="button" onClick={goNext} className={styles.btnPrimary} style={{ padding: "12px 24px" }}>
                Let&apos;s Get Started <ArrowRight size={16} />
              </button>
              <button type="button" onClick={handleDefer} disabled={saving} className={styles.btnSecondary}>
                I&apos;ll do this later
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div style={{ display: "grid", gap: "14px" }}>
            <h1 className={styles.pageTitle} style={{ fontSize: "1.5rem" }}>
              What best describes your current goal?
            </h1>
            <div style={{ display: "grid", gap: "10px" }}>
              {GOAL_OPTIONS.map((opt) => {
                const active = fertilityGoal === opt.id;
                return (
                  <button key={opt.id} type="button" onClick={() => setFertilityGoal(opt.id)} style={optionCardStyle(active)}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: "0.95rem" }}>{opt.label}</div>
                      <div style={{ fontSize: "0.8rem", color: "#5C5658", marginTop: "2px" }}>{opt.desc}</div>
                    </div>
                    {active && <Check size={18} color="#B85D6F" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 3 && (
          <div style={{ display: "grid", gap: "14px" }}>
            <h1 className={styles.pageTitle} style={{ fontSize: "1.5rem" }}>
              When did your last period start?
            </h1>
            <p className={styles.muted}>
              Select the first day of proper menstrual bleeding, not spotting.
            </p>
            <div>
              <label htmlFor="onb-lmp" className={styles.label}>
                Last Period Start Date
              </label>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", maxWidth: "320px" }}>
                <Calendar size={18} color="#B85D6F" aria-hidden="true" />
                <input
                  id="onb-lmp"
                  type="date"
                  max={todayIso}
                  disabled={unsureLastPeriod}
                  value={unsureLastPeriod ? "" : lastPeriodStart}
                  onChange={(e) => {
                    setUnsureLastPeriod(false);
                    setLastPeriodStart(e.target.value);
                  }}
                  className={styles.input}
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setUnsureLastPeriod((v) => !v);
                if (!unsureLastPeriod) setLastPeriodStart("");
              }}
              style={optionCardStyle(unsureLastPeriod)}
            >
              <span style={{ fontWeight: 600 }}>Not sure / Cannot remember</span>
              {unsureLastPeriod && <Check size={18} color="#B85D6F" />}
            </button>
          </div>
        )}

        {step === 4 && (
          <div style={{ display: "grid", gap: "14px" }}>
            <h1 className={styles.pageTitle} style={{ fontSize: "1.5rem" }}>
              How long is your menstrual cycle usually?
            </h1>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "10px" }}>
              {CYCLE_LENGTH_OPTIONS.map((opt) => {
                const active = cycleLengthChoice === opt.id;
                return (
                  <button key={opt.id} type="button" onClick={() => setCycleLengthChoice(opt.id)} style={optionCardStyle(active)}>
                    <span style={{ fontWeight: 600 }}>{opt.label}</span>
                    {active && <Check size={18} color="#B85D6F" />}
                  </button>
                );
              })}
            </div>
            {cycleLengthChoice === "varies" && (
              <div className={styles.formRow} style={{ marginTop: "6px", padding: "14px", borderRadius: "12px", background: "#FAF7F2", border: "1px solid #E9E2D9" }}>
                <div>
                  <label htmlFor="short-cycle" className={styles.label}>
                    Approximately how many days does your shortest cycle last?
                  </label>
                  <input
                    id="short-cycle"
                    type="number"
                    min="14"
                    max="90"
                    value={shortestCycleLength}
                    onChange={(e) => setShortestCycleLength(e.target.value)}
                    className={styles.input}
                    placeholder="e.g. 24"
                  />
                </div>
                <div>
                  <label htmlFor="long-cycle" className={styles.label}>
                    How many days does your longest cycle last?
                  </label>
                  <input
                    id="long-cycle"
                    type="number"
                    min="14"
                    max="90"
                    value={longestCycleLength}
                    onChange={(e) => setLongestCycleLength(e.target.value)}
                    className={styles.input}
                    placeholder="e.g. 38"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {step === 5 && (
          <div style={{ display: "grid", gap: "14px" }}>
            <h1 className={styles.pageTitle} style={{ fontSize: "1.5rem" }}>
              Are your periods usually regular?
            </h1>
            <div style={{ display: "grid", gap: "10px" }}>
              {REGULARITY_OPTIONS.map((opt) => {
                const active = cycleRegularity === opt.id;
                return (
                  <button key={opt.id} type="button" onClick={() => setCycleRegularity(opt.id)} style={optionCardStyle(active)}>
                    <span style={{ fontWeight: 600 }}>{opt.label}</span>
                    {active && <Check size={18} color="#B85D6F" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 6 && (
          <div style={{ display: "grid", gap: "14px" }}>
            <h1 className={styles.pageTitle} style={{ fontSize: "1.5rem" }}>
              How many days does your period usually last?
            </h1>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "10px" }}>
              {PERIOD_DURATION_OPTIONS.map((opt) => {
                const active = periodDuration === opt.id;
                return (
                  <button key={opt.id} type="button" onClick={() => setPeriodDuration(opt.id)} style={optionCardStyle(active)}>
                    <span style={{ fontWeight: 600 }}>{opt.label}</span>
                    {active && <Check size={18} color="#B85D6F" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 7 && (
          <div style={{ display: "grid", gap: "14px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
              <h1 className={styles.pageTitle} style={{ fontSize: "1.5rem" }}>
                Would you like to share a little more?
              </h1>
              <button type="button" onClick={goNext} style={{ background: "none", border: "none", color: "#B85D6F", fontWeight: 600, cursor: "pointer", fontSize: "0.86rem" }}>
                Skip this step →
              </button>
            </div>
            <p className={styles.muted}>All questions on this step are optional.</p>
            {[
              { label: "Have you used ovulation predictor (LH) tests?", val: tracksOvulationTests, set: setTracksOvulationTests },
              { label: "Do you track basal body temperature?", val: tracksBasalTemp, set: setTracksBasalTemp },
              { label: "Do you notice cervical mucus changes?", val: tracksCervicalMucus, set: setTracksCervicalMucus },
              { label: "Are you currently tracking any fertility-related symptoms?", val: tracksSymptoms, set: setTracksSymptoms },
            ].map((q) => (
              <div key={q.label} style={{ padding: "12px 14px", borderRadius: "12px", background: "#FAF7F2", border: "1px solid #E9E2D9", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                <span style={{ fontSize: "0.88rem", fontWeight: 600, color: "#3C1628" }}>{q.label}</span>
                <div style={{ display: "flex", gap: "6px" }}>
                  {[
                    { label: "Yes", v: true },
                    { label: "No", v: false },
                  ].map((btn) => (
                    <button
                      key={btn.label}
                      type="button"
                      onClick={() => q.set(q.val === btn.v ? null : btn.v)}
                      style={{
                        padding: "5px 12px",
                        borderRadius: "999px",
                        border: q.val === btn.v ? "1px solid #B85D6F" : "1px solid #D6CCC0",
                        background: q.val === btn.v ? "#F8ECEE" : "#FFFFFF",
                        color: "#3C1628",
                        fontSize: "0.8rem",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {step === 8 && (
          <div style={{ display: "grid", gap: "14px" }}>
            <h1 className={styles.pageTitle} style={{ fontSize: "1.5rem" }}>
              Review your fertility profile
            </h1>
            <p className={styles.muted}>
              You can edit any answer below or update your profile anytime in Settings.
            </p>
            <div style={{ display: "grid", gap: "8px" }}>
              {[
                { label: "Fertility goal", val: GOAL_OPTIONS.find((g) => g.id === fertilityGoal)?.label || "Not specified", editStep: 2 },
                { label: "Last period start", val: unsureLastPeriod || !lastPeriodStart ? "Not sure / skipped" : lastPeriodStart, editStep: 3 },
                {
                  label: "Usual cycle length",
                  val:
                    cycleLengthChoice === "varies"
                      ? `Varies (${shortestCycleLength || "?"}–${longestCycleLength || "?"} days)`
                      : selectedCycleLengthObj?.label || "Not specified",
                  editStep: 4,
                },
                { label: "Cycle regularity", val: REGULARITY_OPTIONS.find((r) => r.id === cycleRegularity)?.label || "Not specified", editStep: 5 },
                { label: "Period duration", val: PERIOD_DURATION_OPTIONS.find((d) => d.id === periodDuration)?.label || "Not specified", editStep: 6 },
              ].map((row) => (
                <div key={row.label} style={{ padding: "11px 14px", borderRadius: "10px", background: "#FAF7F2", border: "1px solid #E9E2D9", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
                  <div>
                    <div style={{ fontSize: "0.74rem", color: "#7D7075", fontWeight: 600 }}>{row.label}</div>
                    <div style={{ fontSize: "0.9rem", fontWeight: 700, color: "#3C1628" }}>{row.val}</div>
                  </div>
                  <button type="button" onClick={() => setStep(row.editStep)} style={{ display: "inline-flex", alignItems: "center", gap: "4px", background: "none", border: "none", color: "#B85D6F", fontWeight: 600, fontSize: "0.8rem", cursor: "pointer" }}>
                    <Edit3 size={13} /> Edit
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Footer Navigation Buttons (Steps 2–8) */}
        {step >= 2 && (
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", marginTop: "22px", paddingTop: "16px", borderTop: "1px solid #EFE7DE" }}>
            <button type="button" onClick={() => setStep((s) => Math.max(1, s - 1))} className={styles.btnSecondary}>
              <ArrowLeft size={15} /> Back
            </button>
            {step < 8 ? (
              <button type="button" onClick={goNext} className={styles.btnPrimary}>
                Continue <ArrowRight size={15} />
              </button>
            ) : (
              <button type="button" onClick={handleComplete} disabled={saving} className={styles.btnPrimary}>
                <Sparkles size={15} /> {saving ? "Saving..." : "Create My Fertility Profile"}
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
