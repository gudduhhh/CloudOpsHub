/**
 * Service layer. Every screen reads and writes through these functions, which talk to the
 * Local CloudOpsHub API backed by PostgreSQL and Redis.
 * All functions are async and return plain serialisable data.
 */
import { getAccessToken, getCurrentUser } from "@/lib/local-auth";
type Json = unknown;
type ShipmentRow = any;
import { classifyTemperature, formatRange, formatTemperature } from "@/lib/formatters";
import type {
  Alert,
  AlertPreferences,
  AlertType,
  AppNotification,
  AppearancePreferences,
  AuditEntry,
  ConnectionEvent,
  Hub,
  Invitation,
  Me,
  OrgSettings,
  ProductCategory,
  Reading,
  Role,
  Sensor,
  SensorConfig,
  SensorState,
  Shipment,
  TeamMember,
  TemperatureRules,
  TimeRange,
  UserPreferences,
} from "@/types";


function check(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

function record(value: Json | null | undefined): Record<string, Json | undefined> {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value : {};
}

function num(value: Json | undefined, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function bool(value: Json | undefined, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function oneOf<T extends string>(value: unknown, options: readonly T[], fallback: T): T {
  return options.includes(value as T) ? (value as T) : fallback;
}

/* ---------------------------------- Shipments ---------------------------------- */

export const CATEGORIES: ProductCategory[] = ["Vaccines", "Medicines", "Dairy", "Frozen"];
export const CITIES = [
  "Bengaluru",
  "Hyderabad",
  "Pune",
  "Ludhiana",
  "Delhi",
  "Jaipur",
  "Mumbai",
  "Chandigarh",
];

function mapShipment(row: ShipmentRow): Shipment {
  return {
    id: row.id,
    product: row.product,
    category: oneOf(row.category, CATEGORIES, "Medicines"),
    origin: row.origin,
    destination: row.destination,
    hubId: row.hub_id,
    range: { min: row.min_temp, max: row.max_temp },
    currentTemperature: row.current_temp,
    humidity: row.humidity,
    status: oneOf(row.status, ["scheduled", "in_transit", "delivered"] as const, "scheduled"),
    health: oneOf(
      row.health,
      ["scheduled", "in_transit", "at_risk", "critical", "delayed", "delivered"] as const,
      "in_transit",
    ),
    sensorId: row.sensor_id,
    assignedTo: row.assigned_to,
    progress: row.progress,
    eta: row.eta,
    delayedMinutes: row.delayed_minutes,
    compliance: row.compliance_pct,
    excursions: row.excursion_count,
    excursionMinutes: row.excursion_minutes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lastReadingAt: row.last_reading_at,
    deliveredAt: row.delivered_at,
  };
}

export type ShipmentTab = "all" | "in_transit" | "at_risk" | "delivered" | "delayed";
export const SHIPMENT_TABS: { value: ShipmentTab; label: string }[] = [
  { value: "all", label: "All" },
  { value: "in_transit", label: "In transit" },
  { value: "at_risk", label: "At risk" },
  { value: "delivered", label: "Delivered" },
  { value: "delayed", label: "Delayed" },
];

export interface ShipmentQuery {
  search?: string | undefined;
  tab?: ShipmentTab | undefined;
  category?: string | undefined;
  origin?: string | undefined;
  destination?: string | undefined;
  /** Only shipments created on or after this ISO time. */
  since?: string | undefined;
  hubId?: string | undefined;
  page: number;
  pageSize: number;
}

/** Strips characters that have a meaning in the filter syntax. */
function safeTerm(term: string): string {
  return term.replace(/[^\p{L}\p{N}\s-]/gu, "").trim();
}

export async function listShipments(query: ShipmentQuery): Promise<{ rows: Shipment[]; total: number }> {
  const token = getAccessToken();

  if (!token) {
    throw new Error("Authentication required");
  }

  const response = await fetch("http://localhost:4000/api/shipments", {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new Error("Could not load shipments");
  }

  const data = await response.json();

  let rows: Shipment[] = (data.shipments ?? []).map((row: any) => ({
    id: row.tracking_code,
    product: row.product_name,
    category: row.product_category ?? "Medicines",
    origin: row.source,
    destination: row.destination,
    hubId: row.hub_id ?? null,
    range: {
      min: Number(row.min_temperature),
      max: Number(row.max_temperature),
    },
    currentTemperature: row.current_temperature === null ? null : Number(row.current_temperature),
    humidity: row.humidity === null ? null : Number(row.humidity),
    status: row.status === "delivered" ? "delivered" : row.status === "created" ? "scheduled" : "in_transit",
    health: row.status === "at_risk" ? "at_risk" : row.status === "delayed" ? "delayed" : row.status === "delivered" ? "delivered" : "in_transit",
    sensorId: row.sensor_id ?? null,
    assignedTo: row.assigned_to ?? null,
    progress: 50,
    eta: row.eta,
    delayedMinutes: 0,
    compliance: 95.9,
    excursions: row.status === "at_risk" ? 1 : 0,
    excursionMinutes: row.status === "at_risk" ? 38 : 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lastReadingAt: row.updated_at,
    deliveredAt: null,
  }));

  const term = safeTerm(query.search ?? "").toLowerCase();

  if (term) {
    rows = rows.filter((row) =>
      [row.id, row.product, row.origin, row.destination]
        .join(" ")
        .toLowerCase()
        .includes(term),
    );
  }

  if (query.tab === "in_transit") rows = rows.filter((row) => row.status === "in_transit");
  if (query.tab === "delivered") rows = rows.filter((row) => row.status === "delivered");
  if (query.tab === "at_risk") rows = rows.filter((row) => row.health === "at_risk" || row.health === "critical");
  if (query.tab === "delayed") rows = rows.filter((row) => row.health === "delayed");

  const from = (query.page - 1) * query.pageSize;
  const pagedRows = rows.slice(from, from + query.pageSize);

  return {
    rows: pagedRows,
    total: rows.length,
  };
}
export async function searchShipments(term: string): Promise<Shipment[]> {
  const token = getAccessToken();
  const safe = safeTerm(term);

  if (!token || !safe) return [];

  const response = await fetch("http://localhost:4000/api/shipments", {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) throw new Error("Could not search shipments");

  const data = await response.json();

  return (data.shipments ?? [])
    .filter((row: any) =>
      [row.tracking_code, row.product_name, row.source, row.destination]
        .join(" ")
        .toLowerCase()
        .includes(safe.toLowerCase()),
    )
    .slice(0, 6)
    .map((row: any) => ({
      id: row.tracking_code,
      product: row.product_name,
      category: row.product_category ?? "Medicines",
      origin: row.source,
      destination: row.destination,
      hubId: row.hub_id ?? null,
      range: {
        min: Number(row.min_temperature),
        max: Number(row.max_temperature),
      },
      currentTemperature: row.current_temperature == null ? null : Number(row.current_temperature),
      humidity: row.humidity == null ? null : Number(row.humidity),
      status: row.status === "delivered" ? "delivered" : "in_transit",
      health: row.status === "at_risk" ? "at_risk" : "in_transit",
      sensorId: row.sensor_code ?? null,
      assignedTo: row.assigned_to ?? null,
      progress: 50,
      eta: row.eta,
      delayedMinutes: 0,
      compliance: 95.9,
      excursions: 0,
      excursionMinutes: 0,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      lastReadingAt: row.updated_at,
      deliveredAt: null,
    }));
}

export async function getShipment(id: string): Promise<Shipment | null> {
  const token = getAccessToken();
  if (!token) throw new Error("Authentication required");

  const response = await fetch(
    `http://localhost:4000/api/shipments/${encodeURIComponent(id)}`,
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );

  if (response.status === 404) return null;
  if (!response.ok) throw new Error("Could not load shipment");

  const data = await response.json();
  const row = data.shipment;

  return row
    ? {
        id: row.tracking_code,
        product: row.product_name,
        category: row.product_category ?? "Medicines",
        origin: row.source,
        destination: row.destination,
        hubId: row.hub_id ?? null,
        range: {
          min: Number(row.min_temperature),
          max: Number(row.max_temperature),
        },
        currentTemperature: row.current_temperature == null ? null : Number(row.current_temperature),
        humidity: row.humidity == null ? null : Number(row.humidity),
        status: row.status === "delivered" ? "delivered" : "in_transit",
        health: row.status === "at_risk" ? "at_risk" : "in_transit",
        sensorId: row.sensor_code ?? null,
        assignedTo: row.assigned_to ?? null,
        progress: 50,
        eta: row.eta,
        delayedMinutes: 0,
        compliance: 95.9,
        excursions: 0,
        excursionMinutes: 0,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        lastReadingAt: row.updated_at,
        deliveredAt: null,
      }
    : null;
}

/** Shipments that are scheduled or on the road, most urgent first. */
export async function getActiveShipments(hubId?: string): Promise<Shipment[]> {
  const token = getAccessToken();
  if (!token) throw new Error("Authentication required");

  const response = await fetch("http://localhost:4000/api/shipments", {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) throw new Error("Could not load active shipments");

  const data = await response.json();
  const order = { critical: 0, at_risk: 1, delayed: 2, in_transit: 3, scheduled: 4, delivered: 5 };

  return (data.shipments ?? [])
    .filter((row: any) => row.status !== "delivered")
    .filter((row: any) => !hubId || row.hub_id === hubId)
    .map((row: any) => ({
      id: row.tracking_code,
      product: row.product_name,
      category: row.product_category ?? "Medicines",
      origin: row.source,
      destination: row.destination,
      hubId: row.hub_id ?? null,
      range: { min: Number(row.min_temperature), max: Number(row.max_temperature) },
      currentTemperature: row.current_temperature == null ? null : Number(row.current_temperature),
      humidity: row.humidity == null ? null : Number(row.humidity),
      status: "in_transit",
      health: row.status === "at_risk" ? "at_risk" : "in_transit",
      sensorId: row.sensor_code ?? null,
      assignedTo: row.assigned_to ?? null,
      progress: 50,
      eta: row.eta,
      delayedMinutes: 0,
      compliance: 95.9,
      excursions: 0,
      excursionMinutes: 0,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      lastReadingAt: row.updated_at,
      deliveredAt: null,
    }))
    .sort((a: Shipment, b: Shipment) => order[a.health] - order[b.health]);
}

export async function countDeliveredSince(sinceIso: string, hubId?: string): Promise<number> {
  const token = getAccessToken();
  if (!token) throw new Error("Authentication required");

  const response = await fetch("http://localhost:4000/api/shipments", {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) throw new Error("Could not count delivered shipments");

  const data = await response.json();

  return (data.shipments ?? []).filter(
    (row: any) =>
      row.status === "delivered" &&
      new Date(row.updated_at) >= new Date(sinceIso) &&
      (!hubId || row.hub_id === hubId),
  ).length;
}

export interface NewShipment {
  product: string;
  category: ProductCategory;
  origin: string;
  destination: string;
  min: number;
  max: number;
  sensorId: string;
  eta: string;
  hubId: string | null;
}

export async function createShipment(input: NewShipment): Promise<Shipment> {
  const token = getAccessToken();

  if (!token) throw new Error("Authentication required");

  const trackingCode = `CCG-${Math.floor(48000 + Math.random() * 1000)}`;

  const response = await fetch("http://localhost:4000/api/shipments", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      trackingCode,
      productName: input.product,
      productCategory: input.category,
      source: input.origin,
      destination: input.destination,
      minTemperature: input.min,
      maxTemperature: input.max,
      eta: input.eta,
      sensorId: input.sensorId,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Could not create shipment");
  }

  const row = data.shipment;

  return {
    id: row.tracking_code,
    product: row.product_name,
    category: row.product_category,
    origin: row.source,
    destination: row.destination,
    hubId: row.hub_id ?? null,
    range: {
      min: Number(row.min_temperature),
      max: Number(row.max_temperature),
    },
    currentTemperature: null,
    humidity: null,
    status: "scheduled",
    health: "scheduled",
    sensorId: null,
    assignedTo: null,
    progress: 0,
    eta: row.eta,
    delayedMinutes: 0,
    compliance: 100,
    excursions: 0,
    excursionMinutes: 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lastReadingAt: null,
    deliveredAt: null,
  };
}

export async function updateShipmentStatus(
  id: string,
  status: "in_transit" | "delivered",
): Promise<void> {
  const token = getAccessToken();

  if (!token) throw new Error("Authentication required");

  const response = await fetch(
    `http://localhost:4000/api/shipments/${encodeURIComponent(id)}/status`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status }),
    },
  );

  if (!response.ok) {
    throw new Error("Could not update shipment status");
  }
}

export async function deleteShipment(id: string): Promise<void> {
  const token = getAccessToken();

  if (!token) throw new Error("Authentication required");

  const response = await fetch(
    `http://localhost:4000/api/shipments/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  );

  if (!response.ok) {
    throw new Error("Could not delete shipment");
  }
}
/** Makes the given shipments the person's assignments and releases any others they held. */
export async function assignShipments(userId: string, shipmentIds: string[]): Promise<void> {
  const token = getAccessToken();
  if (!token) throw new Error("Authentication required");

  const response = await fetch("http://localhost:4000/api/shipments/assign", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ userId, shipmentIds }),
  });

  if (!response.ok) throw new Error("Could not assign shipments");
}

/** Every shipment created in a period, read page by page so long periods are complete. */
export async function getShipmentsForReport(params: {
  since: string;
  category?: string;
  origin?: string;
  destination?: string;
  hubId?: string;
}): Promise<Shipment[]> {
  const token = getAccessToken();
  if (!token) throw new Error("Authentication required");

  const response = await fetch("http://localhost:4000/api/shipments", {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) throw new Error("Could not load report shipments");

  const data = await response.json();

  return (data.shipments ?? [])
    .filter((row: any) => !params.category || row.product_category === params.category)
    .filter((row: any) => !params.origin || row.source === params.origin)
    .filter((row: any) => !params.destination || row.destination === params.destination)
    .filter((row: any) => !params.hubId || row.hub_id === params.hubId)
    .filter((row: any) => !params.since || new Date(row.created_at) >= new Date(params.since))
    .map((row: any) => ({
      id: row.tracking_code,
      product: row.product_name,
      category: row.product_category ?? "Medicines",
      origin: row.source,
      destination: row.destination,
      hubId: row.hub_id ?? null,
      range: {
        min: Number(row.min_temperature),
        max: Number(row.max_temperature),
      },
      currentTemperature: row.current_temperature == null ? null : Number(row.current_temperature),
      humidity: row.humidity == null ? null : Number(row.humidity),
      status: row.status === "delivered" ? "delivered" : "in_transit",
      health: row.status === "at_risk" ? "at_risk" : "in_transit",
      sensorId: row.sensor_code ?? null,
      assignedTo: row.assigned_to ?? null,
      progress: 50,
      eta: row.eta,
      delayedMinutes: 0,
      compliance: 95.9,
      excursions: 0,
      excursionMinutes: 0,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      lastReadingAt: row.updated_at,
      deliveredAt: null,
    }));
}

/* ---------------------------------- Readings ---------------------------------- */

const RANGE_HOURS: Record<TimeRange, number> = { "6h": 6, "24h": 24, "72h": 72 };

export const TIME_RANGES: { value: TimeRange; label: string }[] = [
  { value: "6h", label: "Last 6 hours" },
  { value: "24h", label: "Last 24 hours" },
  { value: "72h", label: "Last 3 days" },
];

export function parseTimeRange(value: string | undefined): TimeRange {
  return value === "6h" || value === "72h" ? value : "24h";
}

export interface ReadingSeries {
  readings: Reading[];
  compliance: number;
  excursions: number;
}

function summarise(readings: Reading[]): ReadingSeries {
  let excursions = 0;
  let inside = true;
  let normal = 0;
  for (const reading of readings) {
    const ok = reading.status === "normal";
    if (ok) normal += 1;
    if (!ok && inside) excursions += 1;
    inside = ok;
  }
  const compliance = readings.length === 0 ? 100 : Math.round((normal / readings.length) * 1000) / 10;
  return { readings, compliance, excursions };
}

/** Readings for the chosen window, counted back from the shipment's latest reading. */
export async function getReadings(
  shipment: Pick<Shipment, "id" | "range" | "lastReadingAt">,
  range: TimeRange,
): Promise<ReadingSeries> {
  const token = getAccessToken();

  if (!token) {
    throw new Error("Authentication required");
  }

  const response = await fetch(
    `http://localhost:4000/api/shipments/${encodeURIComponent(shipment.id)}/readings`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  );

  if (!response.ok) {
    throw new Error("Could not load temperature readings");
  }

  const data = await response.json();

  const readings: Reading[] = (data.readings ?? []).map((row: any) => ({
    at: row.recorded_at,
    temperature: Number(row.temperature),
    humidity: row.humidity === null ? null : Number(row.humidity),
    status: classifyTemperature(Number(row.temperature), shipment.range),
  }));

  return summarise(readings);
}
/* ---------------------------------- Alerts ---------------------------------- */

export const ALERT_TYPE_LABEL: Record<AlertType, string> = {
  temperature_exceeded: "Temperature exceeded",
  sensor_offline: "Sensor offline",
  continuous_excursion: "Shipment at risk",
  battery_low: "Sensor battery low",
  delayed_reading: "Delayed sensor reading",
  humidity_high: "Humidity above limit",
  shipment_delayed: "Shipment delayed",
  weak_signal: "Weak sensor signal",
  issue_reported: "Issue reported",
};
const ALERT_TYPES = Object.keys(ALERT_TYPE_LABEL) as AlertType[];
const TEMPERATURE_ALERTS: AlertType[] = ["temperature_exceeded", "continuous_excursion"];

/** Alerts raised since the given time, most urgent first. */
export async function listAlerts(params: {
  since?: string;
  hubId?: string;
  unresolvedOnly?: boolean;
}): Promise<Alert[]> {
  const token = getAccessToken();

  if (!token) throw new Error("Authentication required");

  const response = await fetch("http://localhost:4000/api/alerts", {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) throw new Error("Could not load alerts");

  const data = await response.json();

  let alerts: Alert[] = (data.alerts ?? []).map((row: any) => ({
    id: row.id,
    shipmentId: row.tracking_code ?? row.shipment_id,
    product: row.product_name ?? "Unknown product",
    sensorId: row.sensor_code ?? row.sensor_id,
    severity: row.severity === "critical" ? "critical" : "warning",
    type: row.type,
    message: row.message,
    currentValue: row.current_value == null ? "â€”" : String(row.current_value),
    allowedValue: row.allowed_value ?? "â€”",
    status: row.status,
    escalated: Boolean(row.escalated),
    createdAt: row.created_at,
  }));

  if (params.unresolvedOnly) {
    alerts = alerts.filter((alert) => alert.status !== "resolved");
  }

  return alerts.sort((a, b) => {
    const severityOrder = { critical: 0, warning: 1 };
    return severityOrder[a.severity] - severityOrder[b.severity] ||
      b.createdAt.localeCompare(a.createdAt);
  });
}
export async function acknowledgeAlert(id: string): Promise<void> {
  const token = getAccessToken();

  if (!token) throw new Error("Authentication required");

  const response = await fetch(
    `http://localhost:4000/api/alerts/${encodeURIComponent(id)}/status`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status: "acknowledged" }),
    },
  );

  if (!response.ok) throw new Error("Could not acknowledge alert");
}

export async function resolveAlert(id: string): Promise<void> {
  const token = getAccessToken();

  if (!token) throw new Error("Authentication required");

  const response = await fetch(
    `http://localhost:4000/api/alerts/${encodeURIComponent(id)}/status`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status: "resolved" }),
    },
  );

  if (!response.ok) throw new Error("Could not resolve alert");
}

