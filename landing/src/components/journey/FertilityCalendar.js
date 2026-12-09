"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, FlaskConical, NotebookPen, Plus, Stethoscope } from "lucide-react";
import { formatDisplayDate, formatLocalIsoDate } from "@/lib/journey/analytics";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function FertilityCalendar({
  cycles = [],
  journal = [],
  appointments = [],
  medications = [],
  estimatedNextPeriodStart = null,
  estimatedOvulationDate = null,
  fertileWindowStart = null,
  fertileWindowEnd = null,
  todayIso = formatLocalIsoDate(new Date()),
  onQuickOvulationLog,
}) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [selectedIso, setSelectedIso] = useState(todayIso);

  const firstDayOffset = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthLabel = new Date(year, month, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const isPeriodDay = (iso) =>
    cycles.some((r) => {
      const end = r.period_end || r.period_start;
      return iso >= r.period_start && iso <= end;
    });

  const isFertileDay = (iso) =>
    Boolean(
      fertileWindowStart &&
        fertileWindowEnd &&
        iso >= fertileWindowStart &&
        iso <= fertileWindowEnd
    );

  const isEstimatedOvulation = (iso) =>
    Boolean(estimatedOvulationDate && iso === estimatedOvulationDate);

  const isEstimatedPeriod = (iso) =>
    Boolean(estimatedNextPeriodStart && iso === estimatedNextPeriodStart);

  const getJournalForDay = (iso) => journal.filter((j) => j.entry_date === iso);
  const getApptsForDay = (iso) =>
    appointments.filter((a) => String(a.appointment_at || "").slice(0, 10) === iso);
  const getActiveMedsForDay = (iso) =>
    medications.filter(
      (m) =>
        m.start_date &&
        iso >= m.start_date &&
        (!m.end_date || iso <= m.end_date) &&
        m.status === "active"
    );

  const hasOvulationObservation = (iso) =>
    getJournalForDay(iso).some(
      (j) =>
        Array.isArray(j.symptoms) &&
        j.symptoms.some((s) => String(s).toLowerCase().startsWith("ovulation test:"))
    );

  const goPrev = () => {
    if (month === 0) {
      setYear((y) => y - 1);
      setMonth(11);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const goNext = () => {
    if (month === 11) {
      setYear((y) => y + 1);
      setMonth(0);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const selectedPeriod = isPeriodDay(selectedIso);
  const selectedFertile = isFertileDay(selectedIso);
  const selectedOvEst = isEstimatedOvulation(selectedIso);
  const selectedPeriodEst = isEstimatedPeriod(selectedIso);
  const selectedJournals = getJournalForDay(selectedIso);
  const selectedAppts = getApptsForDay(selectedIso);
  const selectedMeds = getActiveMedsForDay(selectedIso);

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "14px",
        }}
      >
        <strong style={{ color: "#3C1628", fontSize: "1rem" }}>{monthLabel}</strong>
        <div style={{ display: "flex", gap: "6px" }}>
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous month"
            style={{
              width: "32px",
              height: "32px",
              borderRadius: "8px",
              border: "1px solid #E9E2D9",
              background: "#FAF7F2",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next month"
            style={{
              width: "32px",
              height: "32px",
              borderRadius: "8px",
              border: "1px solid #E9E2D9",
              background: "#FAF7F2",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(7, 1fr)",
          gap: "4px",
          textAlign: "center",
          fontSize: "0.74rem",
          fontWeight: 600,
          color: "#7C6D73",
          marginBottom: "6px",
        }}
      >
        {WEEKDAYS.map((w) => (
          <div key={w}>{w}</div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "4px" }}>
        {Array.from({ length: firstDayOffset }).map((_, i) => (
          <div key={`blank-${i}`} />
        ))}
        {Array.from({ length: daysInMonth }).map((_, idx) => {
          const day = idx + 1;
          const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
          const period = isPeriodDay(iso);
          const fertile = !period && isFertileDay(iso);
          const ovEst = !period && isEstimatedOvulation(iso);
          const periodEst = !period && isEstimatedPeriod(iso);
          const hasJournal = getJournalForDay(iso).length > 0;
          const hasAppt = getApptsForDay(iso).length > 0;
          const hasOvObs = hasOvulationObservation(iso);
          const isToday = iso === todayIso;
          const isSelected = iso === selectedIso;

          let bg = "#FFFFFF";
          let border = "1px solid #F0EAE1";
          let textColor = "#242124";

          if (period) {
            bg = "#B85D6F";
            textColor = "#FFFFFF";
          } else if (ovEst) {
            bg = "#EFE6F6";
            border = "1px dashed #8B5FA8";
            textColor = "#3C1628";
          } else if (fertile) {
            bg = "#E8F1EB";
            border = "1px solid #C6D8CC";
            textColor = "#2E4738";
          } else if (periodEst) {
            bg = "#F8ECEE";
            border = "1px dashed #B85D6F";
          }

          if (isSelected) {
            border = "2px solid #3C1628";
          } else if (isToday && !period) {
            border = "2px solid #B85D6F";
          }

          return (
            <button
              key={iso}
              type="button"
              onClick={() => setSelectedIso(iso)}
              aria-label={`${iso}${period ? ", recorded period" : ""}${
                ovEst ? ", estimated ovulation" : fertile ? ", estimated fertile window" : ""
              }${periodEst ? ", estimated next period" : ""}`}
              style={{
                padding: "7px 4px",
                borderRadius: "8px",
                border,
                background: bg,
                color: textColor,
                fontSize: "0.82rem",
                fontWeight: period || isSelected || isToday ? 700 : 500,
                cursor: "pointer",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "3px",
                minHeight: "44px",
              }}
            >
              <span>{day}</span>
              <span style={{ display: "flex", gap: "3px", minHeight: "5px" }}>
                {hasJournal && (
                  <span
                    style={{
                      width: "5px",
                      height: "5px",
                      borderRadius: "50%",
                      background: period ? "#FFFFFF" : "#5E7C6B",
                    }}
                  />
                )}
                {hasOvObs && (
                  <span
                    style={{
                      width: "5px",
                      height: "5px",
                      borderRadius: "50%",
                      background: period ? "#F8ECEE" : "#8B5FA8",
                    }}
                  />
                )}
                {hasAppt && (
                  <Stethoscope
                    size={10}
                    color={period ? "#F8ECEE" : "#3C1628"}
                    aria-hidden="true"
                  />
                )}
              </span>
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "12px",
          marginTop: "12px",
          fontSize: "0.74rem",
          color: "#5C5658",
        }}
      >
        <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
          <span style={{ width: "10px", height: "10px", borderRadius: "3px", background: "#B85D6F" }} />
          Period (Recorded)
        </span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
          <span style={{ width: "10px", height: "10px", borderRadius: "3px", background: "#E8F1EB", border: "1px solid #C6D8CC" }} />
          Fertile Window (Est.)
        </span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
          <span style={{ width: "10px", height: "10px", borderRadius: "3px", background: "#EFE6F6", border: "1px dashed #8B5FA8" }} />
          Ovulation (Est.)
        </span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
          <span style={{ width: "10px", height: "10px", borderRadius: "3px", background: "#F8ECEE", border: "1px dashed #B85D6F" }} />
          Next Period (Est.)
        </span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
          <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#5E7C6B" }} />
          Journal
        </span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
          <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#8B5FA8" }} />
          Ovulation Test
        </span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
          <Stethoscope size={11} color="#3C1628" aria-hidden="true" />
          Appointment
        </span>
      </div>

      {/* Selected Date Detail Panel */}
      <div
        style={{
          marginTop: "14px",
          padding: "14px",
          borderRadius: "12px",
          background: "#FAF7F2",
          border: "1px solid #E9E2D9",
          fontSize: "0.84rem",
          display: "flex",
          flexDirection: "column",
          gap: "8px",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
          <strong style={{ color: "#3C1628" }}>{formatDisplayDate(selectedIso)}</strong>
          {selectedIso === todayIso && (
            <span style={{ fontSize: "0.72rem", fontWeight: 700, padding: "2px 8px", borderRadius: "999px", background: "#F8ECEE", color: "#9C4355" }}>
              Today
            </span>
          )}
        </div>

        <div style={{ color: "#5C5658", lineHeight: 1.5 }}>
          {!selectedPeriod &&
          !selectedFertile &&
          !selectedOvEst &&
          !selectedPeriodEst &&
          selectedJournals.length === 0 &&
          selectedAppts.length === 0 &&
          selectedMeds.length === 0 ? (
            "No cycle events, journal entries, or appointments recorded for this date."
          ) : (
            <ul style={{ margin: 0, paddingLeft: "18px" }}>
              {selectedPeriod && <li><strong>Recorded:</strong> Period day</li>}
              {selectedOvEst && <li><strong>Estimate:</strong> Predicted ovulation day (~14 days before next period estimate)</li>}
              {selectedFertile && !selectedOvEst && <li><strong>Estimate:</strong> Within estimated fertile window</li>}
              {selectedPeriodEst && <li><strong>Estimate:</strong> Predicted next period start</li>}
              {selectedJournals.map((j) => (
                <li key={j.id}>
                  <strong>Journal:</strong> {j.mood ? `Mood: ${j.mood}` : "Check-in"}
                  {j.energy_level ? ` • Energy ${j.energy_level}/5` : ""}
                  {Array.isArray(j.symptoms) && j.symptoms.length > 0 ? ` • ${j.symptoms.join(", ")}` : ""}
                </li>
              ))}
              {selectedAppts.map((a) => (
                <li key={a.id}>
                  <strong>Appointment:</strong> {a.doctor_or_clinic} ({a.status})
                </li>
              ))}
              {selectedMeds.length > 0 && (
                <li>
                  <strong>Active Medications:</strong> {selectedMeds.map((m) => m.medication_name).join(", ")}
                </li>
              )}
            </ul>
          )}
        </div>

        {/* Quick add actions for selected date */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", paddingTop: "4px" }}>
          <Link
            href="/my-journey/cycle"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "4px",
              padding: "6px 10px",
              borderRadius: "8px",
              border: "1px solid #D6CCC0",
              background: "#FFFFFF",
              color: "#3C1628",
              fontSize: "0.76rem",
              fontWeight: 600,
              textDecoration: "none",
            }}
          >
            <Plus size={12} /> Log Period
          </Link>
          <Link
            href="/my-journey/journal"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "4px",
              padding: "6px 10px",
              borderRadius: "8px",
              border: "1px solid #D6CCC0",
              background: "#FFFFFF",
              color: "#3C1628",
              fontSize: "0.76rem",
              fontWeight: 600,
              textDecoration: "none",
            }}
          >
            <NotebookPen size={12} /> Log Journal / Symptoms
          </Link>
          {onQuickOvulationLog && (
            <button
              type="button"
              onClick={() => onQuickOvulationLog(selectedIso)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "4px",
                padding: "6px 10px",
                borderRadius: "8px",
                border: "1px solid #D6CCC0",
                background: "#FFFFFF",
                color: "#3C1628",
                fontSize: "0.76rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              <FlaskConical size={12} color="#8B5FA8" /> Record Ovulation Test
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
