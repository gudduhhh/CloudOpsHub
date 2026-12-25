import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export interface StatItem {
  label: string;
  value: string | number;
  icon?: LucideIcon;
  tone?: "default" | "critical" | "warning" | "success" | "primary";
  /** Colours the number as well as the icon. */
  emphasise?: boolean;
}

const TONE = {
  default: "text-muted-foreground",
  critical: "text-critical",
  warning: "text-warning",
  success: "text-success",
  primary: "text-primary",
};

/** One slim strip of figures instead of a row of large cards. */
export function StatStrip({ items, label }: { items: StatItem[]; label: string }) {
  return (
    <section aria-label={label} className="panel">
      <dl className="grid grid-cols-2 lg:grid-cols-4">
        {items.map((item, index) => (
          <div
            key={item.label}
            className={cn(
              "flex items-center gap-3.5 px-5 py-4 lg:px-7",
              index % 2 === 1 && "border-l",
              index >= 2 && "border-t lg:border-t-0",
              index === 2 && "lg:border-l",
            )}
          >
            {item.icon ? (
              <item.icon aria-hidden="true" className={cn("size-6 shrink-0", TONE[item.tone ?? "default"])} strokeWidth={1.75} />
            ) : null}
            <div className="min-w-0">
              <dt className="truncate text-sm text-muted-foreground">{item.label}</dt>
              <dd
                className={cn(
                  "tabular text-2xl font-bold leading-tight",
                  item.emphasise ? TONE[item.tone ?? "default"] : "text-foreground",
                )}
              >
                {item.value}
              </dd>
            </div>
          </div>
        ))}
      </dl>
    </section>
  );
}