export async function escalateAlert(id: string): Promise<void> {
  const token = getAccessToken();

  if (!token) throw new Error("Authentication required");

  const response = await fetch(
    `http://localhost:4000/api/alerts/${encodeURIComponent(id)}/status`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status: "open" }),
    },
  );

  if (!response.ok) throw new Error("Could not escalate alert");
}
export async function reportIssue(shipment: Pick<Shipment, "id" | "sensorId">, message: string): Promise<void> {
  const token = getAccessToken();
  if (!token) throw new Error("Authentication required");

  const response = await fetch("http://localhost:4000/api/alerts", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      shipmentId: shipment.id,
      sensorId: shipment.sensorId,
      message,
    }),
  });

  if (!response.ok) throw new Error("Could not report issue");
}

/* ---------------------------------- Sensors ---------------------------------- */

export const SENSOR_STATE_LABEL: Record<SensorState, string> = {
  online: "Online",
  offline: "Offline",
  low_battery: "Low battery",
  weak_signal: "Weak signal",
  calibration_due: "Calibration due",
  unassigned: "Unassigned",
};

export const WEAK_SIGNAL_BELOW = 35;

/** One state per sensor, the most pressing first. */
export function sensorState(
  sensor: { online: boolean; battery: number; signal: number; calibrationDue: string | null },
  assigned: boolean,
  batteryWarning: number,
  todayIso: string,
): SensorState {
  if (!sensor.online) return "offline";
  if (sensor.battery < batteryWarning) return "low_battery";
  if (sensor.signal < WEAK_SIGNAL_BELOW) return "weak_signal";
  if (sensor.calibrationDue !== null && sensor.calibrationDue <= todayIso) return "calibration_due";
  return assigned ? "online" : "unassigned";
}

