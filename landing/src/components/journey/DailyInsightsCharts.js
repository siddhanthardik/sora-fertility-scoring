"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Activity, ArrowRight } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  computeWellnessAnalytics,
  formatFullDisplayDate,
} from "@/lib/journey/analytics";
import {
  ChartContainer,
  EmptyState,
  ModalDialog,
} from "@/components/journey/JourneyPrimitives";

const TABS = [
  { id: "energy", label: "Energy" },
  { id: "mood", label: "Mood" },
  { id: "symptoms", label: "Symptoms" },
  { id: "activity", label: "Activity" },
];

const MOOD_COLORS = {
  Calm: "#5E7C6B",
  Balanced: "#6B8E7A",
  Energised: "#B85D6F",
  Low: "#8B5FA8",
  Anxious: "#C87A8A",
  Irritable: "#9C4355",
};

const SYMPTOM_COLORS = [
  "#B85D6F",
  "#5E7C6B",
  "#8B5FA8",
  "#9C4355",
  "#6B8E7A",
  "#C87A8A",
];

function WellnessLineTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point || !point.hasEntry) return null;

  return (
    <div
      style={{
        background: "#FFFFFF",
        border: "1px solid #E9E2D9",
        borderRadius: "12px",
        padding: "10px 12px",
        boxShadow: "0 4px 16px rgba(60, 22, 40, 0.08)",
        fontSize: "0.8rem",
        color: "#242124",
        lineHeight: 1.5,
      }}
    >
      <div style={{ fontWeight: 700, color: "#3C1628", marginBottom: "4px" }}>
        {formatFullDisplayDate(point.date)}
      </div>
      <div>
        <strong>Energy:</strong> {point.energy !== null ? `${point.energy}/5` : "Not logged"}
      </div>
      <div>
        <strong>Mood:</strong> {point.mood || "Not logged"}
      </div>
      <div>
        <strong>Symptoms:</strong>{" "}
        {point.symptoms?.length > 0 ? point.symptoms.join(", ") : "None logged"}
      </div>
      <div style={{ marginTop: "4px", fontSize: "0.73rem", color: "#B85D6F", fontWeight: 600 }}>
        Click point to view journal entry
      </div>
    </div>
  );
}

function SimpleCountTooltip({ active, payload, unitLabel }) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;
  return (
    <div
      style={{
        background: "#FFFFFF",
        border: "1px solid #E9E2D9",
        borderRadius: "10px",
        padding: "8px 11px",
        fontSize: "0.8rem",
        color: "#3C1628",
        boxShadow: "0 4px 12px rgba(60, 22, 40, 0.08)",
      }}
    >
      <strong>{item.name}</strong>: {item.count} {unitLabel}
    </div>
  );
}

