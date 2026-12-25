import { SENSOR_STATE_LABEL } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { AlertStatus, SensorState, ShipmentHealth } from "@/types";

type Tone = "critical" | "warning" | "success" | "primary" | "neutral";

const TONE: Record<Tone, string> = {
  critical: "bg-critical-soft text-critical",
  warning: "bg-warning-soft text-warning",
  success: "bg-success-soft text-success",
  primary: "bg-primary-soft text-primary",
  neutral: "bg-muted text-muted-foreground",
};

const DOT: Record<Tone, string> = {
  critical: "bg-critical",
  warning: "bg-warning",
  success: "bg-success",
  primary: "bg-primary",
  neutral: "bg-muted-foreground",
};

interface PillProps {
  tone: Tone;
  children: React.ReactNode;
  dot?: boolean;
  className?: string;
}

/** Soft tinted label. Red, amber and green are used only for status. */
export function Pill({ tone, children, dot = false, className }: PillProps) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold",
        TONE[tone],
        className,
      )}
    >
      {dot ? <span aria-hidden="true" className={cn("size-1.5 rounded-full", DOT[tone])} /> : null}
      {children}
    </span>
  );
}

const HEALTH: Record<ShipmentHealth, { label: string; tone: Tone }> = {
  critical: { label: "Critical", tone: "critical" },
  at_risk: { label: "At risk", tone: "warning" },
  delayed: { label: "Delayed", tone: "warning" },
  in_transit: { label: "In transit", tone: "primary" },
  delivered: { label: "Delivered", tone: "success" },
  scheduled: { label: "Scheduled", tone: "neutral" },
};

export function healthLabel(health: ShipmentHealth): string {
  return HEALTH[health].label;
}

export function HealthBadge({ health, className }: { health: ShipmentHealth; className?: string }) {
  const { label, tone } = HEALTH[health];
  return (
    <Pill tone={tone} {...(className ? { className } : {})}>
      {label}
    </Pill>
  );
}

const SENSOR_TONE: Record<SensorState, Tone> = {
  online: "success",
  offline: "critical",
  low_battery: "warning",
  weak_signal: "warning",
  calibration_due: "warning",
  unassigned: "neutral",
};

export function SensorStateBadge({ state }: { state: SensorState }) {
  return (
    <Pill tone={SENSOR_TONE[state]} dot>
      {SENSOR_STATE_LABEL[state]}
    </Pill>
  );
}

const ALERT_STATUS: Record<AlertStatus, { label: string; tone: Tone }> = {
  open: { label: "Unresolved", tone: "critical" },
  acknowledged: { label: "Acknowledged", tone: "primary" },
  resolved: { label: "Resolved", tone: "success" },
};

export function AlertStatusBadge({ status }: { status: AlertStatus }) {
  const { label, tone } = ALERT_STATUS[status];
  return <Pill tone={tone}>{label}</Pill>;
}