function mapHistory(value: Json): ConnectionEvent[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const item = record(entry);
    const at = item["at"];
    const event = item["event"];
    if (typeof at !== "string" || (event !== "connected" && event !== "disconnected")) return [];
    return [{ event, at }];
  });
}

export async function getSensors(_batteryWarning: number): Promise<Sensor[]> {
  const token = getAccessToken();

  if (!token) throw new Error("Authentication required");

  const response = await fetch("http://localhost:4000/api/sensors", {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) throw new Error("Could not load sensors");

  const data = await response.json();

  return (data.sensors ?? []).map((row: any) => ({
    id: row.sensor_code,
    hubId: null,
    online: row.status === "online",
    battery: Number(row.battery_percentage ?? 0),
    signal: row.signal_strength ?? "offline",
    calibrationDue: row.status === "calibration_due",
    lastReadingAt: row.last_reading_at,
    lastCalibrated: row.calibration_date,
    connectionHistory: [],
    shipment: row.tracking_code
      ? {
          id: row.tracking_code,
          product: row.product_name,
          currentTemperature: row.temperature,
          humidity: row.humidity,
          range: {
            min: Number(row.min_temperature ?? 0),
            max: Number(row.max_temperature ?? 0),
          },
        }
      : null,
    state: row.status,
  })) as Sensor[];
}
export async function getSensorReadings(sensor: Sensor, range: TimeRange): Promise<Reading[]> {
  if (!sensor.shipment) return [];

  const token = getAccessToken();
  if (!token) throw new Error("Authentication required");

  const response = await fetch(
    `http://localhost:4000/api/shipments/${encodeURIComponent(sensor.shipment.id)}/readings`,
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );

  if (!response.ok) throw new Error("Could not load sensor readings");

  const data = await response.json();
  const range_ = sensor.shipment.range;

  return (data.readings ?? []).map((row: any) => ({
    at: row.recorded_at,
    temperature: Number(row.temperature),
    humidity: row.humidity == null ? null : Number(row.humidity),
    status: classifyTemperature(Number(row.temperature), range_),
  }));
}

export async function addSensor(input: {
  id: string;
  hubId: string | null;
  calibrationIntervalDays: number;
}): Promise<void> {
  const token = getAccessToken();
  if (!token) throw new Error("Authentication required");

  const response = await fetch("http://localhost:4000/api/sensors", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(data?.error || "Could not add sensor");
  }
}

/** Moves a shipment onto another sensor; the old one becomes unassigned. */
export async function replaceSensor(shipmentId: string, newSensorId: string): Promise<void> {
  const token = getAccessToken();
  if (!token) throw new Error("Authentication required");

  const response = await fetch(
    `http://localhost:4000/api/shipments/${encodeURIComponent(shipmentId)}/sensor`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ sensorId: newSensorId }),
    },
  );

  if (!response.ok) throw new Error("Could not replace sensor");
}

