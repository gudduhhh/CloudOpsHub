import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useApp } from "@/hooks/use-app";
import { CATEGORIES, CITIES, createShipment, getSensors } from "@/lib/api";
import { formatDayTime, formatRange } from "@/lib/formatters";
import type { ProductCategory } from "@/types";

interface CreateShipmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (id: string) => void;
}

interface FormState {
  product: string;
  category: ProductCategory;
  origin: string;
  destination: string;
  min: string;
  max: string;
  sensorId: string;
  eta: string;
}

type Errors = Partial<Record<keyof FormState, string>>;

function validate(form: FormState, now: number): Errors {
  const errors: Errors = {};
  const product = form.product.trim();
  if (product.length < 2) errors.product = "Enter the product name.";
  else if (product.length > 80) errors.product = "Keep the name under 80 characters.";
  if (!form.origin) errors.origin = "Choose where the shipment starts.";
  if (!form.destination) errors.destination = "Choose where it is going.";
  else if (form.destination === form.origin) errors.destination = "Destination must differ from the source.";
  const min = Number(form.min);
  const max = Number(form.max);
  if (form.min.trim() === "" || !Number.isFinite(min) || min < -90 || min > 60) errors.min = "Enter a temperature between −90 and 60.";
  if (form.max.trim() === "" || !Number.isFinite(max) || max < -90 || max > 60) errors.max = "Enter a temperature between −90 and 60.";
  else if (!errors.min && max <= min) errors.max = "Maximum must be above the minimum.";
  if (!form.sensorId) errors.sensorId = "Assign a sensor.";
  const eta = new Date(form.eta).getTime();
  if (!form.eta || Number.isNaN(eta)) errors.eta = "Choose the expected delivery time.";
  else if (eta <= now) errors.eta = "Expected delivery must be in the future.";
  return errors;
}

function FieldError({ id, message }: { id: string; message: string | undefined }) {
  return message ? (
    <p id={id} className="text-[13px] text-critical">
      {message}
    </p>
  ) : null;
}

