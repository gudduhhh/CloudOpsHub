import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { FormRow, INPUT_CLASS, SaveBar, SettingsPanel } from "@/components/settings/shared";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useApp } from "@/hooks/use-app";
import { updateOrgSettings } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { SensorConfig } from "@/types";

const TIME_ZONES = [
  { value: "Asia/Kolkata", label: "India Standard Time (Asia/Kolkata)" },
  { value: "Asia/Dubai", label: "Gulf Standard Time (Asia/Dubai)" },
  { value: "Asia/Singapore", label: "Singapore Time (Asia/Singapore)" },
  { value: "Europe/London", label: "UK Time (Europe/London)" },
  { value: "UTC", label: "Coordinated Universal Time (UTC)" },
];

function useOrgSave(message: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateOrgSettings,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["org"] }),
        queryClient.invalidateQueries({ queryKey: ["shipments"] }),
        queryClient.invalidateQueries({ queryKey: ["shipment"] }),
        queryClient.invalidateQueries({ queryKey: ["sensors"] }),
      ]);
      toast.success(message);
    },
    onError: () => toast.error("The settings could not be saved. Try again."),
  });
}

export function OrganizationPanel() {
  const { org, hubs } = useApp();
  const save = useOrgSave("Organization settings saved");
  const initial = {
    companyName: org.companyName,
    defaultHubId: org.defaultHubId ?? "",
    timeZone: org.timeZone,
    temperatureUnit: org.temperatureUnit,
  };
  const [form, setForm] = useState(initial);
  const [error, setError] = useState<string | undefined>();
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);

  return (
    <SettingsPanel title="Organization" description="Company details and defaults used across the workspace.">
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          const name = form.companyName.trim();
          if (name.length < 2 || name.length > 100) return setError("Enter a company name of 2 to 100 characters.");
          setError(undefined);
          save.mutate({
            companyName: name,
            defaultHubId: form.defaultHubId || null,
            timeZone: form.timeZone,
            temperatureUnit: form.temperatureUnit,
          });
        }}
      >
        <div className="space-y-5">
          <FormRow label="Company name" htmlFor="org-name" error={error}>
            <Input
              id="org-name"
              value={form.companyName}
              maxLength={100}
              onChange={(event) => setForm({ ...form, companyName: event.target.value })}
              className={INPUT_CLASS}
              aria-invalid={!!error}
            />
          </FormRow>
          <FormRow label="Organization ID" htmlFor="org-code" hint="Quote this ID when you contact support.">
            <Input id="org-code" value={org.orgCode} readOnly className={cn(INPUT_CLASS, "tabular bg-muted text-muted-foreground")} />
          </FormRow>
          <FormRow label="Default hub" htmlFor="org-hub">
            <Select value={form.defaultHubId || "none"} onValueChange={(value) => setForm({ ...form, defaultHubId: value === "none" ? "" : value })}>
              <SelectTrigger id="org-hub" className={INPUT_CLASS}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No default hub</SelectItem>
                {hubs.map((hub) => (
                  <SelectItem key={hub.id} value={hub.id}>
                    {hub.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormRow>
          <FormRow label="Time zone" htmlFor="org-tz" hint="Dates and times across the app are shown in this time zone.">
            <Select value={form.timeZone} onValueChange={(value) => setForm({ ...form, timeZone: value })}>
              <SelectTrigger id="org-tz" className={INPUT_CLASS}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TIME_ZONES.map((zone) => (
                  <SelectItem key={zone.value} value={zone.value}>
                    {zone.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormRow>
          <FormRow label="Temperature unit" htmlFor="org-unit">
            <Select
              value={form.temperatureUnit}
              onValueChange={(value) => setForm({ ...form, temperatureUnit: value === "fahrenheit" ? "fahrenheit" : "celsius" })}
            >
              <SelectTrigger id="org-unit" className={INPUT_CLASS}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="celsius">Celsius (°C)</SelectItem>
                <SelectItem value="fahrenheit">Fahrenheit (°F)</SelectItem>
              </SelectContent>
            </Select>
          </FormRow>
        </div>
        <SaveBar dirty={dirty} saving={save.isPending} onCancel={() => setForm(initial)} />
      </form>
    </SettingsPanel>
  );
}

interface NumberField<K extends string> {
  key: K;
  label: string;
  hint: string;
  min: number;
  max: number;
  suffix: string;
}

function NumberRows<K extends string>({
  fields,
  values,
  errors,
  onChange,
  idPrefix,
}: {
  fields: NumberField<K>[];
  values: Record<K, string>;
  errors: Partial<Record<K, string>>;
  onChange: (key: K, value: string) => void;
  idPrefix: string;
}) {
  return (
    <div className="space-y-5">
      {fields.map((field) => (
        <FormRow key={field.key} label={field.label} htmlFor={`${idPrefix}-${field.key}`} hint={field.hint} error={errors[field.key]}>
          <div className="relative max-w-[240px]">
            <Input
              id={`${idPrefix}-${field.key}`}
              inputMode="decimal"
              value={values[field.key]}
              onChange={(event) => onChange(field.key, event.target.value)}
              className={cn(INPUT_CLASS, "tabular pr-16")}
              aria-invalid={!!errors[field.key]}
            />
            <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">{field.suffix}</span>
          </div>
        </FormRow>
      ))}
    </div>
  );
}

function validateNumbers<K extends string>(fields: NumberField<K>[], values: Record<K, string>): Partial<Record<K, string>> {
  const errors: Partial<Record<K, string>> = {};
  for (const field of fields) {
    const raw = values[field.key].trim();
    const value = Number(raw);
    if (raw === "" || !Number.isFinite(value) || value < field.min || value > field.max) {
      errors[field.key] = `Enter a number from ${field.min} to ${field.max}.`;
    }
  }
  return errors;
}

type RuleKey = "defaultMin" | "defaultMax" | "warningThreshold" | "criticalThreshold" | "humidityLimit" | "excursionMinutes";
const RULE_FIELDS: NumberField<RuleKey>[] = [
  { key: "defaultMin", label: "Default minimum", hint: "Pre-filled when a shipment is created.", min: -90, max: 60, suffix: "°C" },
  { key: "defaultMax", label: "Default maximum", hint: "Pre-filled when a shipment is created.", min: -90, max: 60, suffix: "°C" },
  { key: "warningThreshold", label: "Warning threshold", hint: "A shipment is at risk once it is this far outside its safe range.", min: 0, max: 10, suffix: "°C" },
  { key: "criticalThreshold", label: "Critical threshold", hint: "A shipment is critical once it is this far outside its safe range.", min: 0.1, max: 20, suffix: "°C" },
  { key: "humidityLimit", label: "Humidity limit", hint: "Humidity above this is flagged.", min: 10, max: 100, suffix: "%" },
  { key: "excursionMinutes", label: "Excursion duration", hint: "Time outside the safe range before an alert is created.", min: 1, max: 240, suffix: "min" },
];

export function TemperatureRulesPanel() {
  const { org } = useApp();
  const save = useOrgSave("Temperature rules saved");
  const initial: Record<RuleKey, string> = {
    defaultMin: String(org.rules.defaultMin),
    defaultMax: String(org.rules.defaultMax),
    warningThreshold: String(org.rules.warningThreshold),
    criticalThreshold: String(org.rules.criticalThreshold),
    humidityLimit: String(org.rules.humidityLimit),
    excursionMinutes: String(org.rules.excursionMinutes),
  };
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Partial<Record<RuleKey, string>>>({});
  const dirty = JSON.stringify(values) !== JSON.stringify(initial);

  return (
    <SettingsPanel title="Temperature rules" description="Defaults and thresholds that decide when a shipment is at risk or critical.">
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          const found = validateNumbers(RULE_FIELDS, values);
          if (!found.defaultMax && !found.defaultMin && Number(values.defaultMax) <= Number(values.defaultMin)) {
            found.defaultMax = "Maximum must be above the minimum.";
          }
          if (!found.criticalThreshold && !found.warningThreshold && Number(values.criticalThreshold) <= Number(values.warningThreshold)) {
            found.criticalThreshold = "Critical must be above the warning threshold.";
          }
          setErrors(found);
          if (Object.keys(found).length > 0) return;
          save.mutate({
            rules: {
              defaultMin: Number(values.defaultMin),
              defaultMax: Number(values.defaultMax),
              warningThreshold: Number(values.warningThreshold),
              criticalThreshold: Number(values.criticalThreshold),
              humidityLimit: Number(values.humidityLimit),
              excursionMinutes: Number(values.excursionMinutes),
            },
          });
        }}
      >
        <NumberRows fields={RULE_FIELDS} values={values} errors={errors} idPrefix="rule" onChange={(key, value) => setValues({ ...values, [key]: value })} />
        <SaveBar
          dirty={dirty}
          saving={save.isPending}
          onCancel={() => {
            setValues(initial);
            setErrors({});
          }}
        />
      </form>
    </SettingsPanel>
  );
}

type ConfigKey = "calibrationIntervalDays" | "batteryWarning" | "readingIntervalMinutes";
const CONFIG_FIELDS: NumberField<ConfigKey>[] = [
  { key: "calibrationIntervalDays", label: "Calibration interval", hint: "New sensors are due for calibration after this many days.", min: 7, max: 730, suffix: "days" },
  { key: "batteryWarning", label: "Battery warning level", hint: "Sensors below this level are marked low battery.", min: 5, max: 60, suffix: "%" },
  { key: "readingIntervalMinutes", label: "Reading interval", hint: "How often a sensor is expected to report.", min: 1, max: 60, suffix: "min" },
];
const RULE_OPTIONS: { value: SensorConfig["assignmentRule"]; label: string }[] = [
  { value: "same_hub", label: "Sensors at the source hub first" },
  { value: "highest_battery", label: "Highest battery first" },
  { value: "any_available", label: "Any free sensor, by ID" },
];

export function SensorConfigPanel() {
  const { org } = useApp();
  const save = useOrgSave("Sensor settings saved");
  const initial: Record<ConfigKey, string> = {
    calibrationIntervalDays: String(org.sensorConfig.calibrationIntervalDays),
    batteryWarning: String(org.sensorConfig.batteryWarning),
    readingIntervalMinutes: String(org.sensorConfig.readingIntervalMinutes),
  };
  const [values, setValues] = useState(initial);
  const [rule, setRule] = useState(org.sensorConfig.assignmentRule);
  const [errors, setErrors] = useState<Partial<Record<ConfigKey, string>>>({});
  const dirty = JSON.stringify(values) !== JSON.stringify(initial) || rule !== org.sensorConfig.assignmentRule;

  return (
    <SettingsPanel title="Sensors" description="Defaults for calibration, battery warnings and how sensors are offered to new shipments.">
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          const found = validateNumbers(CONFIG_FIELDS, values);
          setErrors(found);
          if (Object.keys(found).length > 0) return;
          save.mutate({
            sensorConfig: {
              calibrationIntervalDays: Math.round(Number(values.calibrationIntervalDays)),
              batteryWarning: Math.round(Number(values.batteryWarning)),
              readingIntervalMinutes: Math.round(Number(values.readingIntervalMinutes)),
              assignmentRule: rule,
            },
          });
        }}
      >
        <div className="space-y-5">
          <NumberRows fields={CONFIG_FIELDS} values={values} errors={errors} idPrefix="config" onChange={(key, value) => setValues({ ...values, [key]: value })} />
          <FormRow label="Assignment rule" htmlFor="config-rule" hint="The order in which free sensors are offered when a shipment is created.">
            <Select value={rule} onValueChange={(value) => setRule(RULE_OPTIONS.find((option) => option.value === value)?.value ?? "same_hub")}>
              <SelectTrigger id="config-rule" className={cn(INPUT_CLASS, "max-w-[360px]")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RULE_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormRow>
        </div>
        <SaveBar
          dirty={dirty}
          saving={save.isPending}
          onCancel={() => {
            setValues(initial);
            setRule(org.sensorConfig.assignmentRule);
            setErrors({});
          }}
        />
      </form>
    </SettingsPanel>
  );
}
