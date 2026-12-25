import type { Shipment } from "@/types";

export interface ReportGroup {
  label: string;
  compliance: number;
  shipments: number;
}

export interface ReportSummary {
  compliance: number;
  monitored: number;
  excursions: number;
  avgExcursionMinutes: number;
  onTime: number;
  delayed: number;
  atRisk: number;
  trend: (ReportGroup & { start: number })[];
  byProduct: ReportGroup[];
  byRoute: ReportGroup[];
}

const round1 = (value: number) => Math.round(value * 10) / 10;

function average(values: number[]): number {
  return values.length === 0 ? 0 : round1(values.reduce((sum, v) => sum + v, 0) / values.length);
}

function groupBy(shipments: Shipment[], key: (s: Shipment) => string): ReportGroup[] {
  const groups = new Map<string, number[]>();
  for (const shipment of shipments) {
    const label = key(shipment);
    groups.set(label, [...(groups.get(label) ?? []), shipment.compliance]);
  }
  return [...groups.entries()]
    .map(([label, values]) => ({ label, compliance: average(values), shipments: values.length }))
    .sort((a, b) => b.shipments - a.shipments || a.label.localeCompare(b.label));
}

/**
 * Turns the shipments of a period into the figures the Reports page shows.
 * Compliance is the average share of time each shipment stayed inside its safe range.
 */
export function buildReport(
  shipments: Shipment[],
  period: { from: number; to: number; buckets: number },
): ReportSummary {
  const excursions = shipments.reduce((sum, s) => sum + s.excursions, 0);
  const excursionMinutes = shipments.reduce((sum, s) => sum + s.excursionMinutes, 0);
  const span = (period.to - period.from) / period.buckets;

  const trend = Array.from({ length: period.buckets }, (_, index) => {
    const start = period.from + index * span;
    const end = index === period.buckets - 1 ? period.to + 1 : start + span;
    const inBucket = shipments.filter((s) => {
      const created = new Date(s.createdAt).getTime();
      return created >= start && created < end;
    });
    return {
      label: "",
      start,
      compliance: average(inBucket.map((s) => s.compliance)),
      shipments: inBucket.length,
    };
  });

  return {
    compliance: shipments.length === 0 ? 0 : average(shipments.map((s) => s.compliance)),
    monitored: shipments.length,
    excursions,
    avgExcursionMinutes: excursions === 0 ? 0 : Math.round(excursionMinutes / excursions),
    onTime: shipments.filter((s) => s.status === "delivered" && s.delayedMinutes === 0).length,
    delayed: shipments.filter((s) => s.delayedMinutes > 0).length,
    atRisk: shipments.filter((s) => s.health === "critical" || s.health === "at_risk").length,
    trend,
    byProduct: groupBy(shipments, (s) => s.product),
    byRoute: groupBy(shipments, (s) => `${s.origin} → ${s.destination}`),
  };
}

export function deliveryStatusOf(shipment: Shipment): "Delivered" | "Delayed" | "In transit" | "Scheduled" {
  if (shipment.delayedMinutes > 0) return "Delayed";
  if (shipment.status === "delivered") return "Delivered";
  return shipment.status === "scheduled" ? "Scheduled" : "In transit";
}