export function CreateShipmentDialog({ open, onOpenChange, onCreated }: CreateShipmentDialogProps) {
  const { org, hubs } = useApp();
  const queryClient = useQueryClient();
  const blank: FormState = {
    product: "",
    category: "Vaccines",
    origin: "",
    destination: "",
    min: String(org.rules.defaultMin),
    max: String(org.rules.defaultMax),
    sensorId: "",
    eta: "",
  };
  const [form, setForm] = useState<FormState>(blank);
  const [errors, setErrors] = useState<Errors>({});
  const [step, setStep] = useState<"details" | "review">("details");

  const sensorsQuery = useQuery({
    queryKey: ["sensors", org.sensorConfig.batteryWarning],
    queryFn: () => getSensors(org.sensorConfig.batteryWarning),
    enabled: open,
  });
  // Only sensors that are connected and not already travelling with a shipment.
  const free = (sensorsQuery.data ?? []).filter((sensor) => sensor.online && !sensor.shipment);
  const originHub = hubs.find((hub) => hub.city === form.origin) ?? null;
  const rule = org.sensorConfig.assignmentRule;
  const available = [...free].sort((a, b) => {
    if (rule === "highest_battery") return b.battery - a.battery;
    if (rule === "same_hub" && originHub) {
      return Number(b.hubId === originHub.id) - Number(a.hubId === originHub.id) || b.battery - a.battery;
    }
    return a.id.localeCompare(b.id);
  });

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const close = (next: boolean) => {
    onOpenChange(next);
    if (!next) {
      setForm(blank);
      setErrors({});
      setStep("details");
    }
  };

  const mutation = useMutation({
    mutationFn: () =>
      createShipment({
        product: form.product.trim(),
        category: form.category,
        origin: form.origin,
        destination: form.destination,
        min: Number(form.min),
        max: Number(form.max),
        sensorId: form.sensorId,
        eta: new Date(form.eta).toISOString(),
        hubId: originHub?.id ?? null,
      }),
    onSuccess: async (shipment) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["shipments"] }),
        queryClient.invalidateQueries({ queryKey: ["sensors"] }),
      ]);
      toast.success(`Shipment ${shipment.id} created`);
      close(false);
      onCreated(shipment.id);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "The shipment could not be created."),
  });

  const toReview = () => {
    const found = validate(form, Date.now());
    setErrors(found);
    if (Object.keys(found).length === 0) setStep("review");
  };

  const review: [string, string][] = [
    ["Product", form.product.trim()],
    ["Category", form.category],
    ["Route", `${form.origin} to ${form.destination}`],
    ["Safe range", formatRange({ min: Number(form.min), max: Number(form.max) })],
    ["Sensor", form.sensorId],
    ["Managing hub", originHub?.name ?? "No hub in the source city"],
    ["Expected delivery", form.eta ? formatDayTime(new Date(form.eta).toISOString()) : ""],
  ];

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[92vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{step === "details" ? "Create shipment" : "Review shipment"}</DialogTitle>
          <DialogDescription>
            {step === "details"
              ? "Step 1 of 2. Enter the product, route and safe temperature range."
              : "Step 2 of 2. Check the details before the shipment is scheduled."}
          </DialogDescription>
        </DialogHeader>

        {step === "details" ? (
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              toReview();
            }}
            className="grid gap-4 sm:grid-cols-2"
          >
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="cs-product">Product name</Label>
              <Input
                id="cs-product"
                value={form.product}
                maxLength={80}
                onChange={(event) => set("product", event.target.value)}
                placeholder="Insulin glargine"
                aria-invalid={!!errors.product}
                aria-describedby="cs-product-error"
              />
              <FieldError id="cs-product-error" message={errors.product} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="cs-category">Product category</Label>
              <Select value={form.category} onValueChange={(value) => set("category", value as ProductCategory)}>
                <SelectTrigger id="cs-category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((category) => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cs-origin">Source</Label>
              <Select value={form.origin} onValueChange={(value) => set("origin", value)}>
                <SelectTrigger id="cs-origin" aria-invalid={!!errors.origin}>
                  <SelectValue placeholder="Choose a city" />
                </SelectTrigger>
                <SelectContent>
                  {CITIES.map((city) => (
                    <SelectItem key={city} value={city}>
                      {city}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError id="cs-origin-error" message={errors.origin} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cs-destination">Destination</Label>
              <Select value={form.destination} onValueChange={(value) => set("destination", value)}>
                <SelectTrigger id="cs-destination" aria-invalid={!!errors.destination}>
                  <SelectValue placeholder="Choose a city" />
                </SelectTrigger>
                <SelectContent>
                  {CITIES.map((city) => (
                    <SelectItem key={city} value={city}>
                      {city}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError id="cs-destination-error" message={errors.destination} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cs-min">Allowed minimum (°C)</Label>
              <Input
                id="cs-min"
                inputMode="decimal"
                value={form.min}
                onChange={(event) => set("min", event.target.value)}
                aria-invalid={!!errors.min}
                aria-describedby="cs-min-error"
              />
              <FieldError id="cs-min-error" message={errors.min} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cs-max">Allowed maximum (°C)</Label>
              <Input
                id="cs-max"
                inputMode="decimal"
                value={form.max}
                onChange={(event) => set("max", event.target.value)}
                aria-invalid={!!errors.max}
                aria-describedby="cs-max-error"
              />
              <FieldError id="cs-max-error" message={errors.max} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cs-sensor">Sensor</Label>
              <Select value={form.sensorId} onValueChange={(value) => set("sensorId", value)}>
                <SelectTrigger id="cs-sensor" aria-invalid={!!errors.sensorId}>
                  <SelectValue
                    placeholder={
                      sensorsQuery.isPending ? "Loading sensors…" : available.length === 0 ? "No free sensors" : "Choose a sensor"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {available.map((sensor) => (
                    <SelectItem key={sensor.id} value={sensor.id}>
                      {sensor.id} · {sensor.battery}% battery
                      {originHub && sensor.hubId === originHub.id ? ` · ${originHub.city}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError id="cs-sensor-error" message={errors.sensorId} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cs-eta">Expected delivery</Label>
              <Input
                id="cs-eta"
                type="datetime-local"
                value={form.eta}
                onChange={(event) => set("eta", event.target.value)}
                aria-invalid={!!errors.eta}
                aria-describedby="cs-eta-error"
              />
              <FieldError id="cs-eta-error" message={errors.eta} />
            </div>
            <DialogFooter className="sm:col-span-2">
              <Button type="button" variant="outline" onClick={() => close(false)}>
                Cancel
              </Button>
              <Button type="submit" className="hover:bg-primary-hover">
                Review
                <ArrowRight aria-hidden="true" />
              </Button>
            </DialogFooter>
          </form>
        ) : (
          <>
            <dl className="divide-y rounded-lg border">
              {review.map(([label, value]) => (
                <div key={label} className="grid grid-cols-[140px_minmax(0,1fr)] gap-3 px-4 py-2.5">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="font-medium">{value}</dd>
                </div>
              ))}
            </dl>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setStep("details")} disabled={mutation.isPending}>
                Back
              </Button>
              <Button onClick={() => mutation.mutate()} disabled={mutation.isPending} className="hover:bg-primary-hover">
                {mutation.isPending ? "Creating…" : "Create shipment"}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
