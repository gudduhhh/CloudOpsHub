import { getDisplay } from "@/lib/display";
import type { ReadingStatus, TemperatureRange } from "@/types";

/** Uses a true minus sign so negative values align and read clearly. */
function signed(value: number, digits: number): string {
  const text = Math.abs(value).toFixed(digits);
  return value < 0 && Number(text) !== 0 ? `\u2212${text}` : text;
}

/** Converts a stored Celsius value to the unit chosen in Settings. */
export function toUnit(celsius: number): number {
  return getDisplay().unit === "fahrenheit" ? celsius * 1.8 + 32 : celsius;
}

export function unitLabel(): string {
  return getDisplay().unit === "fahrenheit" ? "°F" : "°C";
}

export function formatTemperature(value: number | null): string {
  if (value === null) return "—";
  return `${signed(toUnit(value), 1)} ${unitLabel()}`;
}

export function formatRange(range: TemperatureRange): string {
  return `${signed(Math.round(toUnit(range.min)), 0)} to ${signed(Math.round(toUnit(range.max)), 0)} ${unitLabel()}`;
}

function parts(iso: string): Record<string, string> {
  const { timeZone, timeFormat } = getDisplay();
  const formatter = new Intl.DateTimeFormat("en-IN", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: timeFormat === "12h",
    timeZone,
  });
  const out: Record<string, string> = {};
  for (const part of formatter.formatToParts(new Date(iso))) out[part.type] = part.value;
  return out;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatTime(iso: string): string {
  const p = parts(iso);
  const suffix = p["dayPeriod"] ? ` ${p["dayPeriod"].toUpperCase()}` : "";
  return `${p["hour"] ?? ""}:${p["minute"] ?? ""}${suffix}`;
}

export function formatDate(iso: string): string {
  const p = parts(iso);
  const day = p["day"] ?? "";
  const month = p["month"] ?? "";
  const year = p["year"] ?? "";
  switch (getDisplay().dateFormat) {
    case "mdy":
      return `${month} ${day}, ${year}`;
    case "iso": {
      const index = MONTHS.findIndex((m) => month.startsWith(m));
      return `${year}-${String(index + 1).padStart(2, "0")}-${day}`;
    }
    default:
      return `${day} ${month} ${year}`;
  }
}

/** "12 Dec" for chart axes and compact lists. */
export function formatShortDate(iso: string): string {
  const p = parts(iso);
  return `${Number(p["day"] ?? 0)} ${p["month"] ?? ""}`;
}

export function formatDayTime(iso: string): string {
  return `${formatDate(iso)}, ${formatTime(iso)}`;
}

export function formatRelative(iso: string, now: number): string {
  const mins = Math.round((now - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} h ${mins % 60} min ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} ${days === 1 ? "day" : "days"} ago`;
  return formatDate(iso);
}

/** "in 3 h 5 min" for a future time, "22 min late" for a past one. */
export function formatEta(iso: string, now: number): string {
  const mins = Math.round((new Date(iso).getTime() - now) / 60_000);
  if (mins >= 0) return mins < 1 ? "Arriving now" : `in ${formatDuration(mins)}`;
  return `${formatDuration(-mins)} late`;
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours >= 48) return `${Math.round(hours / 24)} days`;
  const rest = minutes % 60;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

export function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

/**
 * Within range is normal. Outside it is a warning, and beyond the critical threshold
 * (1.5 °C unless Settings says otherwise) it is critical.
 */
export function classifyTemperature(value: number, range: TemperatureRange): ReadingStatus {
  const { warningThreshold, criticalThreshold } = getDisplay();
  const deviation = value > range.max ? value - range.max : value < range.min ? range.min - value : 0;
  if (deviation > criticalThreshold) return "critical";
  return deviation > warningThreshold ? "warning" : "normal";
}

export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = words[0]?.[0] ?? "";
  const last = words.length > 1 ? (words[words.length - 1]?.[0] ?? "") : "";
  return (first + last).toUpperCase() || "?";
}
