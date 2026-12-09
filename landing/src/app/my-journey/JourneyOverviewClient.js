"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Info,
  NotebookPen,
  Plus,
  ShieldCheck,
  ShoppingBag,
} from "lucide-react";
import {
  CYCLE_STATES,
  PHASE_EDUCATION,
  computeCycleAnalytics,
  formatFullDisplayDate,
  formatLocalIsoDate,
  parseIsoDate,
} from "@/lib/journey/analytics";
import {
  AlertBanner,
  EmptyState,
  JourneyPageHeader,
  ModalDialog,
} from "@/components/journey/JourneyPrimitives";
import CycleProgressRing from "@/components/journey/CycleProgressRing";
import FertilityPredictionCards from "@/components/journey/FertilityPredictionCards";
import CyclePhaseTimeline from "@/components/journey/CyclePhaseTimeline";
import PhaseInformationPanel from "@/components/journey/PhaseInformationPanel";
import FertilityCalendar from "@/components/journey/FertilityCalendar";
import DailyInsightsCharts from "@/components/journey/DailyInsightsCharts";
import QuickActionPanel from "@/components/journey/QuickActionPanel";
import CycleLengthChart from "@/components/journey/CycleLengthChart";
import AssessmentStatusCard from "@/components/journey/AssessmentStatusCard";
import styles from "./journey.module.css";

const GOAL_LABELS = {
  trying_to_conceive: "Trying to conceive",
  planning_future: "Planning pregnancy in the future",
  understanding_health: "Understanding my menstrual health",
  tracking_pcos: "Tracking PCOS and cycle health",
  not_sure: "Not sure yet",
};

const REGULARITY_LABELS = {
  very_regular: "Very regular",
  mostly_regular: "Mostly regular",
  sometimes_irregular: "Sometimes irregular",
  frequently_irregular: "Frequently irregular",
  not_sure: "Not sure",
};

const subscribeNoop = () => () => {};

