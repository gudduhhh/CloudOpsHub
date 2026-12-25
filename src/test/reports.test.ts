import { describe, expect, it } from "vitest";

import { buildReport } from "@/lib/reports";
import type { Shipment } from "@/types";

const DAY = 86_400_000;
const from = Date.UTC(2026, 11, 1);

function shipment(patch: Partial<Shipment>): Shipment {
  return {
    id: "CCG-1",
    product: "Insulin glargine",
    category: "Medicines",
    origin: "Hyderabad",
    destination: "Bengaluru",
    hubId: null,
    range: { min: 2, max: 8 },
    currentTemperature: 5,
    humidity: 50,
    status: "delivered",
    health: "delivered",
    sensorId: null,
    assignedTo: null,
    progress: 100,
    eta: new Date(from + DAY).toISOString(),
    delayedMinutes: 0,
    compliance: 100,
    excursions: 0,
    excursionMinutes: 0,
    createdAt: new Date(from + DAY).toISOString(),
    updatedAt: new Date(from + DAY).toISOString(),
    lastReadingAt: null,
    deliveredAt: new Date(from + DAY).toISOString(),
    ...patch,
  };
}

describe("buildReport", () => {
  const shipments = [
    shipment({ id: "A", compliance: 100 }),
    shipment({ id: "B", compliance: 90, excursions: 2, excursionMinutes: 40, delayedMinutes: 30 }),
    shipment({ id: "C", compliance: 95, excursions: 1, excursionMinutes: 8, product: "Toned milk", createdAt: new Date(from + 5 * DAY).toISOString() }),
    shipment({ id: "D", compliance: 91, status: "in_transit", health: "critical", createdAt: new Date(from + 6 * DAY).toISOString() }),
  ];
  const report = buildReport(shipments, { from, to: from + 8 * DAY, buckets: 2 });

  it("averages compliance across the shipments monitored", () => {
    expect(report.monitored).toBe(4);
    expect(report.compliance).toBe(94);
  });

  it("totals excursions and averages their duration", () => {
    expect(report.excursions).toBe(3);
    expect(report.avgExcursionMinutes).toBe(16);
  });

  it("separates on-time, delayed and at-risk shipments", () => {
    expect(report.onTime).toBe(2);
    expect(report.delayed).toBe(1);
    expect(report.atRisk).toBe(1);
  });

  it("splits the period into equal parts for the trend and groups by product", () => {
    expect(report.trend.map((point) => point.shipments)).toEqual([2, 2]);
    expect(report.trend[0]?.compliance).toBe(95);
    expect(report.byProduct[0]).toEqual({ label: "Insulin glargine", compliance: 93.7, shipments: 3 });
  });
});