export default function DailyInsightsCharts({
  journal = [],
  todayIso,
  onSelectEntry,
}) {
  const [rangeDays, setRangeDays] = useState(30);
  const [activeTab, setActiveTab] = useState("energy");
  const [showEnergySeries, setShowEnergySeries] = useState(true);
  const [showSymptomsSeries, setShowSymptomsSeries] = useState(true);
  const [selectedPoint, setSelectedPoint] = useState(null);

  const wellness = useMemo(
    () => computeWellnessAnalytics(journal, rangeDays, todayIso),
    [journal, rangeDays, todayIso]
  );

  const handleOpenEntry = (point) => {
    if (!point || !point.hasEntry) return;
    if (onSelectEntry) {
      const matched = journal.find(
        (j) => j.entry_date === point.date || (point.entryId && j.id === point.entryId)
      );
      if (matched) {
        onSelectEntry(matched);
        return;
      }
    }
    setSelectedPoint(point);
  };

  return (
    <>
      <ChartContainer
        title="Wellness Trends & Daily Insights"
        subtitle={`Last ${rangeDays} days • ${wellness.entryCount} journal entr${
          wellness.entryCount === 1 ? "y" : "ies"
        }${wellness.avgEnergy ? ` • Avg energy ${wellness.avgEnergy}/5` : ""}`}
        actions={
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }} role="group" aria-label="Timeframe filter">
            {[7, 30, 90].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setRangeDays(d)}
                aria-pressed={rangeDays === d}
                style={{
                  padding: "5px 10px",
                  borderRadius: "999px",
                  border: rangeDays === d ? "1px solid #B85D6F" : "1px solid #E9E2D9",
                  background: rangeDays === d ? "#F8ECEE" : "#FFFFFF",
                  color: rangeDays === d ? "#3C1628" : "#5C5658",
                  fontSize: "0.76rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {d}d
              </button>
            ))}
          </div>
        }
      >
        {/* Interactive Metric Tabs */}
        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "14px" }} role="tablist">
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                style={{
                  padding: "6px 12px",
                  borderRadius: "999px",
                  border: active ? "1px solid #B85D6F" : "1px solid #EAE0D8",
                  background: active ? "#B85D6F" : "#FAF7F2",
                  color: active ? "#FFFFFF" : "#5C5658",
                  fontSize: "0.8rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {wellness.entryCount === 0 ? (
          <EmptyState
            icon={<Activity size={20} />}
            title="No Journal Entries in This Window"
            description="Log daily mood, energy, and symptoms in your Daily Journal to visualize personal trends."
            action={
              <Link
                href="/my-journey/journal"
                style={{
                  display: "inline-flex",
                  padding: "8px 14px",
                  borderRadius: "9px",
                  background: "#3C1628",
                  color: "#FFFFFF",
                  textDecoration: "none",
                  fontSize: "0.84rem",
                  fontWeight: 600,
                }}
              >
                Write Journal Entry
              </Link>
            }
          />
        ) : activeTab === "energy" ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ width: "100%", height: "220px" }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={wellness.dailySeries}
                  onClick={(state) => {
                    const payload = state?.activePayload?.[0]?.payload;
                    if (payload) handleOpenEntry(payload);
                  }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFE7DE" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#7C6D73" }} />
                  <YAxis domain={[0, 5]} ticks={[1, 2, 3, 4, 5]} tick={{ fontSize: 11, fill: "#7C6D73" }} />
                  <Tooltip content={<WellnessLineTooltip />} />
                  {showEnergySeries && (
                    <Line
                      type="monotone"
                      dataKey="energy"
                      name="Energy (1–5)"
                      stroke="#B85D6F"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: "#B85D6F", stroke: "#FFFFFF", strokeWidth: 1.5 }}
                      activeDot={{ r: 6, cursor: "pointer" }}
                      connectNulls={false}
                      isAnimationActive={false}
                    />
                  )}
                  {showSymptomsSeries && (
                    <Line
                      type="monotone"
                      dataKey="symptomCount"
                      name="Symptoms Logged"
                      stroke="#5E7C6B"
                      strokeWidth={2}
                      strokeDasharray="4 3"
                      dot={{ r: 3.5, fill: "#5E7C6B", stroke: "#FFFFFF", strokeWidth: 1.5 }}
                      activeDot={{ r: 5, cursor: "pointer" }}
                      connectNulls={false}
                      isAnimationActive={false}
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* Interactive Series Toggle Legend */}
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px",
                paddingTop: "6px",
                borderTop: "1px solid #EFE7DE",
                fontSize: "0.75rem",
                color: "#5C5658",
              }}
            >
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={() => setShowEnergySeries((v) => !v)}
                  aria-pressed={showEnergySeries}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "4px 10px",
                    borderRadius: "999px",
                    border: `1px solid ${showEnergySeries ? "#B85D6F" : "#E9E2D9"}`,
                    background: showEnergySeries ? "#F8ECEE" : "#FAF7F2",
                    color: showEnergySeries ? "#3C1628" : "#8D8286",
                    fontSize: "0.74rem",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <span style={{ width: "10px", height: "3px", background: "#B85D6F" }} />
                  Energy (1–5)
                </button>
                <button
                  type="button"
                  onClick={() => setShowSymptomsSeries((v) => !v)}
                  aria-pressed={showSymptomsSeries}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "4px 10px",
                    borderRadius: "999px",
                    border: `1px solid ${showSymptomsSeries ? "#5E7C6B" : "#E9E2D9"}`,
                    background: showSymptomsSeries ? "#EDF2EE" : "#FAF7F2",
                    color: showSymptomsSeries ? "#3C1628" : "#8D8286",
                    fontSize: "0.74rem",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <span style={{ width: "10px", borderTop: "2px dashed #5E7C6B" }} />
                  Symptoms Logged
                </button>
              </div>
              <span>Gaps indicate days without logged entries.</span>
            </div>
          </div>
        ) : activeTab === "mood" ? (
          wellness.moodCounts.length === 0 ? (
            <EmptyState
              icon={<Activity size={20} />}
              title="No Mood Tags Logged"
              description="Choose a mood in your Daily Journal check-ins to track mood patterns."
            />
          ) : (
            <div style={{ width: "100%", height: "220px" }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={wellness.moodCounts}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFE7DE" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#7C6D73" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#7C6D73" }} />
                  <Tooltip content={<SimpleCountTooltip unitLabel="days logged" />} />
                  <Bar dataKey="count" name="Days Logged" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                    {wellness.moodCounts.map((entry, idx) => (
                      <Cell
                        key={entry.name}
                        fill={MOOD_COLORS[entry.name] || SYMPTOM_COLORS[idx % SYMPTOM_COLORS.length]}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )
        ) : activeTab === "symptoms" ? (
          wellness.symptomCounts.length === 0 ? (
            <EmptyState
              icon={<Activity size={20} />}
              title="No Symptoms Recorded"
              description="Tag physical symptoms or observations in your Daily Journal to see frequency."
            />
          ) : (
            <div style={{ width: "100%", height: "220px" }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={wellness.symptomCounts} layout="vertical" margin={{ left: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFE7DE" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "#7C6D73" }} />
                  <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11, fill: "#3C1628" }} />
                  <Tooltip content={<SimpleCountTooltip unitLabel="occurrences" />} />
                  <Bar dataKey="count" name="Occurrences" radius={[0, 6, 6, 0]} isAnimationActive={false}>
                    {wellness.symptomCounts.map((entry, idx) => (
                      <Cell
                        key={entry.name}
                        fill={SYMPTOM_COLORS[idx % SYMPTOM_COLORS.length]}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "10px" }}>
            <div style={{ padding: "14px", borderRadius: "12px", background: "#FAF7F2", border: "1px solid #EFE7DE" }}>
              <div style={{ fontSize: "0.75rem", color: "#7D7075", fontWeight: 600 }}>Journal Check-ins</div>
              <div style={{ fontFamily: "var(--font-display, Georgia, serif)", fontSize: "1.6rem", fontWeight: 700, color: "#3C1628", marginTop: "4px" }}>
                {wellness.entryCount}
              </div>
              <div style={{ fontSize: "0.76rem", color: "#5C5658" }}>In last {rangeDays} days</div>
            </div>

            <div style={{ padding: "14px", borderRadius: "12px", background: "#FAF7F2", border: "1px solid #EFE7DE" }}>
              <div style={{ fontSize: "0.75rem", color: "#7D7075", fontWeight: 600 }}>Top Mood</div>
              <div style={{ fontFamily: "var(--font-display, Georgia, serif)", fontSize: "1.25rem", fontWeight: 700, color: "#3C1628", marginTop: "6px" }}>
                {wellness.moodCounts[0]?.name || "—"}
              </div>
              <div style={{ fontSize: "0.76rem", color: "#5C5658" }}>
                {wellness.moodCounts[0] ? `${wellness.moodCounts[0].count} day(s)` : "No mood logged"}
              </div>
            </div>

            <div style={{ padding: "14px", borderRadius: "12px", background: "#FAF7F2", border: "1px solid #EFE7DE" }}>
              <div style={{ fontSize: "0.75rem", color: "#7D7075", fontWeight: 600 }}>Most Frequent Symptom</div>
              <div style={{ fontFamily: "var(--font-display, Georgia, serif)", fontSize: "1.1rem", fontWeight: 700, color: "#3C1628", marginTop: "6px" }}>
                {wellness.symptomCounts[0]?.name || "—"}
              </div>
              <div style={{ fontSize: "0.76rem", color: "#5C5658" }}>
                {wellness.symptomCounts[0] ? `${wellness.symptomCounts[0].count} time(s)` : "No symptoms logged"}
              </div>
            </div>
          </div>
        )}
      </ChartContainer>

      <ModalDialog
        open={Boolean(selectedPoint)}
        onClose={() => setSelectedPoint(null)}
        title={selectedPoint ? `Journal Entry — ${formatFullDisplayDate(selectedPoint.date)}` : "Journal Entry"}
        maxWidth="460px"
      >
        {selectedPoint && (
          <div style={{ display: "grid", gap: "12px", fontSize: "0.88rem", color: "#4A4346" }}>
            <div>
              <strong>Energy Level:</strong>{" "}
              {selectedPoint.energy !== null ? `${selectedPoint.energy}/5` : "Not logged"}
            </div>
            <div>
              <strong>Mood:</strong> {selectedPoint.mood || "Not logged"}
            </div>
            <div>
              <strong>Symptoms &amp; Observations:</strong>{" "}
              {selectedPoint.symptoms?.length > 0 ? selectedPoint.symptoms.join(", ") : "None logged"}
            </div>
            {selectedPoint.notes && (
              <div style={{ padding: "10px 12px", borderRadius: "10px", background: "#FAF7F2", border: "1px solid #EFE7DE" }}>
                {selectedPoint.notes}
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "6px" }}>
              <button
                type="button"
                onClick={() => setSelectedPoint(null)}
                style={{
                  padding: "8px 14px",
                  borderRadius: "9px",
                  border: "1px solid #D6CCC0",
                  background: "#FFFFFF",
                  color: "#3C1628",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Close
              </button>
              <Link
                href="/my-journey/journal"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "8px 14px",
                  borderRadius: "9px",
                  background: "#3C1628",
                  color: "#FFFFFF",
                  textDecoration: "none",
                  fontWeight: 600,
                }}
              >
                Open Daily Journal <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        )}
      </ModalDialog>
    </>
  );
}