export default function JourneyOverviewClient({
  greetingName,
  todayFormatted,
  todayIso,
  profile = null,
  cycles = [],
  journal = [],
  medications = [],
  documents = [],
  appointments = [],
  timeline = [],
  libraryItems = [],
  assessments = [],
}) {
  const router = useRouter();
  const [journalList, setJournalList] = useState(journal);
  const localTodayIso = useSyncExternalStore(
    subscribeNoop,
    () => formatLocalIsoDate(new Date()),
    () => todayIso
  );
  const localTodayFormatted = useMemo(() => {
    const parsed = parseIsoDate(localTodayIso);
    if (!parsed) return todayFormatted;
    return parsed.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    });
  }, [localTodayIso, todayFormatted]);

  const cycleAnalytics = useMemo(
    () => computeCycleAnalytics(cycles, localTodayIso, journalList, profile),
    [cycles, localTodayIso, journalList, profile]
  );

  const defaultPhaseId = cycleAnalytics.currentPhase?.id || "follicular";
  const [selectedPhaseId, setSelectedPhaseId] = useState(defaultPhaseId);
  const [phaseModalOpen, setPhaseModalOpen] = useState(false);
  const [plannerOpen, setPlannerOpen] = useState(false);

  // Ovulation Test Observation Modal
  const [ovulationModalOpen, setOvulationModalOpen] = useState(false);
  const [ovTestDate, setOvTestDate] = useState(localTodayIso);
  const [ovTestResult, setOvTestResult] = useState("Positive");
  const [ovTestNotes, setOvTestNotes] = useState("");
  const [savingOvTest, setSavingOvTest] = useState(false);
  const [ovTestError, setOvTestError] = useState("");
  const [ovTestNotice, setOvTestNotice] = useState("");

  const activeMeds = medications.filter((m) => m.status === "active");
  const upcomingAppts = appointments.filter(
    (a) => a.status === "upcoming" && String(a.appointment_at || "").slice(0, 10) >= localTodayIso
  );

  const openOvulationModalForDate = (dateIso = localTodayIso) => {
    setOvTestDate(dateIso);
    setOvTestError("");
    setOvulationModalOpen(true);
  };

  const handleSaveOvulationTest = async (e) => {
    e.preventDefault();
    if (savingOvTest) return;
    setSavingOvTest(true);
    setOvTestError("");
    setOvTestNotice("");

    try {
      const existing = journalList.find((j) => j.entry_date === ovTestDate);
      const existingSymptoms = Array.isArray(existing?.symptoms)
        ? existing.symptoms.filter(
            (s) => !String(s).toLowerCase().startsWith("ovulation test:")
          )
        : [];
      const nextSymptoms = [...existingSymptoms, `Ovulation Test: ${ovTestResult}`].slice(0, 15);
      const mergedNotes = [existing?.notes, ovTestNotes.trim()]
        .filter(Boolean)
        .join("\n")
        .slice(0, 4000);

      const res = await fetch("/api/my-journey/journal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entry_date: ovTestDate,
          symptoms: nextSymptoms,
          mood: existing?.mood || null,
          energy_level: existing?.energy_level || null,
          notes: mergedNotes || null,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Unable to save ovulation test observation.");
      }

      setJournalList((prev) => {
        const filtered = prev.filter((item) => item.entry_date !== ovTestDate);
        return [data.entry, ...filtered].sort((a, b) =>
          String(b.entry_date).localeCompare(String(a.entry_date))
        );
      });
      setOvTestNotes("");
      setOvulationModalOpen(false);
      setOvTestNotice(`Ovulation test (${ovTestResult}) recorded for ${ovTestDate}.`);
      router.refresh();
    } catch (err) {
      setOvTestError(err.message);
    } finally {
      setSavingOvTest(false);
    }
  };

  const modalPhaseEdu = PHASE_EDUCATION[selectedPhaseId] || PHASE_EDUCATION.follicular;

  return (
    <div style={{ display: "grid", gap: "22px" }}>
      <JourneyPageHeader
        title={`Good day, ${greetingName}`}
        subtitle={`${localTodayFormatted} — Track, plan, and understand your cycle with clarity.`}
        actions={
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "8px 12px",
                borderRadius: "10px",
                border: "1px solid #E9E2D9",
                background: "#FFFFFF",
                color: "#5C5658",
                fontSize: "0.82rem",
                fontWeight: 600,
              }}
            >
              <CalendarDays size={14} color="#B85D6F" aria-hidden="true" />
              {formatFullDisplayDate(localTodayIso)}
            </span>
            <Link href="/my-journey/cycle" className={styles.overviewCtaBtn}>
              <Plus size={16} aria-hidden="true" />
              <span>Log Period</span>
            </Link>
            <Link
              href="/my-journey/journal"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "10px 16px",
                borderRadius: "10px",
                border: "1px solid #D6CCC0",
                background: "#FFFFFF",
                color: "#3C1628",
                textDecoration: "none",
                fontWeight: 600,
                fontSize: "0.88rem",
              }}
            >
              <NotebookPen size={15} aria-hidden="true" />
              <span>Write Journal</span>
            </Link>
          </div>
        }
      />

      {ovTestNotice && <AlertBanner type="success" message={ovTestNotice} />}

      {/* Contextual Fertility Prediction Guidance */}
      {cycleAnalytics.predictionSource === "user_reported" && (
        <div
          style={{
            padding: "12px 16px",
            borderRadius: "12px",
            background: "#EDF2EE",
            border: "1px solid #C6D8CC",
            fontSize: "0.84rem",
            color: "#2E4738",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            flexWrap: "wrap",
          }}
        >
          <span>
            <strong>Your initial cycle estimate is ready</strong> — based on your reported usual cycle length (~{cycleAnalytics.averageCycleLength} days). Predictions will become more personalised as you log your periods.
          </span>
          <Link href="/my-journey/cycle" style={{ color: "#3C1628", fontWeight: 700, textDecoration: "none", fontSize: "0.82rem" }}>
            Log Period →
          </Link>
        </div>
      )}

      {cycleAnalytics.predictionSource === "none" && (
        <div
          style={{
            padding: "12px 16px",
            borderRadius: "12px",
            background: "#F8ECEE",
            border: "1px solid #E8C9CF",
            fontSize: "0.84rem",
            color: "#3C1628",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            flexWrap: "wrap",
          }}
        >
          <span>
            <strong>Let&apos;s personalise your cycle tracking</strong> — tell us your usual cycle length or log your last period start to get an initial estimate.
          </span>
          <Link href="/my-journey/onboarding" style={{ color: "#B85D6F", fontWeight: 700, textDecoration: "none", fontSize: "0.82rem" }}>
            Complete Fertility Profile →
          </Link>
        </div>
      )}

      {/* 1. Interactive Cycle Ring + 3 Prediction Cards */}
      <CycleProgressRing
        cycleAnalytics={cycleAnalytics}
        todayIso={localTodayIso}
        selectedPhaseId={selectedPhaseId}
        onSelectPhase={(pid) => setSelectedPhaseId(pid)}
      />

      <FertilityPredictionCards
        cycleAnalytics={cycleAnalytics}
        onOpenOvulationModal={() => openOvulationModalForDate(localTodayIso)}
        onOpenPlanner={() => setPlannerOpen(true)}
      />

      {/* 2. Cycle Phase Timeline + Contextual Phase Education */}
      <CyclePhaseTimeline
        cycleAnalytics={cycleAnalytics}
        todayIso={localTodayIso}
        selectedPhaseId={selectedPhaseId}
        onSelectPhase={(pid) => setSelectedPhaseId(pid)}
        onOpenPhaseDetails={(pid) => {
          setSelectedPhaseId(pid);
          setPhaseModalOpen(true);
        }}
      />

      <PhaseInformationPanel
        phaseId={selectedPhaseId}
        isCurrentPhase={
          cycleAnalytics.cycleState !== CYCLE_STATES.UPCOMING_PERIOD &&
          cycleAnalytics.currentPhase?.id === selectedPhaseId
        }
        cycleAnalytics={cycleAnalytics}
        onSelectPhase={(pid) => setSelectedPhaseId(pid)}
        onOpenDetailedModal={() => setPhaseModalOpen(true)}
        onOpenOvulationModal={() => openOvulationModalForDate(localTodayIso)}
      />

      {/* 3. Fertility Calendar + Daily Insights + Quick Actions */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))",
          gap: "20px",
          alignItems: "start",
        }}
      >
        <section
          aria-label="Fertility calendar"
          style={{
            background: "#FFFFFF",
            border: "1px solid #E9E2D9",
            borderRadius: "16px",
            padding: "20px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
            <h2
              style={{
                margin: 0,
                fontFamily: "var(--font-display, Georgia, serif)",
                fontSize: "1.12rem",
                color: "#3C1628",
              }}
            >
              Fertility Calendar
            </h2>
            <button
              type="button"
              onClick={() => setPlannerOpen(true)}
              style={{
                background: "none",
                border: "none",
                color: "#B85D6F",
                fontSize: "0.8rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Expand Planner →
            </button>
          </div>
          <FertilityCalendar
            cycles={cycles}
            journal={journalList}
            appointments={appointments}
            medications={medications}
            estimatedNextPeriodStart={cycleAnalytics.estimatedNextPeriodStart}
            estimatedOvulationDate={cycleAnalytics.estimatedOvulationDate}
            fertileWindowStart={cycleAnalytics.fertileWindowStart}
            fertileWindowEnd={cycleAnalytics.fertileWindowEnd}
            todayIso={localTodayIso}
            onQuickOvulationLog={openOvulationModalForDate}
          />
        </section>

        <div style={{ display: "grid", gap: "20px" }}>
          <DailyInsightsCharts journal={journalList} todayIso={localTodayIso} />
          <QuickActionPanel
            onOpenOvulationModal={() => openOvulationModalForDate(localTodayIso)}
            onOpenPlanner={() => setPlannerOpen(true)}
          />
        </div>
      </div>

      {/* 3.5 Cycle Length History Chart & Fertility Profile */}
      <CycleLengthChart cycleAnalytics={cycleAnalytics} />

      <AssessmentStatusCard assessments={assessments} />

      <section
        aria-label="Your Fertility Profile"
        style={{
          background: "#FFFFFF",
          border: "1px solid #E9E2D9",
          borderRadius: "16px",
          padding: "20px",
          display: "flex",
          flexDirection: "column",
          gap: "14px",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
          <div>
            <h2
              style={{
                margin: 0,
                fontFamily: "var(--font-display, Georgia, serif)",
                fontSize: "1.12rem",
                color: "#3C1628",
              }}
            >
              Your Fertility Profile
            </h2>
            <p style={{ margin: "2px 0 0", fontSize: "0.8rem", color: "#5C5658" }}>
              Status:{" "}
              <strong>
                {profile?.fertility_onboarding_completed ? "Completed" : "Setup Pending"}
              </strong>
            </p>
          </div>
          <Link
            href="/my-journey/onboarding"
            className={styles.btnSecondary}
            style={{ fontSize: "0.82rem", padding: "8px 14px" }}
          >
            Update Fertility Profile
          </Link>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: "10px" }}>
          <div style={{ padding: "10px 12px", borderRadius: "10px", background: "#FAF7F2", border: "1px solid #EFE7DE" }}>
            <div style={{ fontSize: "0.72rem", color: "#7D7075", fontWeight: 600 }}>Fertility Goal</div>
            <div style={{ fontSize: "0.88rem", fontWeight: 700, color: "#3C1628", marginTop: "3px" }}>
              {GOAL_LABELS[profile?.fertility_goal] || "Not set"}
            </div>
          </div>
          <div style={{ padding: "10px 12px", borderRadius: "10px", background: "#FAF7F2", border: "1px solid #EFE7DE" }}>
            <div style={{ fontSize: "0.72rem", color: "#7D7075", fontWeight: 600 }}>Usual Cycle Length</div>
            <div style={{ fontSize: "0.88rem", fontWeight: 700, color: "#3C1628", marginTop: "3px" }}>
              {profile?.usual_cycle_length
                ? `${profile.usual_cycle_length} days`
                : profile?.shortest_cycle_length && profile?.longest_cycle_length
                ? `${profile.shortest_cycle_length}–${profile.longest_cycle_length} days`
                : "Not set"}
            </div>
          </div>
          <div style={{ padding: "10px 12px", borderRadius: "10px", background: "#FAF7F2", border: "1px solid #EFE7DE" }}>
            <div style={{ fontSize: "0.72rem", color: "#7D7075", fontWeight: 600 }}>Cycle Regularity</div>
            <div style={{ fontSize: "0.88rem", fontWeight: 700, color: "#3C1628", marginTop: "3px" }}>
              {REGULARITY_LABELS[profile?.cycle_regularity] || "Not set"}
            </div>
          </div>
          <div style={{ padding: "10px 12px", borderRadius: "10px", background: "#FAF7F2", border: "1px solid #EFE7DE" }}>
            <div style={{ fontSize: "0.72rem", color: "#7D7075", fontWeight: 600 }}>Last Period Start</div>
            <div style={{ fontSize: "0.88rem", fontWeight: 700, color: "#3C1628", marginTop: "3px" }}>
              {cycleAnalytics.effectiveAnchorCycle
                ? formatFullDisplayDate(cycleAnalytics.effectiveAnchorCycle.period_start)
                : profile?.last_period_start
                ? formatFullDisplayDate(profile.last_period_start)
                : "Not recorded"}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Cycle Insights + Recent Journal & Activity */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
          gap: "20px",
        }}
      >
        {/* Cycle Insights */}
        <section
          aria-label="Cycle insights"
          style={{
            background: "#FFFFFF",
            border: "1px solid #E9E2D9",
            borderRadius: "16px",
            padding: "20px",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2
              style={{
                margin: 0,
                fontFamily: "var(--font-display, Georgia, serif)",
                fontSize: "1.12rem",
                color: "#3C1628",
              }}
            >
              Cycle Insights
            </h2>
            <Link href="/my-journey/cycle" style={{ fontSize: "0.8rem", fontWeight: 600, color: "#B85D6F", textDecoration: "none" }}>
              Full History →
            </Link>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(135px, 1fr))", gap: "10px" }}>
            <div style={{ padding: "12px", borderRadius: "12px", background: "#FAF7F2", border: "1px solid #EFE7DE" }}>
              <div style={{ fontSize: "0.74rem", color: "#7D7075", fontWeight: 600 }}>Avg. Cycle Length</div>
              <div style={{ fontFamily: "var(--font-display, Georgia, serif)", fontSize: "1.35rem", fontWeight: 700, color: "#3C1628", marginTop: "4px" }}>
                {cycleAnalytics.averageCycleLength ? `${cycleAnalytics.averageCycleLength} days` : "Needs 2+ cycles"}
              </div>
              <div style={{ fontSize: "0.74rem", color: "#5C5658" }}>
                {cycleAnalytics.lengthSeries.length > 0
                  ? `From ${cycleAnalytics.lengthSeries.length} interval${cycleAnalytics.lengthSeries.length === 1 ? "" : "s"}`
                  : "Record 2+ starts"}
              </div>
            </div>

            <div style={{ padding: "12px", borderRadius: "12px", background: "#FAF7F2", border: "1px solid #EFE7DE" }}>
              <div style={{ fontSize: "0.74rem", color: "#7D7075", fontWeight: 600 }}>Cycle Regularity</div>
              <div style={{ fontSize: "1.05rem", fontWeight: 700, color: "#3C1628", marginTop: "6px", display: "flex", alignItems: "center", gap: "5px" }}>
                {cycleAnalytics.regularityLabel ? (
                  <>
                    <CheckCircle2 size={15} color="#5E7C6B" aria-hidden="true" />
                    {cycleAnalytics.regularityLabel}
                  </>
                ) : (
                  "Needs 3+ cycles"
                )}
              </div>
              <div style={{ fontSize: "0.74rem", color: "#5C5658", marginTop: "2px" }}>
                {cycleAnalytics.cycleVariationDays !== null
                  ? `±${cycleAnalytics.cycleVariationDays} days variation`
                  : "Builds over time"}
              </div>
            </div>

            <div style={{ padding: "12px", borderRadius: "12px", background: "#FAF7F2", border: "1px solid #EFE7DE" }}>
              <div style={{ fontSize: "0.74rem", color: "#7D7075", fontWeight: 600 }}>Active Care</div>
              <div style={{ fontSize: "0.95rem", fontWeight: 700, color: "#3C1628", marginTop: "6px" }}>
                {activeMeds.length} med{activeMeds.length === 1 ? "" : "s"} • {upcomingAppts.length} visit{upcomingAppts.length === 1 ? "" : "s"}
              </div>
              <div style={{ fontSize: "0.74rem", color: "#5C5658", marginTop: "2px" }}>
                {documents.length} vault doc{documents.length === 1 ? "" : "s"}
              </div>
            </div>
          </div>

          {/* Three Certainty Levels */}
          <div style={{ padding: "10px 12px", borderRadius: "10px", background: "#FAF7F2", border: "1px solid #EFE7DE", fontSize: "0.76rem", color: "#5C5658", lineHeight: 1.5 }}>
            <strong style={{ color: "#3C1628" }}>How SORA labels your data:</strong>{" "}
            <span style={{ color: "#9C4355", fontWeight: 600 }}>Recorded</span> (your entered period dates &amp; symptoms) •{" "}
            <span style={{ color: "#6F488A", fontWeight: 600 }}>Estimated</span> (ovulation, fertile window &amp; next period) •{" "}
            <span style={{ color: "#436150", fontWeight: 600 }}>Observation</span> (logged LH ovulation tests — indicates surge, does not confirm egg release).
          </div>
        </section>

        {/* Recent Journal Entries & Library */}
        <section
          aria-label="Recent journal entries"
          style={{
            background: "#FFFFFF",
            border: "1px solid #E9E2D9",
            borderRadius: "16px",
            padding: "20px",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2
              style={{
                margin: 0,
                fontFamily: "var(--font-display, Georgia, serif)",
                fontSize: "1.12rem",
                color: "#3C1628",
              }}
            >
              Recent Journal Entries
            </h2>
            <Link href="/my-journey/journal" style={{ fontSize: "0.8rem", fontWeight: 600, color: "#B85D6F", textDecoration: "none" }}>
              View All →
            </Link>
          </div>

          {journalList.length === 0 ? (
            <EmptyState
              icon={<Activity size={20} />}
              title="No Journal Entries Yet"
              description="Record your mood, energy, symptoms, or ovulation test observations."
              action={
                <Link href="/my-journey/journal" className={styles.btnSecondary}>
                  Write First Entry
                </Link>
              }
            />
          ) : (
            <div style={{ display: "grid", gap: "8px" }}>
              {journalList.slice(0, 4).map((entry) => (
                <div
                  key={entry.id || entry.entry_date}
                  style={{
                    padding: "10px 12px",
                    borderRadius: "10px",
                    background: "#FAF7F2",
                    border: "1px solid #EFE7DE",
                    fontSize: "0.83rem",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", gap: "8px", fontWeight: 700, color: "#3C1628" }}>
                    <span>{formatFullDisplayDate(entry.entry_date)}</span>
                    {entry.energy_level && (
                      <span style={{ color: "#B85D6F" }}>Energy {entry.energy_level}/5</span>
                    )}
                  </div>
                  <div style={{ color: "#5C5658", marginTop: "3px" }}>
                    {[
                      entry.mood ? `Mood: ${entry.mood}` : null,
                      Array.isArray(entry.symptoms) && entry.symptoms.length > 0
                        ? entry.symptoms.join(", ")
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" • ") || "Check-in logged"}
                  </div>
                </div>
              ))}
            </div>
          )}

          {libraryItems.length > 0 && (
            <div style={{ marginTop: "4px", paddingTop: "10px", borderTop: "1px solid #EFE7DE", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "0.82rem", color: "#5C5658", display: "inline-flex", alignItems: "center", gap: "6px" }}>
                <ShoppingBag size={14} color="#B85D6F" />
                {libraryItems.length} digital guide{libraryItems.length === 1 ? "" : "s"} in My Library
              </span>
              <Link href="/my-journey/library" style={{ fontSize: "0.8rem", fontWeight: 600, color: "#3C1628", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                Open <ArrowRight size={13} />
              </Link>
            </div>
          )}
        </section>
      </div>

      {/* Discreet Medical Disclaimer */}
      <footer
        style={{
          padding: "12px 16px",
          borderRadius: "12px",
          background: "#FAF7F2",
          border: "1px solid #E9E2D9",
          fontSize: "0.78rem",
          color: "#6E5D63",
          display: "flex",
          alignItems: "center",
          gap: "8px",
        }}
      >
        <ShieldCheck size={15} color="#5E7C6B" style={{ flexShrink: 0 }} aria-hidden="true" />
        <span>
          Cycle and ovulation predictions are estimates based on your recorded history and cannot confirm ovulation or guarantee pregnancy. Consult a qualified clinician for personalized medical guidance.
        </span>
      </footer>

      {/* Modal: Record Ovulation Test Observation */}
      <ModalDialog
        open={ovulationModalOpen}
        onClose={() => setOvulationModalOpen(false)}
        title="Record Ovulation Test Observation"
        maxWidth="460px"
      >
        <form onSubmit={handleSaveOvulationTest} style={{ display: "grid", gap: "14px" }}>
          <p style={{ margin: 0, fontSize: "0.84rem", color: "#5C5658", lineHeight: 1.5 }}>
            Logging an LH ovulation test records an observation on your journal and calendar without overwriting your historical cycle records. Even a positive LH test indicates a surge and does not independently confirm egg release.
          </p>
          {ovTestError && <AlertBanner type="error" message={ovTestError} />}
          <div>
            <label htmlFor="ovDate" className={styles.label}>Test Date</label>
            <input
              id="ovDate"
              type="date"
              required
              value={ovTestDate}
              onChange={(e) => setOvTestDate(e.target.value)}
              className={styles.input}
            />
          </div>
          <div>
            <label htmlFor="ovResult" className={styles.label}>LH Strip Result</label>
            <select
              id="ovResult"
              value={ovTestResult}
              onChange={(e) => setOvTestResult(e.target.value)}
              className={styles.select}
            >
              <option value="Negative">Negative (Low LH)</option>
              <option value="High">High (Rising LH)</option>
              <option value="Positive">Positive (LH Surge)</option>
              <option value="Peak">Peak</option>
            </select>
          </div>
          <div>
            <label htmlFor="ovNotes" className={styles.label}>Observation Notes (Optional)</label>
            <textarea
              id="ovNotes"
              value={ovTestNotes}
              onChange={(e) => setOvTestNotes(e.target.value)}
              className={styles.textarea}
              placeholder="e.g., Afternoon test line darker than control, clear cervical mucus"
            />
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
            <button type="button" onClick={() => setOvulationModalOpen(false)} className={styles.btnSecondary}>
              Cancel
            </button>
            <button type="submit" disabled={savingOvTest} className={styles.btnPrimary}>
              {savingOvTest ? "Saving..." : "Save Observation"}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Modal: Detailed Fertility Planner */}
      <ModalDialog
        open={plannerOpen}
        onClose={() => setPlannerOpen(false)}
        title="Fertility Planner"
        maxWidth="680px"
      >
        <div style={{ display: "grid", gap: "16px" }}>
          <div style={{ padding: "12px 14px", borderRadius: "10px", background: "#FAF7F2", border: "1px solid #E9E2D9", fontSize: "0.82rem", color: "#5C5658", display: "flex", alignItems: "flex-start", gap: "8px" }}>
            <Info size={16} color="#5E7C6B" style={{ flexShrink: 0, marginTop: "2px" }} />
            <span>
              Your planner combines recorded period days, logged ovulation tests, and historical-average estimates. Select any date to inspect records or log an observation.
            </span>
          </div>
          <FertilityCalendar
            cycles={cycles}
            journal={journalList}
            appointments={appointments}
            medications={medications}
            estimatedNextPeriodStart={cycleAnalytics.estimatedNextPeriodStart}
            estimatedOvulationDate={cycleAnalytics.estimatedOvulationDate}
            fertileWindowStart={cycleAnalytics.fertileWindowStart}
            fertileWindowEnd={cycleAnalytics.fertileWindowEnd}
            todayIso={localTodayIso}
            onQuickOvulationLog={(d) => {
              setPlannerOpen(false);
              openOvulationModalForDate(d);
            }}
          />
        </div>
      </ModalDialog>

      {/* Modal: Detailed Phase Guide */}
      <ModalDialog
        open={phaseModalOpen}
        onClose={() => setPhaseModalOpen(false)}
        title={modalPhaseEdu.name}
        maxWidth="560px"
      >
        <div style={{ display: "grid", gap: "14px" }}>
          <p style={{ margin: 0, fontSize: "0.9rem", color: "#4A4346", lineHeight: 1.6 }}>
            {modalPhaseEdu.summary} {modalPhaseEdu.guidanceText}
          </p>
          <div>
            <strong style={{ fontSize: "0.84rem", color: "#3C1628" }}>Common Experiences</strong>
            <ul style={{ margin: "6px 0 0", paddingLeft: "18px", fontSize: "0.84rem", color: "#5C5658", lineHeight: 1.55 }}>
              {modalPhaseEdu.commonExperiences.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div>
            <strong style={{ fontSize: "0.84rem", color: "#3C1628" }}>What You Can Record</strong>
            <ul style={{ margin: "6px 0 0", paddingLeft: "18px", fontSize: "0.84rem", color: "#5C5658", lineHeight: 1.55 }}>
              {modalPhaseEdu.whatToRecord.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", paddingTop: "6px" }}>
            {modalPhaseEdu.resources.map((res) => (
              <Link key={res.href} href={res.href} className={styles.btnSecondary}>
                {res.label} <ArrowRight size={13} />
              </Link>
            ))}
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