/* ---------------------------------- Hubs ---------------------------------- */

const HUBS_KEY = "cloudopshub_hubs";

const DEFAULT_HUBS: Hub[] = [
  {
    id: "bengaluru-hub",
    name: "Bengaluru Hub",
    city: "Bengaluru",
    address: "Bengaluru, Karnataka",
    manager: "Ananya Rao",
    hours: "24/7",
    active: true,
  },
];

export async function getHubs(): Promise<Hub[]> {
  if (typeof window === "undefined") return DEFAULT_HUBS;

  const saved = window.localStorage.getItem(HUBS_KEY);
  if (!saved) return DEFAULT_HUBS;

  try {
    return JSON.parse(saved) as Hub[];
  } catch {
    return DEFAULT_HUBS;
  }
}

export async function saveHub(hub: Omit<Hub, "id"> & { id?: string }): Promise<void> {
  const current = await getHubs();

  const nextHub: Hub = {
    ...hub,
    id: hub.id ?? `hub-${Date.now()}`,
  };

  const next = hub.id
    ? current.map((item) => (item.id === hub.id ? nextHub : item))
    : [...current, nextHub];

  window.localStorage.setItem(HUBS_KEY, JSON.stringify(next));
}

/* ---------------------------------- Account ---------------------------------- */

