import { Pill } from "@/components/shared/StatusBadge";
import type { AlertSeverity } from "@/types";

export function SeverityBadge({ severity }: { severity: AlertSeverity }) {
  return (
    <Pill tone={severity === "critical" ? "critical" : "warning"} dot className="uppercase tracking-wide">
      {severity === "critical" ? "Critical" : "Warning"}
    </Pill>
  );
}
