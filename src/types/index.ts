export type Role = "admin" | "manager" | "field" | "viewer";
export type ShipmentStatus = "scheduled" | "in_transit" | "delivered";
export type ShipmentHealth =
  | "scheduled"
  | "in_transit"
  | "at_risk"
  | "critical"
  | "delayed"
  | "delivered";
export type ProductCategory = "Vaccines" | "Medicines" | "Dairy" | "Frozen";
export type ReadingStatus = "normal" | "warning" | "critical";
export type AlertSeverity = "critical" | "warning";
export type AlertStatus = "open" | "acknowledged" | "resolved";
export type AlertType =
  | "temperature_exceeded"
  | "sensor_offline"
  | "continuous_excursion"
  | "battery_low"
  | "delayed_reading"
  | "humidity_high"
  | "shipment_delayed"
  | "weak_signal"
  | "issue_reported";
export type SensorState =
  | "online"
  | "offline"
  | "low_battery"
  | "weak_signal"
  | "calibration_due"
  | "unassigned";
export type TimeRange = "6h" | "24h" | "72h";
export type ThemeChoice = "light" | "dark" | "system";

export interface TemperatureRange {
  min: number;
  max: number;
}

export interface Shipment {
  id: string;
  product: string;
  category: ProductCategory;
  origin: string;
  destination: string;
  hubId: string | null;
  range: TemperatureRange;
  currentTemperature: number | null;
  humidity: number | null;
  status: ShipmentStatus;
  health: ShipmentHealth;
  sensorId: string | null;
  assignedTo: string | null;
  progress: number;
  eta: string;
  delayedMinutes: number;
  compliance: number;
  excursions: number;
  excursionMinutes: number;
  createdAt: string;
  updatedAt: string;
  lastReadingAt: string | null;
  deliveredAt: string | null;
}

export interface Reading {
  at: string;
  temperature: number;
  humidity: number;
  status: ReadingStatus;
}

export interface Alert {
  id: string;
  shipmentId: string;
  product: string;
  sensorId: string | null;
  severity: AlertSeverity;
  type: AlertType;
  message: string;
  currentValue: string;
  allowedValue: string;
  status: AlertStatus;
  escalated: boolean;
  createdAt: string;
}

export interface ConnectionEvent {
  event: "connected" | "disconnected";
  at: string;
}

export interface SensorShipment {
  id: string;
  product: string;
  currentTemperature: number | null;
  humidity: number | null;
  range: TemperatureRange;
}

export interface Sensor {
  id: string;
  hubId: string | null;
  online: boolean;
  battery: number;
  signal: number;
  lastReadingAt: string | null;
  lastCalibrated: string | null;
  calibrationDue: string | null;
  connectionHistory: ConnectionEvent[];
  shipment: SensorShipment | null;
  state: SensorState;
}

export interface Hub {
  id: string;
  name: string;
  city: string;
  address: string;
  manager: string;
  hours: string;
  active: boolean;
}

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  message: string;
  severity: "critical" | "warning" | "info";
  shipmentId: string | null;
  alertId: string | null;
  createdAt: string;
  read: boolean;
}

export interface Me {
  userId: string;
  name: string;
  email: string;
  phone: string;
  avatarUrl: string | null;
  hubId: string | null;
  role: Role | null;
}

export interface TeamMember {
  userId: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  role: Role | null;
  hubId: string | null;
  assignedShipmentIds: string[];
}

export interface Invitation {
  id: string;
  email: string;
  role: Role;
  hubId: string | null;
  createdAt: string;
}

export interface TemperatureRules {
  defaultMin: number;
  defaultMax: number;
  warningThreshold: number;
  criticalThreshold: number;
  humidityLimit: number;
  excursionMinutes: number;
}

export interface SensorConfig {
  calibrationIntervalDays: number;
  batteryWarning: number;
  readingIntervalMinutes: number;
  assignmentRule: "same_hub" | "any_available" | "highest_battery";
}

export interface OrgSettings {
  companyName: string;
  orgCode: string;
  defaultHubId: string | null;
  timeZone: string;
  temperatureUnit: "celsius" | "fahrenheit";
  rules: TemperatureRules;
  sensorConfig: SensorConfig;
}

export interface AlertPreferences {
  criticalTemperature: boolean;
  sensorOffline: boolean;
  lowBattery: boolean;
  delayedShipment: boolean;
  email: boolean;
  push: boolean;
  sms: boolean;
}

export interface AppearancePreferences {
  theme: ThemeChoice;
  density: "comfortable" | "compact";
  dateFormat: "dmy" | "mdy" | "iso";
  timeFormat: "24h" | "12h";
}

export interface UserPreferences {
  alerts: AlertPreferences;
  appearance: AppearancePreferences;
}

export interface AuditEntry {
  id: number;
  actor: string;
  action: string;
  entity: string;
  entityId: string | null;
  createdAt: string;
}
