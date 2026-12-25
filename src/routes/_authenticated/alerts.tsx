import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { CircleAlert, CircleCheck, Ellipsis, TriangleAlert } from "lucide-react";
import { useCallback, useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/layout/PageHeader";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { FilterSelect } from "@/components/shared/FilterSelect";
import { Pager } from "@/components/shared/Pager";
import { PanelSkeleton, QueryState } from "@/components/shared/QueryState";
import { RelativeTime } from "@/components/shared/RelativeTime";
import { SearchInput } from "@/components/shared/SearchInput";
import { SeverityBadge } from "@/components/shared/SeverityBadge";
import { AlertStatusBadge } from "@/components/shared/StatusBadge";
import { StatStrip } from "@/components/shared/StatStrip";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useApp } from "@/hooks/use-app";
import { ALERT_TYPE_LABEL, acknowledgeAlert, escalateAlert, listAlerts, resolveAlert } from "@/lib/api";
import { compact, numParam, strParam } from "@/lib/search-params";
import { cn } from "@/lib/utils";
import type { Alert, AlertType } from "@/types";

interface AlertsSearch {
  q?: string;
  severity?: string;
  type?: string;
  status?: string;
  range?: string;
  page?: number;
}

export const Route = createFileRoute("/_authenticated/alerts")({
  validateSearch: (search: Record<string, unknown>): AlertsSearch =>
    compact({
      q: strParam(search, "q"),
      severity: strParam(search, "severity"),
      type: strParam(search, "type"),
      status: strParam(search, "status"),
      range: strParam(search, "range"),
      page: numParam(search, "page"),
    }),
  head: () => ({
    meta: [
      { title: "Alerts · ColdChain Guardian" },
      { name: "description", content: "Review and resolve issues affecting your cold-chain shipments." },
      { property: "og:title", content: "Alerts · ColdChain Guardian" },
      { property: "og:description", content: "Review and resolve issues affecting your cold-chain shipments." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AlertsPage,
});

const PAGE_SIZE = 10;
const RANGES = [
  { value: "any", label: "Any time", hours: 0 },
  { value: "24h", label: "Last 24 hours", hours: 24 },
  { value: "7d", label: "Last 7 days", hours: 168 },
  { value: "30d", label: "Last 30 days", hours: 720 },
];
const STATUS_OPTIONS = [
  { value: "active", label: "Needs action" },
  { value: "open", label: "Unresolved" },
  { value: "acknowledged", label: "Acknowledged" },
  { value: "resolved", label: "Resolved" },
  { value: "all", label: "All statuses" },
];

function matchesStatus(alert: Alert, status: string): boolean {
  if (status === "all") return true;
  if (status === "active") return alert.status !== "resolved";
  return alert.status === status;
}

function AlertsPage() {
  const { can, hubId } = useApp();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const [toResolve, setToResolve] = useState<Alert | null>(null);

  const setSearch = useCallback(
    (patch: { [K in keyof AlertsSearch]?: AlertsSearch[K] | undefined }) =>
      void navigate({ to: ".", search: (prev) => compact({ ...prev, ...patch, ...("page" in patch ? {} : { page: undefined }) }), replace: true }),
    [navigate],
  );
  const onSearchText = useCallback((value: string) => setSearch({ q: value }), [setSearch]);

  const range = RANGES.find((option) => option.value === search.range) ?? RANGES[0];
  const status = STATUS_OPTIONS.some((option) => option.value === search.status) ? (search.status ?? "active") : "active";
  const page = search.page ?? 1;
  const hours = range?.hours ?? 0;
  // Rounded to the hour so the list is not re-read on every render.
  const since = hours > 0 ? new Date(Math.floor(Date.now() / 3_600_000) * 3_600_000 - hours * 3_600_000).toISOString() : undefined;

  const query = useQuery({
    queryKey: ["alerts", "list", hubId ?? "all", since ?? "any"],
    queryFn: () => listAlerts({ hubId, since }),
  });

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["alerts"] }),
      queryClient.invalidateQueries({ queryKey: ["notifications"] }),
    ]);
  const acknowledge = useMutation({
    mutationFn: (alert: Alert) => acknowledgeAlert(alert.id),
    onSuccess: async (_, alert) => {
      await refresh();
      toast.success(`Alert acknowledged for ${alert.shipmentId}`);
    },
    onError: () => toast.error("The alert could not be acknowledged. Try again."),
  });
  const resolve = useMutation({
    mutationFn: (alert: Alert) => resolveAlert(alert.id),
    onSuccess: async (_, alert) => {
      await refresh();
      toast.success(`Alert resolved for ${alert.shipmentId}`);
    },
    onError: () => toast.error("The alert could not be resolved. Try again."),
  });
  const escalate = useMutation({
    mutationFn: (alert: Alert) => escalateAlert(alert.id),
    onSuccess: async (_, alert) => {
      await refresh();
      toast.success(`Alert for ${alert.shipmentId} escalated to critical`);
    },
    onError: () => toast.error("The alert could not be escalated. Try again."),
  });
  const busy = acknowledge.isPending || resolve.isPending || escalate.isPending;

  const all = query.data ?? [];
  const unresolved = all.filter((alert) => alert.status !== "resolved");
  const term = (search.q ?? "").trim().toLowerCase();
  const filtered = all.filter(
    (alert) =>
      matchesStatus(alert, status) &&
      (!search.severity || alert.severity === search.severity) &&
      (!search.type || alert.type === search.type) &&
      (!term ||
        [alert.shipmentId, alert.product, alert.message, ALERT_TYPE_LABEL[alert.type]].some((field) =>
          field.toLowerCase().includes(term),
        )),
  );
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const rows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const anyFilter = !!term || !!search.severity || !!search.type || status !== "active";
  const clearFilters = () => setSearch({ q: undefined, severity: undefined, type: undefined, status: undefined });

  const actions = (alert: Alert) => (
    <div className="flex items-center justify-end gap-1">
      <Link
        to="/shipments"
        search={{ id: alert.shipmentId }}
        className="rounded-sm px-1.5 text-sm font-semibold text-primary hover:underline"
      >
        View
      </Link>
      {can.acknowledgeAlerts && alert.status === "open" ? (
        <Button variant="ghost" size="sm" className="text-sm" disabled={busy} onClick={() => acknowledge.mutate(alert)}>
          Acknowledge
        </Button>
      ) : null}
      {can.resolveAlerts && alert.status === "acknowledged" ? (
        <Button variant="ghost" size="sm" className="text-sm" disabled={busy} onClick={() => setToResolve(alert)}>
          Resolve
        </Button>
      ) : null}
      {can.resolveAlerts && alert.status !== "resolved" ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label={`More actions for the ${alert.shipmentId} alert`}>
              <Ellipsis />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem className="cursor-pointer" onSelect={() => setToResolve(alert)}>
              Resolve
            </DropdownMenuItem>
            <DropdownMenuItem
              className="cursor-pointer"
              disabled={alert.escalated}
              onSelect={() => escalate.mutate(alert)}
            >
              {alert.escalated ? "Already escalated" : "Escalate"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </div>
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Alerts"
        description="Review and resolve issues affecting your cold-chain shipments."
        actions={
          <Select value={range?.value ?? "any"} onValueChange={(value) => setSearch({ range: value === "any" ? undefined : value })}>
            <SelectTrigger aria-label="Period" className="h-11 w-[180px] rounded-lg bg-card text-[15px] font-medium">
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="end">
              {RANGES.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />

      {query.isPending ? (
        <Skeleton className="h-[84px] w-full rounded-xl" />
      ) : (
        <StatStrip
          label="Alert summary"
          items={[
            { label: "Critical", value: unresolved.filter((a) => a.severity === "critical").length, icon: TriangleAlert, tone: "critical", emphasise: true },
            { label: "Warning", value: unresolved.filter((a) => a.severity === "warning").length, icon: TriangleAlert, tone: "warning", emphasise: true },
            { label: "Unresolved", value: unresolved.filter((a) => a.status === "open").length, icon: CircleAlert },
            { label: "Acknowledged", value: unresolved.filter((a) => a.status === "acknowledged").length, icon: CircleCheck },
          ]}
        />
      )}

      <section aria-labelledby="alerts-title" className="panel overflow-hidden">
        <div className="space-y-4 p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="alerts-title" className="text-[22px] font-bold tracking-tight">
              Action required
            </h2>
            <p className="tabular text-muted-foreground">
              {unresolved.length} unresolved {unresolved.length === 1 ? "alert" : "alerts"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <SearchInput
              value={search.q ?? ""}
              onChange={onSearchText}
              label="Search alerts"
              placeholder="Search by shipment ID, product or alert"
              className="min-w-[220px] flex-1"
            />
            <FilterSelect
              label="Severity"
              value={search.severity ?? ""}
              onChange={(value) => setSearch({ severity: value })}
              options={[
                { value: "critical", label: "Critical" },
                { value: "warning", label: "Warning" },
              ]}
              allLabel="Any severity"
              className="w-[calc(50%-0.375rem)] sm:w-[150px]"
            />
            <FilterSelect
              label="Alert type"
              value={search.type ?? ""}
              onChange={(value) => setSearch({ type: value })}
              options={(Object.keys(ALERT_TYPE_LABEL) as AlertType[]).map((type) => ({ value: type, label: ALERT_TYPE_LABEL[type] }))}
              allLabel="Any alert type"
              className="w-[calc(50%-0.375rem)] sm:w-[190px]"
            />
            <Select value={status} onValueChange={(value) => setSearch({ status: value === "active" ? undefined : value })}>
              <SelectTrigger aria-label="Status" className="h-10 w-full rounded-lg bg-card sm:w-[160px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {anyFilter ? (
              <button type="button" onClick={clearFilters} className="cursor-pointer rounded-sm text-sm font-semibold text-primary hover:underline">
                Clear filters
              </button>
            ) : null}
          </div>
        </div>

        <QueryState query={query} loading={<PanelSkeleton rows={6} />} errorTitle="Alerts could not be loaded">
          {() =>
            rows.length === 0 ? (
              <EmptyState
                icon={CircleCheck}
                title={anyFilter ? "No alerts match these filters" : "No alerts need action"}
                description={anyFilter ? "Try a different severity, type or status." : "Every shipment and sensor is operating normally."}
                action={
                  anyFilter ? (
                    <Button variant="outline" onClick={clearFilters}>
                      Clear filters
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <>
                <div className="hidden overflow-x-auto lg:block">
                  <table className="w-full min-w-[1080px] text-left">
                    <thead>
                      <tr className="border-y text-[13px] text-muted-foreground">
                        <th scope="col" className="py-3 pl-5 pr-3 font-semibold">Severity</th>
                        <th scope="col" className="py-3 pr-3 font-semibold">Alert type</th>
                        <th scope="col" className="py-3 pr-3 font-semibold">Shipment &amp; product</th>
                        <th scope="col" className="py-3 pr-3 font-semibold">Problem</th>
                        <th scope="col" className="py-3 pr-3 font-semibold">Current value</th>
                        <th scope="col" className="py-3 pr-3 font-semibold">Allowed</th>
                        <th scope="col" className="py-3 pr-3 font-semibold">Time</th>
                        <th scope="col" className="py-3 pr-3 font-semibold">Status</th>
                        <th scope="col" className="py-3 pr-5 text-right font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((alert) => (
                        <tr
                          key={alert.id}
                          className={cn(
                            "border-b align-middle last:border-b-0",
                            alert.status !== "resolved" && (alert.severity === "critical" ? "bg-critical-soft/50" : "bg-warning-soft/45"),
                          )}
                        >
                          <td className="py-3 pl-5 pr-3">
                            <SeverityBadge severity={alert.severity} />
                          </td>
                          <td className="max-w-[130px] py-3 pr-3">
                            {ALERT_TYPE_LABEL[alert.type]}
                            {alert.escalated ? <span className="block text-xs font-semibold text-critical">Escalated</span> : null}
                          </td>
                          <td className="py-3 pr-3">
                            <Link to="/shipments" search={{ id: alert.shipmentId }} className="tabular rounded-sm font-bold text-primary hover:underline">
                              {alert.shipmentId}
                            </Link>
                            <span className="block text-[13px] text-muted-foreground">{alert.product}</span>
                          </td>
                          <td className="max-w-[200px] py-3 pr-3">{alert.message}</td>
                          <td
                            className={cn(
                              "tabular max-w-[130px] py-3 pr-3 font-bold",
                              alert.status === "resolved" ? "text-foreground" : alert.severity === "critical" ? "text-critical" : "text-warning",
                            )}
                          >
                            {alert.currentValue}
                          </td>
                          <td className="tabular max-w-[140px] py-3 pr-3">{alert.allowedValue}</td>
                          <td className="whitespace-nowrap py-3 pr-3">
                            <RelativeTime iso={alert.createdAt} />
                          </td>
                          <td className="py-3 pr-3">
                            <AlertStatusBadge status={alert.status} />
                          </td>
                          <td className="py-3 pr-4">{actions(alert)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <ul className="divide-y border-t lg:hidden">
                  {rows.map((alert) => (
                    <li
                      key={alert.id}
                      className={cn(
                        "space-y-2 px-4 py-4",
                        alert.status !== "resolved" && (alert.severity === "critical" ? "bg-critical-soft/50" : "bg-warning-soft/45"),
                      )}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <SeverityBadge severity={alert.severity} />
                        <AlertStatusBadge status={alert.status} />
                        <RelativeTime iso={alert.createdAt} className="ml-auto text-sm text-muted-foreground" />
                      </div>
                      <p>
                        <span className="tabular font-bold text-primary">{alert.shipmentId}</span>
                        <span className="text-muted-foreground"> · {alert.product}</span>
                      </p>
                      <p className="font-medium">{alert.message}</p>
                      <p className="text-sm text-muted-foreground">
                        Now <span className="tabular font-semibold text-foreground">{alert.currentValue}</span> · allowed{" "}
                        <span className="tabular">{alert.allowedValue}</span>
                      </p>
                      <div className="-ml-1.5 flex justify-start">{actions(alert)}</div>
                    </li>
                  ))}
                </ul>

                <Pager page={current} pageSize={PAGE_SIZE} total={filtered.length} noun="alerts" onPage={(next) => setSearch({ page: next === 1 ? undefined : next })} />
              </>
            )
          }
        </QueryState>
      </section>

      <ConfirmDialog
        open={toResolve !== null}
        onOpenChange={(open) => !open && setToResolve(null)}
        title="Resolve this alert?"
        description={
          toResolve
            ? `Confirm that "${toResolve.message}" on ${toResolve.shipmentId} has been dealt with. The team is notified.`
            : ""
        }
        confirmLabel="Resolve alert"
        onConfirm={() => {
          if (toResolve) resolve.mutate(toResolve);
        }}
      />
    </div>
  );
}