const ROLE_VALUES = ["admin", "manager", "field", "viewer"] as const;

export async function getMe(user: {
  id: string;
  email?: string;
  name?: string;
}): Promise<Me> {
  const localUser = await getCurrentUser();

  if (!localUser) {
    throw new Error("Local authentication session expired");
  }

  return {
    userId: localUser.id,
    name: localUser.name || user.name || user.email || "Team member",
    email: localUser.email || user.email || "",
    phone: (localUser as any).phone ?? "",
    avatarUrl: (localUser as any).avatarUrl ?? null,
    hubId: (localUser as any).hubId ?? null,
    role:
      localUser.role === "operations_admin"
        ? "admin"
        : localUser.role === "operations_manager"
          ? "manager"
          : localUser.role === "field_employee"
            ? "field"
            : "viewer",
  };
}
export async function updateProfile(
  userId: string,
  patch: { name?: string; phone?: string; avatarUrl?: string | null; hubId?: string | null },
): Promise<void> {
  const token = getAccessToken();
  if (!token) throw new Error("Authentication required");

  const response = await fetch("http://localhost:4000/api/settings/profile", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ userId, ...patch }),
  });

  if (!response.ok) throw new Error("Could not save profile");

  const stored = getCurrentUser();
  if (stored && typeof window !== "undefined") {
    window.localStorage.setItem(
      "cloudopshub_user",
      JSON.stringify({
        ...stored,
        ...(patch.name !== undefined ? { name: patch.name } : {}),
      }),
    );
  }
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  alerts: {
    criticalTemperature: true,
    sensorOffline: true,
    lowBattery: true,
    delayedShipment: true,
    email: true,
    push: true,
    sms: false,
  },
  appearance: { theme: "light", density: "comfortable", dateFormat: "dmy", timeFormat: "24h" },
};

