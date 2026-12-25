import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Plus, Radio } from "lucide-react";
import { useCallback, useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/layout/PageHeader";
import { BatteryMeter, SignalMeter } from "@/components/sensors/Meters";
import { SensorDrawer } from "@/components/sensors/SensorDrawer";
import { EmptyState } from "@/components/shared/EmptyState";
import { PanelSkeleton, QueryState } from "@/components/shared/QueryState";
import { RelativeTime } from "@/components/shared/RelativeTime";
import { SearchInput } from "@/components/shared/SearchInput";
import { SensorStateBadge } from "@/components/shared/StatusBadge";
import { StatStrip } from "@/components/shared/StatStrip";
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
import { Skeleton } from "@/components/ui/skeleton";
import { useApp } from "@/hooks/use-app";
import { SENSOR_STATE_LABEL, addSensor, getSensors } from "@/lib/api";
import { classifyTemperature, formatDate, formatTemperature } from "@/lib/formatters";
import { compact, strParam } from "@/lib/search-params";
import { cn } from "@/lib/utils";
import type { Sensor, SensorState } from "@/types";

interface SensorsSearch {
  q?: string;
  filter?: string;
  id?: string;
}

export const Route = createFileRoute("/_authenticated/sensors")({
  validateSearch: (search: Record<string, unknown>): SensorsSearch =>
    compact({ q: strParam(search, "q"), filter: strParam(search, "filter"), id: strParam(search, "id") }),
  head: () => ({
    meta: [
      { title: "Sensors · ColdChain Guardian" },
      { name: "description", content: "Monitor sensor connectivity, battery health and live readings." },
      { property: "og:title", content: "Sensors · ColdChain Guardian" },
      { property: "og:description", content: "Monitor sensor connectivity, battery health and live readings." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SensorsPage,
});

const FILTERS: { value: SensorState | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "online", label: SENSOR_STATE_LABEL.online },
  { value: "offline", label: SENSOR_STATE_LABEL.offline },
  { value: "low_battery", label: SENSOR_STATE_LABEL.low_battery },
  { value: "weak_signal", label: SENSOR_STATE_LABEL.weak_signal },
  { value: "calibration_due", label: SENSOR_STATE_LABEL.calibration_due },
  { value: "unassigned", label: SENSOR_STATE_LABEL.unassigned },
];

function temperatureTone(sensor: Sensor): string {
  const shipment = sensor.shipment;
  if (!shipment || shipment.currentTemperature === null) return "text-muted-foreground";
  const status = classifyTemperature(shipment.currentTemperature, shipment.range);
  return status === "critical" ? "text-critical" : status === "warning" ? "text-warning" : "text-success";
}

function SensorsPage() {
  const { can, org, hubs, hubId } = useApp();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const [addOpen, setAddOpen] = useState(false);
  const [newId, setNewId] = useState("");
  const [newHub, setNewHub] = useState("");
  const [idError, setIdError] = useState<string | null>(null);

  const setSearch = useCallback(
    (patch: { [K in keyof SensorsSearch]?: SensorsSearch[K] | undefined }) =>
      void navigate({ to: ".", search: (prev) => compact({ ...prev, ...patch }), replace: true }),
    [navigate],
  );
  const onSearchText = useCallback((value: string) => setSearch({ q: value }), [setSearch]);

  const query = useQuery({
    queryKey: ["sensors", org.sensorConfig.batteryWarning],
    queryFn: () => getSensors(org.sensorConfig.batteryWarning),
  });

  const add = useMutation({
    mutationFn: () =>
      addSensor({
        id: newId.trim().toUpperCase(),
        hubId: newHub || null,
        calibrationIntervalDays: org.sensorConfig.calibrationIntervalDays,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["sensors"] });
      toast.success(`Sensor ${newId.trim().toUpperCase()} added`);
      setAddOpen(false);
      setNewId("");
      setNewHub("");
    },
    onError: (error) => setIdError(error instanceof Error ? error.message : "The sensor could not be added."),
  });

  const all = (query.data ?? []).filter((sensor) => !hubId || sensor.hubId === hubId);
  const filter = FILTERS.find((option) => option.value === search.filter)?.value ?? "all";
  const term = (search.q ?? "").trim().toLowerCase();
  const rows = all.filter(
    (sensor) =>
      (filter === "all" || (filter === "online" ? sensor.online : sensor.state === filter)) &&
      (!term || sensor.id.toLowerCase().includes(term) || (sensor.shipment?.id.toLowerCase().includes(term) ?? false)),
  );
  const selected = (query.data ?? []).find((sensor) => sensor.id === search.id) ?? null;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Sensors"
        description="Monitor sensor connectivity, battery health and live readings."
        actions={
          can.manageSensors ? (
            <Button onClick={() => setAddOpen(true)} className="h-11 rounded-lg px-5 text-[15px] font-semibold hover:bg-primary-hover">
              <Plus aria-hidden="true" />
              Add sensor
            </Button>
          ) : null
        }
      />

      {query.isPending ? (
        <Skeleton className="h-[84px] w-full rounded-xl" />
      ) : (
        <StatStrip
          label="Sensor summary"
          items={[
            { label: "Total sensors", value: all.length, icon: Radio },
            { label: "Online", value: all.filter((s) => s.online).length, tone: "success", emphasise: true },
            { label: "Offline", value: all.filter((s) => !s.online).length, tone: "critical", emphasise: true },
            { label: "Low battery", value: all.filter((s) => s.battery < org.sensorConfig.batteryWarning).length, tone: "warning", emphasise: true },
          ]}
        />
      )}

      <section aria-labelledby="sensors-title" className="panel overflow-hidden">
        <div className="space-y-4 p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="sensors-title" className="text-[22px] font-bold tracking-tight">
              All sensors
            </h2>
            <p className="tabular text-muted-foreground">
              {rows.length} {rows.length === 1 ? "sensor" : "sensors"}
            </p>
          </div>
          <div role="tablist" aria-label="Sensor status" className="flex gap-2 overflow-x-auto pb-1">
            {FILTERS.map((option) => (
              <button
                key={option.value}
                type="button"
                role="tab"
                aria-selected={filter === option.value}
                onClick={() => setSearch({ filter: option.value === "all" ? undefined : option.value })}
                className={cn(
                  "h-9 shrink-0 cursor-pointer rounded-lg border px-4 text-sm font-medium transition-colors",
                  filter === option.value ? "border-primary/30 bg-primary-soft font-semibold text-primary" : "bg-card hover:bg-accent",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
          <SearchInput value={search.q ?? ""} onChange={onSearchText} label="Search sensors" placeholder="Search by sensor ID or shipment" />
        </div>

        <QueryState query={query} loading={<PanelSkeleton rows={6} />} errorTitle="Sensors could not be loaded">
          {() =>
            rows.length === 0 ? (
              <EmptyState
                icon={Radio}
                title={term || filter !== "all" ? "No sensors match" : "No sensors yet"}
                description={term || filter !== "all" ? "Try another status or search term." : "Sensors appear here once they are added."}
                action={
                  term || filter !== "all" ? (
                    <Button variant="outline" onClick={() => setSearch({ q: undefined, filter: undefined })}>
                      Clear filters
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[980px] text-left">
                    <thead>
                      <tr className="border-y text-[13px] text-muted-foreground">
                        <th scope="col" className="py-3 pl-5 pr-4 font-semibold">Sensor</th>
                        <th scope="col" className="py-3 pr-4 font-semibold">Shipment</th>
                        <th scope="col" className="py-3 pr-4 font-semibold">Temperature</th>
                        <th scope="col" className="py-3 pr-4 font-semibold">Humidity</th>
                        <th scope="col" className="py-3 pr-4 font-semibold">Battery</th>
                        <th scope="col" className="py-3 pr-4 font-semibold">Signal</th>
                        <th scope="col" className="py-3 pr-4 font-semibold">Last reading</th>
                        <th scope="col" className="py-3 pr-4 font-semibold">Calibration due</th>
                        <th scope="col" className="py-3 pr-5 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((sensor) => (
                        <tr
                          key={sensor.id}
                          onClick={() => setSearch({ id: sensor.id })}
                          aria-selected={sensor.id === search.id}
                          className={cn(
                            "row-h cursor-pointer border-b last:border-b-0 hover:bg-accent/60",
                            sensor.id === search.id && "bg-primary-soft/60 shadow-[inset_3px_0_0_var(--primary)]",
                          )}
                        >
                          <td className="pl-5 pr-4">
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                setSearch({ id: sensor.id });
                              }}
                              className="tabular cursor-pointer rounded-sm text-[15px] font-bold hover:underline"
                            >
                              {sensor.id}
                            </button>
                          </td>
                          <td className="pr-4">
                            {sensor.shipment ? (
                              <Link
                                to="/shipments"
                                search={{ id: sensor.shipment.id }}
                                onClick={(event) => event.stopPropagation()}
                                className="tabular rounded-sm font-bold text-primary hover:underline"
                              >
                                {sensor.shipment.id}
                              </Link>
                            ) : (
                              <span className="text-muted-foreground">Unassigned</span>
                            )}
                          </td>
                          <td className={cn("tabular pr-4 text-[15px] font-bold", temperatureTone(sensor))}>
                            {sensor.online && sensor.shipment ? formatTemperature(sensor.shipment.currentTemperature) : "—"}
                          </td>
                          <td className="tabular pr-4">
                            {sensor.online && sensor.shipment?.humidity != null ? `${sensor.shipment.humidity}%` : "—"}
                          </td>
                          <td className="pr-4">
                            <BatteryMeter value={sensor.battery} warnBelow={org.sensorConfig.batteryWarning} />
                          </td>
                          <td className="pr-4">
                            <SignalMeter value={sensor.signal} online={sensor.online} />
                          </td>
                          <td className="whitespace-nowrap pr-4">
                            <RelativeTime iso={sensor.lastReadingAt} />
                          </td>
                          <td className="tabular whitespace-nowrap pr-4">
                            {sensor.calibrationDue ? formatDate(sensor.calibrationDue) : "—"}
                          </td>
                          <td className="pr-5">
                            <SensorStateBadge state={sensor.state} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <ul className="divide-y border-t md:hidden">
                  {rows.map((sensor) => (
                    <li key={sensor.id}>
                      <button
                        type="button"
                        onClick={() => setSearch({ id: sensor.id })}
                        className="grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 px-4 py-3.5 text-left"
                      >
                        <span className="tabular text-[15px] font-bold">{sensor.id}</span>
                        <SensorStateBadge state={sensor.state} />
                        <span className="min-w-0 truncate text-muted-foreground">
                          {sensor.shipment ? `${sensor.shipment.id} · ${sensor.shipment.product}` : "Unassigned"}
                        </span>
                        <span className={cn("tabular text-right font-bold", temperatureTone(sensor))}>
                          {sensor.online && sensor.shipment ? formatTemperature(sensor.shipment.currentTemperature) : "—"}
                        </span>
                        <span className="tabular col-span-2 text-sm text-muted-foreground">
                          Battery {sensor.battery}% · signal {sensor.online ? `${sensor.signal}%` : "none"}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )
          }
        </QueryState>
      </section>

      <SensorDrawer sensor={selected} sensors={query.data ?? []} onClose={() => setSearch({ id: undefined })} />

      <Dialog
        open={addOpen}
        onOpenChange={(open) => {
          setAddOpen(open);
          if (!open) setIdError(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add sensor</DialogTitle>
            <DialogDescription>
              Register a sensor so it can be assigned to shipments. Calibration is due every{" "}
              {org.sensorConfig.calibrationIntervalDays} days.
            </DialogDescription>
          </DialogHeader>
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              if (!/^SN-\d{4,6}$/i.test(newId.trim())) {
                setIdError("Use the format SN- followed by 4 to 6 digits, for example SN-62010.");
                return;
              }
              setIdError(null);
              add.mutate();
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="sensor-id">Sensor ID</Label>
              <Input
                id="sensor-id"
                value={newId}
                onChange={(event) => setNewId(event.target.value)}
                placeholder="SN-62010"
                maxLength={9}
                aria-invalid={idError !== null}
                aria-describedby="sensor-id-error"
              />
              {idError ? (
                <p id="sensor-id-error" className="text-[13px] text-critical">
                  {idError}
                </p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sensor-hub">Home hub</Label>
              <Select value={newHub} onValueChange={setNewHub}>
                <SelectTrigger id="sensor-hub">
                  <SelectValue placeholder="Choose a hub" />
                </SelectTrigger>
                <SelectContent>
                  {hubs
                    .filter((hub) => hub.active)
                    .map((hub) => (
                      <SelectItem key={hub.id} value={hub.id}>
                        {hub.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={add.isPending} className="hover:bg-primary-hover">
                {add.isPending ? "Adding…" : "Add sensor"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
