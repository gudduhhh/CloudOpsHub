import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Bell, CircleCheck, Plus, Radio, RefreshCw, TriangleAlert, Truck } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { PanelSkeleton, QueryState } from "@/components/shared/QueryState";
import { HealthBadge } from "@/components/shared/StatusBadge";
import { StatStrip } from "@/components/shared/StatStrip";
import { TemperatureChart } from "@/components/shared/TemperatureChart";
import { CreateShipmentDialog } from "@/components/shipments/CreateShipmentDialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useApp } from "@/hooks/use-app";
import {
  TIME_RANGES,
  acknowledgeAlert,
  countDeliveredSince,
  getActiveShipments,
  getReadings,
  getSensors,
  listAlerts,
  parseTimeRange,
} from "@/lib/api";
import { classifyTemperature, formatPercent, formatTemperature } from "@/lib/formatters";
import { compact, strParam } from "@/lib/search-params";
import { cn } from "@/lib/utils";
import type { Alert, Shipment } from "@/types";

interface DashboardSearch {
  range?: string;
  shipment?: string;
}

export const Route = createFileRoute("/_authenticated/dashboard")({
  validateSearch: (search: Record<string, unknown>): DashboardSearch =>
    compact({ range: strParam(search, "range"), shipment: strParam(search, "shipment") }),
  head: () => ({
    meta: [
      { title: "Overview · ColdChain Guardian" },
      { name: "description", content: "Active shipments, open alerts and temperature health across your cold-chain network." },
      { property: "og:title", content: "Overview · ColdChain Guardian" },
      { property: "og:description", content: "Active shipments, open alerts and temperature health across your cold-chain network." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DashboardPage,
});

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  return hour < 17 ? "Good afternoon" : "Good evening";
}

function temperatureTone(shipment: Shipment): string {
  if (shipment.currentTemperature === null) return "text-muted-foreground";
  const status = classifyTemperature(shipment.currentTemperature, shipment.range);
  return status === "critical" ? "text-critical" : status === "warning" ? "text-warning" : "text-success";
}

function DashboardPage() {
  const { me, can, hubId } = useApp();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSynced, setLastSynced] = useState(new Date());
  const range = parseTimeRange(search.range);

  const setSearch = (patch: { range?: string | undefined; shipment?: string | undefined }) =>
    void navigate({ to: ".", search: (prev) => compact({ ...prev, ...patch }), replace: true });

  const activeQuery = useQuery({
    queryKey: ["shipments", "active", hubId ?? "all"],
    queryFn: () => getActiveShipments(hubId),
  });
  const deliveredQuery = useQuery({
    queryKey: ["shipments", "delivered-today", hubId ?? "all"],
    queryFn: () => {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      return countDeliveredSince(start.toISOString(), hubId);
    },
  });
  const alertsQuery = useQuery({
    queryKey: ["alerts", "unresolved", hubId ?? "all"],
    queryFn: () => listAlerts({ hubId, unresolvedOnly: true }),
  });

  const sensorsQuery = useQuery({
    queryKey: ["sensors", "dashboard"],
    queryFn: () => getSensors(25),
  });

  const refreshDashboard = async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        activeQuery.refetch(),
        deliveredQuery.refetch(),
        alertsQuery.refetch(),
        sensorsQuery.refetch(),
      ]);
      setLastSynced(new Date());
      toast.success("Dashboard refreshed");
    } finally {
      setRefreshing(false);
    }
  };

  const active = activeQuery.data ?? [];
  const tracked = active.filter((shipment) => shipment.lastReadingAt !== null);
  const chartShipment = tracked.find((shipment) => shipment.id === search.shipment) ?? tracked[0];

  const readingsQuery = useQuery({
    queryKey: ["readings", chartShipment?.id, range, chartShipment?.lastReadingAt],
    queryFn: () => getReadings(chartShipment as Shipment, range),
    enabled: chartShipment !== undefined,
  });

  const acknowledge = useMutation({
    mutationFn: (alert: Alert) => acknowledgeAlert(alert.id),
    onSuccess: async (_, alert) => {
      await queryClient.invalidateQueries({ queryKey: ["alerts"] });
      toast.success(`Alert acknowledged for ${alert.shipmentId}`);
    },
    onError: () => toast.error("The alert could not be acknowledged. Try again."),
  });

  const alerts = alertsQuery.data ?? [];
  const atRisk = active.filter((s) => s.health === "critical" || s.health === "at_risk").length;
  const onRoad = active.filter((s) => s.status === "in_transit").length;
  const onlineSensors = (sensorsQuery.data ?? []).filter((sensor) => sensor.online).length;
  const complianceValues = active
    .map((shipment) => shipment.compliance)
    .filter((value): value is number => typeof value === "number");
  const averageCompliance =
    complianceValues.length > 0
      ? `${Math.round(complianceValues.reduce((sum, value) => sum + value, 0) / complianceValues.length)}%`
      : "—";

  return (
    <div className="space-y-5">
      <PageHeader
        title={`${greeting()}, ${me.name.split(" ")[0] ?? me.name}`}
        description={`Here's the current health of your cold-chain network. Last synced ${lastSynced.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}.`}
        actions={
          <>
            <Select value={range} onValueChange={(value) => setSearch({ range: value })}>
              <SelectTrigger aria-label="Time range" className="h-11 w-[170px] rounded-lg bg-card text-[15px] font-medium">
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
            <Button
              variant="outline"
              onClick={() => void refreshDashboard()}
              disabled={refreshing}
              className="h-11 rounded-lg px-4"
            >
              <RefreshCw className={refreshing ? "animate-spin" : ""} aria-hidden="true" />
              Refresh
            </Button>
            {can.createShipment ? (
              <Button onClick={() => setCreateOpen(true)} className="h-11 rounded-lg px-5 text-[15px] font-semibold hover:bg-primary-hover">
                <Plus aria-hidden="true" />
                Create shipment
              </Button>
            ) : null}
          </>
        }
      />

      {activeQuery.isPending || alertsQuery.isPending ? (
        <Skeleton className="h-[84px] w-full rounded-xl" />
      ) : (
        <StatStrip
          label="Network summary"
          items={[
            { label: "Active shipments", value: onRoad, icon: Truck, tone: "primary" },
            { label: "At risk", value: atRisk, icon: TriangleAlert, tone: "warning" },
            { label: "Delivered today", value: deliveredQuery.data ?? "—", icon: CircleCheck, tone: "success" },
            { label: "Open alerts", value: alerts.length, icon: Bell, tone: "critical" },
          ]}
        />
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="health-title" className="panel flex min-w-0 flex-col p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 id="health-title" className="text-lg font-bold">
              Temperature health
            </h2>
            {chartShipment ? (
              <Select value={chartShipment.id} onValueChange={(value) => setSearch({ shipment: value })}>
                <SelectTrigger aria-label="Shipment shown in chart" className="tabular h-10 w-full rounded-lg sm:w-[280px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent align="end">
                  {tracked.map((shipment) => (
                    <SelectItem key={shipment.id} value={shipment.id}>
                      {shipment.id} · {shipment.product}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : null}
          </div>

          {activeQuery.isError ? (
            <p role="alert" className="py-12 text-center text-muted-foreground">
              Shipments could not be loaded.{" "}
              <button type="button" className="cursor-pointer font-medium text-primary hover:underline" onClick={() => void activeQuery.refetch()}>
                Try again
              </button>
            </p>
          ) : activeQuery.isPending ? (
            <Skeleton className="mt-4 h-[240px] w-full" />
          ) : !chartShipment ? (
            <EmptyState icon={Truck} title="No shipments on the road" description="Temperature health appears here once a shipment is picked up." />
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_150px]">
              <div className="min-w-0">
                {readingsQuery.isError ? (
                  <p role="alert" className="py-16 text-center text-muted-foreground">
                    Readings could not be loaded.{" "}
                    <button type="button" className="cursor-pointer font-medium text-primary hover:underline" onClick={() => void readingsQuery.refetch()}>
                      Try again
                    </button>
                  </p>
                ) : readingsQuery.data === undefined ? (
                  <Skeleton className="h-[240px] w-full" />
                ) : readingsQuery.data.readings.length === 0 ? (
                  <p className="py-16 text-center text-muted-foreground">No readings in this period.</p>
                ) : (
                  <TemperatureChart
                    readings={readingsQuery.data.readings}
                    range={chartShipment.range}
                    height={240}
                    showDate={range === "72h"}
                    labelBand
                  />
                )}
              </div>
              <dl className="flex gap-8 sm:flex-col sm:gap-5 sm:border-l sm:pl-6">
                <div>
                  <dt className="text-sm text-muted-foreground">Compliance</dt>
                  <dd
                    className={cn(
                      "tabular text-[28px] font-bold leading-tight",
                      (readingsQuery.data?.compliance ?? 100) >= 95 ? "text-success" : "text-warning",
                    )}
                  >
                    {readingsQuery.data ? formatPercent(readingsQuery.data.compliance) : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-muted-foreground">Current</dt>
                  <dd className={cn("tabular text-[28px] font-bold leading-tight", temperatureTone(chartShipment))}>
                    {formatTemperature(chartShipment.currentTemperature)}
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </section>

        <section aria-labelledby="attention-title" className="panel min-w-0 p-5">
          <div className="flex items-center justify-between">
            <h2 id="attention-title" className="text-lg font-bold">
              Needs attention
            </h2>
            <Link to="/alerts" className="rounded-sm text-sm font-semibold text-primary hover:underline">
              View all
            </Link>
          </div>
          <div className="mt-4">
            <QueryState query={alertsQuery} loading={<Skeleton className="h-[200px] w-full" />} errorTitle="Alerts could not be loaded">
              {(list) =>
                list.length === 0 ? (
                  <EmptyState icon={CircleCheck} title="Nothing needs attention" description="Every shipment is within its safe range." />
                ) : (
                  <ul className="space-y-2.5">
                    {list.slice(0, 4).map((alert) => (
                      <li
                        key={alert.id}
                        className={cn(
                          "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-lg px-3.5 py-3",
                          alert.severity === "critical" ? "bg-critical-soft" : "bg-warning-soft",
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className={cn("size-3 rounded-full", alert.severity === "critical" ? "bg-critical" : "bg-warning")}
                        />
                        <div className="min-w-0">
                          <p className="truncate font-semibold">
                            {alert.severity === "critical" ? "Critical" : "Warning"} ·{" "}
                            <span className="tabular">{alert.shipmentId}</span>
                          </p>
                          <p className="truncate text-sm text-foreground/75">{alert.message}</p>
                        </div>
                        <div className="flex items-center gap-3">
                          {can.acknowledgeAlerts && alert.status === "open" ? (
                            <button
                              type="button"
                              disabled={acknowledge.isPending}
                              onClick={() => acknowledge.mutate(alert)}
                              className="hidden cursor-pointer rounded-sm text-sm font-medium text-foreground/75 hover:text-foreground hover:underline disabled:opacity-50 sm:block"
                            >
                              Acknowledge
                            </button>
                          ) : null}
                          <Link
                            to="/shipments"
                            search={{ id: alert.shipmentId }}
                            className="rounded-sm text-sm font-semibold text-primary hover:underline"
                          >
                            View
                          </Link>
                        </div>
                      </li>
                    ))}
                  </ul>
                )
              }
            </QueryState>
          </div>
        </section>
      </div>

      <section aria-labelledby="active-title" className="panel overflow-hidden">
        <div className="flex items-center justify-between px-5 pb-2 pt-5">
          <h2 id="active-title" className="text-lg font-bold">
            Active shipments
          </h2>
          <Link to="/shipments" className="rounded-sm text-sm font-semibold text-primary hover:underline">
            View all shipments
          </Link>
        </div>
        <QueryState query={activeQuery} loading={<PanelSkeleton rows={4} />} errorTitle="Shipments could not be loaded">
          {(list) =>
            list.length === 0 ? (
              <EmptyState icon={Truck} title="No active shipments" description="Shipments appear here once they are created." />
            ) : (
              <div className="overflow-x-auto px-5 pb-3">
                <table className="w-full min-w-[520px] text-left">
                  <thead>
                    <tr className="border-b text-sm text-muted-foreground">
                      <th scope="col" className="py-2.5 pr-4 font-semibold">Shipment</th>
                      <th scope="col" className="py-2.5 pr-4 font-semibold">Product</th>
                      <th scope="col" className="hidden py-2.5 pr-4 font-semibold md:table-cell">Route</th>
                      <th scope="col" className="py-2.5 pr-4 font-semibold">Temperature</th>
                      <th scope="col" className="py-2.5 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.slice(0, 6).map((shipment) => (
                      <tr key={shipment.id} className="row-h border-b last:border-b-0">
                        <td className="pr-4">
                          <Link
                            to="/shipments"
                            search={{ id: shipment.id }}
                            className="tabular rounded-sm text-[15px] font-bold text-primary hover:underline"
                          >
                            {shipment.id}
                          </Link>
                        </td>
                        <td className="pr-4">{shipment.product}</td>
                        <td className="hidden pr-4 text-muted-foreground md:table-cell">
                          {shipment.origin} → {shipment.destination}
                        </td>
                        <td className={cn("tabular pr-4 text-[15px] font-bold", temperatureTone(shipment))}>
                          {formatTemperature(shipment.currentTemperature)}
                        </td>
                        <td>
                          <HealthBadge health={shipment.health} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          }
        </QueryState>
      </section>

      <CreateShipmentDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={(id) => void navigate({ to: "/shipments", search: { id } })}
      />
    </div>
  );
}