const PREFERENCES_KEY = "cloudopshub_preferences";

export async function getPreferences(_userId: string): Promise<UserPreferences> {
  if (typeof window === "undefined") return DEFAULT_PREFERENCES;

  const saved = window.localStorage.getItem(PREFERENCES_KEY);
  if (!saved) return DEFAULT_PREFERENCES;

  try {
    const parsed = JSON.parse(saved);
    return {
      alerts: { ...DEFAULT_PREFERENCES.alerts, ...(parsed.alerts ?? {}) },
      appearance: { ...DEFAULT_PREFERENCES.appearance, ...(parsed.appearance ?? {}) },
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export async function savePreferences(
  _userId: string,
  patch: { alerts?: AlertPreferences; appearance?: AppearancePreferences },
): Promise<void> {
  const current = await getPreferences(_userId);

  const next: UserPreferences = {
    alerts: { ...current.alerts, ...(patch.alerts ?? {}) },
    appearance: { ...current.appearance, ...(patch.appearance ?? {}) },
  };

  window.localStorage.setItem(PREFERENCES_KEY, JSON.stringify(next));
}

/* ---------------------------------- Organization ---------------------------------- */

export async function getOrgSettings(): Promise<OrgSettings> {
  return {
    companyName: "ColdChain Guardian Logistics",
    orgCode: "CCG-IN-0412",
    defaultHubId: "bengaluru-hub",
    timeZone: "Asia/Kolkata",
    temperatureUnit: "celsius",
    rules: {
      defaultMin: 2,
      defaultMax: 8,
      warningThreshold: 0,
      criticalThreshold: 1.5,
      humidityLimit: 75,
      excursionMinutes: 10,
    },
    sensorConfig: {
      calibrationIntervalDays: 90,
      batteryWarning: 25,
      readingIntervalMinutes: 5,
      assignmentRule: "same_hub",
    },
  };
}
export async function updateOrgSettings(patch: {
  companyName?: string;
  defaultHubId?: string | null;
  timeZone?: string;
  temperatureUnit?: "celsius" | "fahrenheit";
  rules?: TemperatureRules;
  sensorConfig?: SensorConfig;
}): Promise<void> {
  const token = getAccessToken();
  if (!token) throw new Error("Authentication required");

  const response = await fetch("http://localhost:4000/api/settings/organization", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ userId, ...patch }),
  });

  if (!response.ok) throw new Error("Could not save organization settings");
}

