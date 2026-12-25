import { WEAK_SIGNAL_BELOW } from "@/lib/api";
import { cn } from "@/lib/utils";

export function BatteryMeter({ value, warnBelow }: { value: number; warnBelow: number }) {
  const low = value < warnBelow;
  return (
    <div className="w-[84px]">
      <p className="tabular text-sm font-medium">{value}%</p>
      <div className="mt-1 h-1.5 rounded-full bg-border" role="img" aria-label={`Battery ${value}%${low ? ", low" : ""}`}>
        <div className={cn("h-full rounded-full", low ? "bg-critical" : "bg-success")} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

export function signalLabel(value: number, online: boolean): string {
  if (!online || value === 0) return "No signal";
  if (value < WEAK_SIGNAL_BELOW) return "Weak";
  return value < 80 ? "Good" : "Strong";
}

export function SignalMeter({ value, online }: { value: number; online: boolean }) {
  const bars = !online || value === 0 ? 0 : value < WEAK_SIGNAL_BELOW ? 1 : value < 60 ? 2 : value < 80 ? 3 : 4;
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span aria-hidden="true" className="flex items-end gap-0.5">
        {[1, 2, 3, 4].map((bar) => (
          <span
            key={bar}
            className={cn("w-1 rounded-xs", bar <= bars ? (bars === 1 ? "bg-warning" : "bg-success") : "bg-border")}
            style={{ height: 3 + bar * 3 }}
          />
        ))}
      </span>
      {signalLabel(value, online)}
    </span>
  );
}
