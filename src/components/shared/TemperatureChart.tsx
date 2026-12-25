import {
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { formatDayTime, formatRange, formatShortDate, formatTemperature, formatTime, toUnit } from "@/lib/formatters";
import type { Reading, ReadingStatus, TemperatureRange } from "@/types";

const STATUS_LABEL: Record<ReadingStatus, string> = {
  normal: "Within safe range",
  warning: "Outside safe range",
  critical: "Critical excursion",
};

const STATUS_COLOR: Record<ReadingStatus, string> = {
  normal: "var(--success)",
  warning: "var(--warning)",
  critical: "var(--critical)",
};

interface TemperatureChartProps {
  readings: Reading[];
  range: TemperatureRange;
  /** Pixel height, or "100%" to fill a positioned parent. */
  height?: number | "100%";
  /** Show the date instead of the time on the axis when the window spans several days. */
  showDate?: boolean;
  /** Writes the safe range inside its band. */
  labelBand?: boolean;
}

type Point = Reading & { value: number };

interface TooltipContentProps {
  active?: boolean;
  payload?: { payload?: Point }[];
}

function ChartTooltip({ active, payload }: TooltipContentProps) {
  const reading = payload?.[0]?.payload;
  if (!active || !reading) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-overlay">
      <p className="tabular text-muted-foreground">{formatDayTime(reading.at)}</p>
      <p className="tabular mt-0.5 text-sm font-semibold">{formatTemperature(reading.temperature)}</p>
      <p className="mt-0.5 flex items-center gap-1.5">
        <span aria-hidden="true" className="size-1.5 rounded-full" style={{ backgroundColor: STATUS_COLOR[reading.status] }} />
        {STATUS_LABEL[reading.status]}
      </p>
    </div>
  );
}

interface DotProps {
  cx?: number;
  cy?: number;
  index?: number;
  payload?: Point;
}

/** Marks out-of-range readings; the latest one gets a larger dot. */
function makeDot(lastIndex: number) {
  return function ReadingDot({ cx, cy, index, payload }: DotProps) {
    if (cx === undefined || cy === undefined || !payload) return <g key={index} />;
    const isLast = index === lastIndex;
    if (payload.status === "normal" && !isLast) return <g key={index} />;
    return (
      <circle
        key={index}
        cx={cx}
        cy={cy}
        r={isLast ? 4.5 : 2.5}
        fill={payload.status === "normal" ? "var(--primary)" : STATUS_COLOR[payload.status]}
        stroke="var(--card)"
        strokeWidth={isLast ? 2 : 1}
      />
    );
  };
}

export function TemperatureChart({
  readings,
  range,
  height = 260,
  showDate = false,
  labelBand = false,
}: TemperatureChartProps) {
  const data: Point[] = readings.map((reading) => ({ ...reading, value: toUnit(reading.temperature) }));
  const bandMin = toUnit(range.min);
  const bandMax = toUnit(range.max);
  const values = data.map((point) => point.value);
  const low = Math.min(bandMin, ...values);
  const high = Math.max(bandMax, ...values);
  const pad = Math.max(1, (high - low) * 0.18);
  const Dot = makeDot(data.length - 1);

  return (
    <div style={{ height }} role="img" aria-label="Temperature over time against the safe range">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 10, right: 14, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="at"
            tickFormatter={showDate ? formatShortDate : formatTime}
            tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
            tickLine={false}
            axisLine={{ stroke: "var(--border)" }}
            minTickGap={showDate ? 64 : 48}
            tickMargin={8}
          />
          <YAxis
            domain={[Math.floor(low - pad), Math.ceil(high + pad)]}
            tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
            tickLine={false}
            axisLine={false}
            width={44}
            unit="°"
            allowDecimals={false}
          />
          <ReferenceArea
            y1={bandMin}
            y2={bandMax}
            fill="var(--success)"
            fillOpacity={0.12}
            stroke="none"
            ifOverflow="extendDomain"
            {...(labelBand
              ? {
                  label: {
                    value: `Safe zone: ${formatRange(range)}`,
                    position: "insideTopLeft" as const,
                    fill: "var(--success)",
                    fontSize: 12,
                    fontWeight: 600,
                  },
                }
              : {})}
          />
          <Tooltip
            content={<ChartTooltip />}
            cursor={{ stroke: "var(--muted-foreground)", strokeOpacity: 0.4 }}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="value"
            stroke="var(--primary)"
            strokeWidth={2.25}
            dot={<Dot />}
            activeDot={{ r: 4, fill: "var(--primary)", stroke: "var(--card)", strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
