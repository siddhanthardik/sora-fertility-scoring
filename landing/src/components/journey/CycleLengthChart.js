"use client";

import { useRouter } from "next/navigation";
import { CalendarDays, CheckCircle2 } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatFullDisplayDate } from "@/lib/journey/analytics";
import { ChartContainer, EmptyState } from "@/components/journey/JourneyPrimitives";

const CYCLE_PALETTE = [
  "#B85D6F", // SORA Rose
  "#5E7C6B", // Muted Sage
  "#8B5FA8", // Lavender
  "#9C4355", // Deep Rose
  "#6B8E7A", // Soft Sage
  "#C87A8A", // Blush Rose
];

function CycleLengthTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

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
        Cycle #{item.cycleNumber} • {item.cycleLength} days
      </div>
      <div>
        <strong>Period start:</strong> {formatFullDisplayDate(item.startDate)}
      </div>
      <div>
        <strong>Next recorded start:</strong>{" "}
        {item.nextStartDate ? formatFullDisplayDate(item.nextStartDate) : "Not recorded"}
      </div>
      <div style={{ marginTop: "4px", fontSize: "0.74rem", color: "#B85D6F", fontWeight: 600 }}>
        Click bar to view cycle record
      </div>
    </div>
  );
}

export default function CycleLengthChart({
  cycleAnalytics,
  onSelectCycle,
  loading = false,
}) {
  const router = useRouter();
  const {
    lengthSeries = [],
    averageCycleLength,
    cycleVariationDays,
    regularityLabel,
  } = cycleAnalytics || {};

  const handleBarClick = (entry) => {
    const item = entry?.payload || entry;
    if (!item) return;
    if (onSelectCycle) {
      onSelectCycle(item);
      return;
    }
    const target = item.cycleId
      ? `/my-journey/cycle?highlight=${encodeURIComponent(item.cycleId)}`
      : "/my-journey/cycle";
    router.push(target);
  };

  return (
    <ChartContainer
      title="Cycle Length History"
      subtitle={
        lengthSeries.length > 0
          ? `Actual intervals across ${lengthSeries.length} completed cycle${
              lengthSeries.length === 1 ? "" : "s"
            }`
          : "Days between consecutive recorded period start dates"
      }
      actions={
        regularityLabel ? (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              padding: "4px 10px",
              borderRadius: "999px",
              background: "#EDF2EE",
              color: "#436150",
              fontSize: "0.75rem",
              fontWeight: 700,
              border: "1px solid #C6D8CC",
            }}
          >
            <CheckCircle2 size={13} aria-hidden="true" />
            {regularityLabel}
            {cycleVariationDays !== null ? ` (±${cycleVariationDays}d)` : ""}
          </span>
        ) : null
      }
    >
      {loading ? (
        <div
          style={{
            height: "230px",
            borderRadius: "12px",
            background: "#FAF7F2",
            border: "1px solid #EFE7DE",
          }}
          aria-busy="true"
        />
      ) : lengthSeries.length === 0 ? (
        <EmptyState
          icon={<CalendarDays size={20} />}
          title="Add a second cycle to see length history"
          description="Cycle lengths are calculated only from consecutive recorded period start dates—never fabricated."
        />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <div style={{ width: "100%", height: "230px" }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={lengthSeries} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFE7DE" vertical={false} />
                <XAxis
                  dataKey="shortDate"
                  tick={{ fontSize: 11, fill: "#5C5658" }}
                  axisLine={{ stroke: "#E9E2D9" }}
                  tickLine={false}
                />
                <YAxis
                  domain={[14, "auto"]}
                  tick={{ fontSize: 11, fill: "#5C5658" }}
                  unit="d"
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<CycleLengthTooltip />} cursor={{ fill: "#FAF7F2" }} />
                {averageCycleLength !== null && (
                  <ReferenceLine
                    y={averageCycleLength}
                    stroke="#3C1628"
                    strokeDasharray="5 5"
                    strokeWidth={1.5}
                    label={{
                      value: `Avg ${averageCycleLength}d`,
                      position: "insideTopRight",
                      fill: "#3C1628",
                      fontSize: 11,
                      fontWeight: 700,
                    }}
                  />
                )}
                <Bar
                  dataKey="cycleLength"
                  name="Cycle Length"
                  radius={[6, 6, 0, 0]}
                  style={{ cursor: "pointer" }}
                  onClick={handleBarClick}
                  isAnimationActive={false}
                >
                  {lengthSeries.map((entry, idx) => (
                    <Cell
                      key={entry.startDate}
                      fill={CYCLE_PALETTE[idx % CYCLE_PALETTE.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Accessible legend + keyboard navigation pills */}
          <div
            role="region"
            aria-label="Cycle length legend and quick select"
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "10px",
              paddingTop: "6px",
              borderTop: "1px solid #EFE7DE",
              fontSize: "0.76rem",
              color: "#5C5658",
            }}
          >
            <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", alignItems: "center" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                <span style={{ width: "10px", height: "10px", borderRadius: "3px", background: "#B85D6F" }} />
                Recorded Cycle Length (days)
              </span>
              {averageCycleLength !== null && (
                <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                  <span style={{ width: "14px", borderTop: "2px dashed #3C1628" }} />
                  Historical Avg ({averageCycleLength}d)
                </span>
              )}
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
              {lengthSeries.map((item) => (
                <button
                  key={item.startDate}
                  type="button"
                  onClick={() => handleBarClick(item)}
                  style={{
                    padding: "3px 8px",
                    borderRadius: "999px",
                    border: "1px solid #E9E2D9",
                    background: "#FAF7F2",
                    color: "#3C1628",
                    fontSize: "0.72rem",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  #{item.cycleNumber}: {item.cycleLength}d
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </ChartContainer>
  );
}
