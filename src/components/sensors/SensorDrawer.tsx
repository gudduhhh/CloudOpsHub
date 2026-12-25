import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowLeftRight, ExternalLink } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { BatteryMeter, SignalMeter } from "@/components/sensors/Meters";
import { RelativeTime } from "@/components/shared/RelativeTime";
import { SensorStateBadge } from "@/components/shared/StatusBadge";
import { TemperatureChart } from "@/components/shared/TemperatureChart";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { hubName, useApp } from "@/hooks/use-app";
import { TIME_RANGES, getSensorReadings, parseTimeRange, replaceSensor } from "@/lib/api";
import { classifyTemperature, formatDate, formatDayTime, formatTemperature } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { Sensor, TimeRange } from "@/types";

interface SensorDrawerProps {
  sensor: Sensor | null;
  sensors: Sensor[];
  onClose: () => void;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[150px_minmax(0,1fr)] items-center gap-3 py-1.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 font-medium">{children}</dd>
    </div>
  );
}

export function SensorDrawer({ sensor, sensors, onClose }: SensorDrawerProps) {
  const { can, org, hubs } = useApp();
  const queryClient = useQueryClient();
  const [range, setRange] = useState<TimeRange>("6h");
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [replacement, setReplacement] = useState("");

  const readingsQuery = useQuery({
    queryKey: ["sensor-readings", sensor?.id, sensor?.shipment?.id, range],
    queryFn: () => getSensorReadings(sensor as Sensor, range),
    enabled: sensor !== null && sensor.shipment !== null,
  });

  const free = sensors.filter((candidate) => candidate.online && !candidate.shipment && candidate.id !== sensor?.id);
  const replace = useMutation({
    mutationFn: () => replaceSensor(sensor?.shipment?.id ?? "", replacement),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["sensors"] }),
        queryClient.invalidateQueries({ queryKey: ["shipments"] }),
        queryClient.invalidateQueries({ queryKey: ["shipment"] }),
      ]);
      toast.success(`${sensor?.shipment?.id ?? "Shipment"} now uses ${replacement}`);
      setReplaceOpen(false);
      setReplacement("");
      onClose();
    },
    onError: () => toast.error("The sensor could not be replaced. Try again."),
  });

  const shipment = sensor?.shipment ?? null;
  const tempStatus =
    shipment && shipment.currentTemperature !== null
      ? classifyTemperature(shipment.currentTemperature, shipment.range)
      : null;

  return (
    <>
      <Sheet open={sensor !== null} onOpenChange={(open) => !open && onClose()}>
        <SheetContent side="right" className="w-full overflow-y-auto p-0 sm:max-w-[440px]">
          {sensor ? (
            <div className="flex min-h-full flex-col">
              <SheetHeader className="border-b px-5 py-4 text-left">
                <SheetTitle className="text-lg font-bold">Sensor details</SheetTitle>
                <SheetDescription className="sr-only">Readings and health for sensor {sensor.id}</SheetDescription>
              </SheetHeader>

              <div className="flex-1 space-y-5 px-5 py-4">
                <dl>
                  <Row label="Sensor ID">
                    <span className="tabular font-bold">{sensor.id}</span>
                  </Row>
                  <Row label="Assigned shipment">
                    {shipment ? (
                      <span className="block truncate">
                        <Link to="/shipments" search={{ id: shipment.id }} className="tabular rounded-sm font-bold text-primary hover:underline">
                          {shipment.id}
                        </Link>
                        <span className="text-muted-foreground"> · {shipment.product}</span>
                      </span>
                    ) : (
                      <span className="text-muted-foreground">Unassigned</span>
                    )}
                  </Row>
                  <Row label="Current temperature">
                    <span
                      className={cn(
                        "tabular font-bold",
                        tempStatus === "critical" ? "text-critical" : tempStatus === "warning" ? "text-warning" : tempStatus ? "text-success" : "text-muted-foreground",
                      )}
                    >
                      {sensor.online && shipment ? formatTemperature(shipment.currentTemperature) : "—"}
                    </span>
                  </Row>
                  <Row label="Humidity">
                    <span className="tabular">{sensor.online && shipment?.humidity != null ? `${shipment.humidity}%` : "—"}</span>
                  </Row>
                  <Row label="Battery">
                    <BatteryMeter value={sensor.battery} warnBelow={org.sensorConfig.batteryWarning} />
                  </Row>
                  <Row label="Signal">
                    <SignalMeter value={sensor.signal} online={sensor.online} />
                  </Row>
                  <Row label="Last reading">
                    <RelativeTime iso={sensor.lastReadingAt} />
                  </Row>
                  <Row label="Status">
                    <SensorStateBadge state={sensor.state} />
                  </Row>
                  <Row label="Home hub">{hubName(hubs, sensor.hubId)}</Row>
                  <Row label="Last calibrated">{sensor.lastCalibrated ? formatDate(sensor.lastCalibrated) : "—"}</Row>
                  <Row label="Calibration due">
                    <span className={cn(sensor.state === "calibration_due" && "font-bold text-warning")}>
                      {sensor.calibrationDue ? formatDate(sensor.calibrationDue) : "—"}
                    </span>
                  </Row>
                </dl>

                <section className="border-t pt-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-base font-bold">Temperature history</h3>
                    <Select value={range} onValueChange={(value) => setRange(parseTimeRange(value))}>
                      <SelectTrigger aria-label="History period" className="h-9 w-[150px] rounded-lg">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent align="end">
                        {TIME_RANGES.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="mt-3">
                    {!shipment ? (
                      <p className="py-8 text-center text-muted-foreground">
                        History appears once the sensor travels with a shipment.
                      </p>
                    ) : readingsQuery.isError ? (
                      <p role="alert" className="py-8 text-center text-muted-foreground">
                        Readings could not be loaded.{" "}
                        <button type="button" className="cursor-pointer font-medium text-primary hover:underline" onClick={() => void readingsQuery.refetch()}>
                          Try again
                        </button>
                      </p>
                    ) : readingsQuery.data === undefined ? (
                      <Skeleton className="h-[170px] w-full" />
                    ) : readingsQuery.data.length === 0 ? (
                      <p className="py-8 text-center text-muted-foreground">No readings in this period.</p>
                    ) : (
                      <TemperatureChart readings={readingsQuery.data} range={shipment.range} height={170} showDate={range === "72h"} />
                    )}
                  </div>
                </section>

                <section className="border-t pt-4">
                  <h3 className="text-base font-bold">Connection history</h3>
                  {sensor.connectionHistory.length === 0 ? (
                    <p className="mt-2 text-muted-foreground">No connection changes recorded.</p>
                  ) : (
                    <ol className="mt-3 space-y-3">
                      {sensor.connectionHistory.map((entry, index) => (
                        <li key={`${entry.at}-${index}`} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
                          <span
                            aria-hidden="true"
                            className={cn(
                              "mt-1 size-3 rounded-full border-2",
                              entry.event === "connected" ? "border-success" : "border-muted-foreground",
                            )}
                          />
                          <div>
                            <p className="font-medium">{entry.event === "connected" ? "Connected" : "Went offline"}</p>
                            <p className="text-sm text-muted-foreground">{formatDayTime(entry.at)}</p>
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>
              </div>

              {shipment ? (
                <div className="sticky bottom-0 flex gap-3 border-t bg-card px-5 py-4">
                  <Button asChild className="flex-1 hover:bg-primary-hover">
                    <Link to="/shipments" search={{ id: shipment.id }}>
                      <ExternalLink aria-hidden="true" />
                      View shipment
                    </Link>
                  </Button>
                  {can.manageSensors ? (
                    <Button variant="outline" className="flex-1" onClick={() => setReplaceOpen(true)}>
                      <ArrowLeftRight aria-hidden="true" />
                      Replace sensor
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </SheetContent>
      </Sheet>

      <Dialog open={replaceOpen} onOpenChange={setReplaceOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Replace sensor</DialogTitle>
            <DialogDescription>
              Choose a free sensor to take over {shipment?.id}. {sensor?.id} becomes unassigned.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="replacement">Replacement sensor</Label>
            <Select value={replacement} onValueChange={setReplacement}>
              <SelectTrigger id="replacement">
                <SelectValue placeholder={free.length === 0 ? "No free sensors" : "Choose a sensor"} />
              </SelectTrigger>
              <SelectContent>
                {free.map((candidate) => (
                  <SelectItem key={candidate.id} value={candidate.id}>
                    {candidate.id} · {candidate.battery}% battery · {hubName(hubs, candidate.hubId)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReplaceOpen(false)}>
              Cancel
            </Button>
            <Button disabled={!replacement || replace.isPending} onClick={() => replace.mutate()} className="hover:bg-primary-hover">
              {replace.isPending ? "Replacing…" : "Replace sensor"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
