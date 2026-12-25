import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MapPin, MessageSquareWarning, PackageCheck, Trash2, Truck } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { RelativeTime } from "@/components/shared/RelativeTime";
import { HealthBadge } from "@/components/shared/StatusBadge";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useApp } from "@/hooks/use-app";
import {
  TIME_RANGES,
  deleteShipment,
  getReadings,
  parseTimeRange,
  reportIssue,
  updateShipmentStatus,
} from "@/lib/api";
import {
  classifyTemperature,
  formatDayTime,
  formatEta,
  formatRange,
  formatTemperature,
} from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { Shipment, TimeRange } from "@/types";

interface TrackingPanelProps {
  shipment: Shipment;
  onDeleted: () => void;
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 px-0 py-1 sm:px-5 sm:first:pl-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 truncate text-xl font-bold leading-tight">{children}</dd>
    </div>
  );
}

/** The selected shipment: where it is on its route, how cold it is and what can be done. */
export function TrackingPanel({ shipment, onDeleted }: TrackingPanelProps) {
  const { can } = useApp();
  const queryClient = useQueryClient();
  const [range, setRange] = useState<TimeRange>("24h");
  const [confirm, setConfirm] = useState<"pickup" | "deliver" | "delete" | null>(null);
  const [issueOpen, setIssueOpen] = useState(false);
  const [issue, setIssue] = useState("");
  const [issueError, setIssueError] = useState<string | null>(null);

  const readingsQuery = useQuery({
    queryKey: ["readings", shipment.id, range, shipment.lastReadingAt],
    queryFn: () => getReadings(shipment, range),
    enabled: shipment.lastReadingAt !== null,
  });

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["shipments"] }),
      queryClient.invalidateQueries({ queryKey: ["shipment"] }),
      queryClient.invalidateQueries({ queryKey: ["alerts"] }),
      queryClient.invalidateQueries({ queryKey: ["notifications"] }),
      queryClient.invalidateQueries({ queryKey: ["sensors"] }),
    ]);

  const statusMutation = useMutation({
    mutationFn: (status: "in_transit" | "delivered") => updateShipmentStatus(shipment.id, status),
    onSuccess: async (_, status) => {
      await refresh();
      toast.success(status === "delivered" ? `${shipment.id} marked delivered` : `${shipment.id} marked picked up`);
    },
    onError: () => toast.error("The status could not be updated. Try again."),
  });
  const deleteMutation = useMutation({
    mutationFn: () => deleteShipment(shipment.id),
    onSuccess: async () => {
      await refresh();
      toast.success(`${shipment.id} deleted`);
      onDeleted();
    },
    onError: () => toast.error("The shipment could not be deleted. Try again."),
  });
  const issueMutation = useMutation({
    mutationFn: () => reportIssue(shipment, issue.trim()),
    onSuccess: async () => {
      await refresh();
      toast.success(`Issue reported for ${shipment.id}`);
      setIssueOpen(false);
      setIssue("");
    },
    onError: () => toast.error("The issue could not be reported. Try again."),
  });

  const now = Date.now();
  const delivered = shipment.status === "delivered";
  const late = !delivered && (shipment.delayedMinutes > 0 || new Date(shipment.eta).getTime() < now);
  const tempStatus =
    shipment.currentTemperature === null ? null : classifyTemperature(shipment.currentTemperature, shipment.range);
  const progress = Math.max(0, Math.min(100, shipment.progress));
  const canUpdate = can.updateDeliveryStatus && !delivered;

  return (
    <section aria-label={`Tracking for ${shipment.id}`} className="panel p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 className="tabular text-2xl font-bold text-primary">{shipment.id}</h2>
        <span aria-hidden="true" className="text-muted-foreground">
          ·
        </span>
        <p className="text-xl">{shipment.product}</p>
        <HealthBadge health={shipment.health} className="px-3 py-1.5 text-sm" />
        <p className="text-muted-foreground sm:ml-auto">
          Updated <RelativeTime iso={shipment.lastReadingAt ?? shipment.updatedAt} />
        </p>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-[auto_minmax(0,1fr)_auto] md:items-center md:gap-8">
        <div className="flex items-start gap-3">
          <MapPin aria-hidden="true" className="mt-0.5 size-7 shrink-0 text-primary" strokeWidth={1.75} />
          <div>
            <p className="text-lg font-bold leading-tight">{shipment.origin}</p>
            <p className="text-muted-foreground">Origin</p>
            <p className="text-sm text-muted-foreground">
              {shipment.status === "scheduled" ? "Awaiting pickup" : `Dispatched ${formatDayTime(shipment.createdAt)}`}
            </p>
          </div>
        </div>

        <div className="min-w-0">
          <p className="tabular text-center font-semibold text-primary">
            {delivered ? "Route completed" : shipment.status === "scheduled" ? "Not yet picked up" : `${progress}% of route completed`}
          </p>
          <div
            role="progressbar"
            aria-label="Delivery progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            className="relative mx-3 mt-4 h-1.5 rounded-full bg-border"
          >
            <div className="absolute inset-y-0 left-0 rounded-full bg-primary" style={{ width: `${progress}%` }} />
            <span aria-hidden="true" className="absolute left-0 top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary" />
            <span
              aria-hidden="true"
              className={cn(
                "absolute right-0 top-1/2 size-3.5 -translate-y-1/2 translate-x-1/2 rounded-full border-2 bg-card",
                delivered ? "border-primary bg-primary" : "border-input",
              )}
            />
            {shipment.status === "in_transit" ? (
              <span
                aria-hidden="true"
                className="absolute top-1/2 flex size-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-primary bg-card text-primary"
                style={{ left: `${progress}%` }}
              >
                <Truck className="size-[18px]" />
              </span>
            ) : null}
          </div>
          <p className="mt-4 text-center text-sm text-muted-foreground">
            {shipment.status === "in_transit" ? "Current location" : delivered ? "Delivered" : "Scheduled"}
          </p>
        </div>

        <div className="flex items-start gap-3">
          <MapPin aria-hidden="true" className="mt-0.5 size-7 shrink-0 text-primary" strokeWidth={1.75} />
          <div>
            <p className="text-lg font-bold leading-tight">{shipment.destination}</p>
            <p className="text-muted-foreground">Destination</p>
            <p className="text-sm text-muted-foreground">
              {delivered && shipment.deliveredAt
                ? `Delivered ${formatDayTime(shipment.deliveredAt)}`
                : `Expected ${formatDayTime(shipment.eta)}`}
            </p>
          </div>
        </div>
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-4 border-t pt-5 sm:grid-cols-3 sm:gap-0 sm:divide-x lg:grid-cols-5">
        <Stat label="Current temperature">
          <span
            className={cn(
              "tabular text-2xl",
              tempStatus === "critical" ? "text-critical" : tempStatus === "warning" ? "text-warning" : tempStatus ? "text-success" : "text-muted-foreground",
            )}
          >
            {formatTemperature(shipment.currentTemperature)}
          </span>
        </Stat>
        <Stat label="Safe range">
          <span className="tabular">{formatRange(shipment.range)}</span>
        </Stat>
        <Stat label="Last update">
          <RelativeTime iso={shipment.lastReadingAt} />
        </Stat>
        <Stat label="Delivery status">
          <HealthBadge health={shipment.health} className="px-3 py-1 text-sm" />
        </Stat>
        <Stat label="ETA">
          {delivered ? (
            <span className="text-success">Delivered</span>
          ) : late ? (
            <span className="text-critical">Delayed</span>
          ) : (
            <span className="tabular">{formatEta(shipment.eta, now)}</span>
          )}
        </Stat>
      </dl>

      {shipment.lastReadingAt ? (
        <div className="mt-5 border-t pt-5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-base font-bold">Temperature history</h3>
            <Select value={range} onValueChange={(value) => setRange(parseTimeRange(value))}>
              <SelectTrigger aria-label="History period" className="h-9 w-[160px] rounded-lg">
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
            {readingsQuery.isError ? (
              <p role="alert" className="py-10 text-center text-muted-foreground">
                Readings could not be loaded.{" "}
                <button type="button" className="cursor-pointer font-medium text-primary hover:underline" onClick={() => void readingsQuery.refetch()}>
                  Try again
                </button>
              </p>
            ) : readingsQuery.data === undefined ? (
              <Skeleton className="h-[190px] w-full" />
            ) : readingsQuery.data.readings.length === 0 ? (
              <p className="py-10 text-center text-muted-foreground">
                Detailed readings for this shipment are no longer stored. Its compliance summary is in Reports.
              </p>
            ) : (
              <TemperatureChart readings={readingsQuery.data.readings} range={shipment.range} height={190} showDate={range === "72h"} />
            )}
          </div>
        </div>
      ) : null}

      {canUpdate || can.reportIssue || can.deleteShipment ? (
        <div className="mt-5 flex flex-wrap gap-3 border-t pt-5">
          {canUpdate && shipment.status === "scheduled" ? (
            <Button onClick={() => setConfirm("pickup")} disabled={statusMutation.isPending} className="hover:bg-primary-hover">
              <Truck aria-hidden="true" />
              Mark picked up
            </Button>
          ) : null}
          {canUpdate && shipment.status === "in_transit" ? (
            <Button onClick={() => setConfirm("deliver")} disabled={statusMutation.isPending} className="hover:bg-primary-hover">
              <PackageCheck aria-hidden="true" />
              Mark delivered
            </Button>
          ) : null}
          {can.reportIssue && !delivered ? (
            <Button variant="outline" onClick={() => setIssueOpen(true)}>
              <MessageSquareWarning aria-hidden="true" />
              Report an issue
            </Button>
          ) : null}
          {can.deleteShipment ? (
            <Button variant="outline" onClick={() => setConfirm("delete")} className="text-critical hover:text-critical sm:ml-auto">
              <Trash2 aria-hidden="true" />
              Delete shipment
            </Button>
          ) : null}
        </div>
      ) : null}

      <ConfirmDialog
        open={confirm === "pickup"}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={`Mark ${shipment.id} as picked up?`}
        description={`The shipment leaves ${shipment.origin} and tracking starts.`}
        confirmLabel="Mark picked up"
        onConfirm={() => statusMutation.mutate("in_transit")}
      />
      <ConfirmDialog
        open={confirm === "deliver"}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={`Mark ${shipment.id} as delivered?`}
        description={`This confirms arrival at ${shipment.destination} and frees its sensor. It cannot be undone.`}
        confirmLabel="Mark delivered"
        onConfirm={() => statusMutation.mutate("delivered")}
      />
      <ConfirmDialog
        open={confirm === "delete"}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={`Delete ${shipment.id}?`}
        description="The shipment, its readings and its alerts are removed permanently."
        confirmLabel="Delete shipment"
        destructive
        onConfirm={() => deleteMutation.mutate()}
      />

      <Dialog open={issueOpen} onOpenChange={setIssueOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Report an issue</DialogTitle>
            <DialogDescription>
              Describe the problem with {shipment.id}. It is added to Alerts for the operations team.
            </DialogDescription>
          </DialogHeader>
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              const text = issue.trim();
              if (text.length < 5) return setIssueError("Describe the issue in a few words.");
              if (text.length > 200) return setIssueError("Keep it under 200 characters.");
              setIssueError(null);
              issueMutation.mutate();
            }}
            className="space-y-3"
          >
            <div className="space-y-1.5">
              <Label htmlFor="issue-text">What happened?</Label>
              <Textarea
                id="issue-text"
                rows={3}
                maxLength={200}
                value={issue}
                onChange={(event) => setIssue(event.target.value)}
                placeholder="Reefer door seal damaged at loading bay"
                aria-invalid={issueError !== null}
              />
              {issueError ? <p className="text-[13px] text-critical">{issueError}</p> : null}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIssueOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={issueMutation.isPending} className="hover:bg-primary-hover">
                {issueMutation.isPending ? "Sending…" : "Report issue"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
