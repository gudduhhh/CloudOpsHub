/**
 * Display settings shared by every formatter: temperature unit, date and time format and the
 * thresholds that decide warning and critical. The signed-in shell sets them from the
 * organization settings and the person's own preferences.
 */
export interface DisplaySettings {
  unit: "celsius" | "fahrenheit";
  dateFormat: "dmy" | "mdy" | "iso";
  timeFormat: "24h" | "12h";
  timeZone: string;
  warningThreshold: number;
  criticalThreshold: number;
}

const DEFAULTS: DisplaySettings = {
  unit: "celsius",
  dateFormat: "dmy",
  timeFormat: "24h",
  timeZone: "Asia/Kolkata",
  warningThreshold: 0,
  criticalThreshold: 1.5,
};

let current: DisplaySettings = DEFAULTS;

export function getDisplay(): DisplaySettings {
  return current;
}

export function setDisplay(next: Partial<DisplaySettings>): void {
  current = { ...current, ...next };
}

export function resetDisplay(): void {
  current = DEFAULTS;
}