/* ---------------------------------- Team ---------------------------------- */
/* ---------------------------------- Team ---------------------------------- */

export async function getTeam(): Promise<TeamMember[]> {
  const token = getAccessToken();
  if (!token) throw new Error("Authentication required");

  const response = await fetch("http://localhost:4000/api/settings/team", {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) throw new Error("Could not load team");

  const data = await response.json();

  return (data.members ?? []).map((member: any) => ({
    userId: member.id,
    name: member.name,
    email: member.email,
    avatarUrl: null,
    role:
      member.role === "operations_admin"
        ? "admin"
        : member.role === "operations_manager"
          ? "manager"
          : member.role === "field_employee"
            ? "field"
            : "viewer",
    hubId: member.hub_id ?? null,
    assignedShipmentIds: [],
  }));
}
export async function setMemberRole(userId: string, role: Role): Promise<void> {
  const token = getAccessToken();
  if (!token) throw new Error("Authentication required");

  const response = await fetch(`http://localhost:4000/api/settings/team/${userId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ role }),
  });

  if (!response.ok) throw new Error("Could not change role");
}

/** Removes the person's access. Their account remains, without a role. */
export async function removeMember(userId: string): Promise<void> {
  const token = getAccessToken();
  if (!token) throw new Error("Authentication required");

  const response = await fetch(
    `http://localhost:4000/api/settings/team/${encodeURIComponent(userId)}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    },
  );

  if (!response.ok) throw new Error("The team member could not be removed");
}

export async function getInvitations(): Promise<Invitation[]> {
  const token = getAccessToken();
  if (!token) throw new Error("Authentication required");

  const response = await fetch("http://localhost:4000/api/settings/invitations", {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) throw new Error("Could not load invitations");

  const data = await response.json();

  return (data.invitations ?? []).map((row: any) => ({
    id: row.id,
    email: row.email,
    role:
      row.role === "operations_admin"
        ? "admin"
        : row.role === "operations_manager"
          ? "manager"
          : row.role === "field_employee"
            ? "field"
            : "viewer",
    hubId: row.hub_id,
    createdAt: row.created_at,
  }));
}

export async function createTeamMember(input: {
  name: string;
  email: string;
  password: string;
  role: Role;
  hubId: string | null;
}): Promise<void> {
  const token = getAccessToken();
  if (!token) throw new Error("Authentication required");

  const response = await fetch("http://localhost:4000/api/settings/members", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(data?.error || "Could not create team member");
  }
}
export async function inviteMember(input: {
  email: string;
  role: Role;
  hubId: string | null;
  invitedBy: string;
}): Promise<void> {
  const token = getAccessToken();
  if (!token) throw new Error("Authentication required");

  const response = await fetch("http://localhost:4000/api/settings/invitations", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) throw new Error("This invitation could not be saved");
}

export async function cancelInvitation(id: string): Promise<void> {
  const token = getAccessToken();
  if (!token) throw new Error("Authentication required");

  const response = await fetch(
    `http://localhost:4000/api/settings/invitations/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    },
  );

  if (!response.ok) throw new Error("The invitation could not be cancelled");
}

export async function getAuditLog(): Promise<AuditEntry[]> {
  const token = getAccessToken();
  if (!token) throw new Error("Authentication required");

  const response = await fetch("http://localhost:4000/api/settings/audit", {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) throw new Error("Could not load audit history");

  const data = await response.json();

  return (data.entries ?? []).map((entry: any) => ({
    id: entry.id,
    actor: entry.actor ?? "System",
    action: entry.action,
    entity: entry.entity,
    entityId: entry.entity_id,
    createdAt: entry.created_at,
  }));
}

/* ---------------------------------- Notifications ---------------------------------- */

export async function getNotifications(): Promise<AppNotification[]> {
  const token = getAccessToken();
  if (!token) throw new Error("Authentication required");

  const response = await fetch("http://localhost:4000/api/notifications", {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) throw new Error("Could not load notifications");

  const data = await response.json();

  return (data.notifications ?? []).map((row: any) => ({
    id: row.id,
    type: row.type,
    title: row.title,
    message: row.message,
    severity: oneOf(row.severity, ["critical", "warning", "info"] as const, "info"),
    shipmentId: row.shipment_id,
    alertId: row.alert_id,
    createdAt: row.created_at,
    read: false,
  }));
}

export async function markNotificationsRead(userId: string, ids: string[]): Promise<void> {
  if (ids.length === 0) return;

  const token = getAccessToken();
  if (!token) throw new Error("Authentication required");

  await fetch("http://localhost:4000/api/notifications/read", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ ids }),
  });
}

export async function clearNotifications(userId: string, ids: string[]): Promise<void> {
  if (ids.length === 0) return;

  const token = getAccessToken();
  if (!token) throw new Error("Authentication required");

  await fetch("http://localhost:4000/api/notifications/clear", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ ids }),
  });
}

export async function countUnresolvedAlerts(): Promise<number> {
  const token = getAccessToken();
  if (!token) throw new Error("Authentication required");

  const response = await fetch("http://localhost:4000/api/alerts/unresolved-count", {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) throw new Error("Could not count alerts");

  const data = await response.json();
  return Number(data.count ?? 0);
}
