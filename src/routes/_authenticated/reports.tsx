import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { BarChart3, CircleCheck, Clock, Download, TriangleAlert, Truck } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";

import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { FilterSelect } from "@/components/shared/FilterSelect";
import { PageSkeleton } from "@/components/shared/LoadingSkeleton";
import { Pager } from "@/components/shared/Pager";
import { Pill } from "@/components/shared/StatusBadge";
import { StatStrip } from "@/components/shared/StatStrip";
import { Unauthorized } from "@/components/shared/Unauthorized";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useApp } from "@/hooks/use-app";
import { CATEGORIES, getShipmentsForReport } from "@/lib/api";
import { exportReportCsv, exportReportPdf, preloadPdf } from "@/lib/export";
import { formatPercent, formatShortDate } from "@/lib/formatters";
import { buildReport, deliveryStatusOf, type ReportGroup } from "@/lib/reports";
import { compact, numParam, strParam } from "@/lib/search-params";
import { cn } from "@/lib/utils";

interface ReportsSearch {
  range?: string;
  category?: string;
  route?: string;
  hub?: string;
  page?: number;
}

export const Route = createFileRoute("/_authenticated/reports")({
  validateSearch: (search: Record<string, unknown>): ReportsSearch =>
    compact({
      range: strParam(search, "range"),
      category: strParam(search, "category"),
      route: strParam(search, "route"),
      hub: strParam(search, "hub"),
      page: numParam(search, "page"),
    }),
  head: () => ({
    meta: [
      { title: "Reports · ColdChain Guardian" },
      { name: "description", content: "Analyse historical shipment performance and cold-chain compliance." },
      { property: "og:title", content: "Reports · ColdChain Guardian" },
      { property: "og:description", content: "Analyse historical shipment performance and cold-chain compliance." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ReportsPage,
});

const PAGE_SIZE = 10;
const TARGET = 95;
const RANGES = [
  { value: "7d", label: "Last 7 days", days: 7, buckets: 7 },
  { value: "30d", label: "Last 30 days", days: 30, buckets: 4 },
  { value: "90d", label: "Last 90 days", days: 90, buckets: 6 },
];

function BarList({ title, groups }: { title: string; groups: ReportGroup[] }) {
  return (
    <section className="panel min-w-0 p-5">
      <h2 className="text-lg font-bold">{title}</h2>
      {groups.length === 0 ? (
        <p className="mt-3 text-muted-foreground">No shipments in this period.</p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {groups.slice(0, 6).map((group) => (
            <li key={group.label} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] items-center gap-4">
              <span className="truncate" title={`${group.shipments} shipments`}>
                {group.label}
              </span>
              <span className="h-2 rounded-full bg-border" role="img" aria-label={`${formatPercent(group.compliance)} compliance`}>
                <span
                  className={cn("block h-full rounded-full", group.compliance >= TARGET ? "bg-success" : "bg-warning")}
                  // The bar starts at 80% so differences between high figures stay visible.
                  style={{ width: `${Math.max(4, Math.min(100, (group.compliance - 80) * 5))}%` }}
                />
              </span>
              <span className="tabular w-14 text-right font-medium">{formatPercent(group.compliance)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

interface TrendTooltipProps {
  active?: boolean;
  payload?: { payload?: { label: string; compliance: number; shipments: number } }[];
}

function TrendTooltip({ active, payload }: TrendTooltipProps) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-overlay">
      <p className="text-muted-foreground">From {point.label}</p>
      <p className="tabular mt-0.5 text-sm font-semibold">{formatPercent(point.compliance)}</p>
      <p className="tabular text-muted-foreground">{point.shipments} shipments</p>
    </div>
  );
}

function ReportsPage() {
  const { can, hubs, hubId } = useApp();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [exporting, setExporting] = useState(false);

  useEffect(() => preloadPdf(), []);

  const setSearch = useCallback(
    (patch: { [K in keyof ReportsSearch]?: ReportsSearch[K] | undefined }) =>
      void navigate({ to: ".", search: (prev) => compact({ ...prev, ...patch, ...("page" in patch ? {} : { page: undefined }) }), replace: true }),
    [navigate],
  );

  const range = RANGES.find((option) => option.value === search.range) ?? RANGES[1];
  const days = range?.days ?? 30;
  const buckets = range?.buckets ?? 4;
  // The hub filter starts from the hub chosen in the top bar.
  const hub = search.hub === "all" ? "" : (search.hub ?? hubId ?? "");
  const period = useMemo(() => {
    // Rounded to the hour so the report is not re-read on every render.
    const to = Math.floor(Date.now() / 3_600_000) * 3_600_000 + 3_600_000;
    return { from: to - days * 86_400_000, to, buckets };
  }, [days, buckets]);

  const query = useQuery({
    queryKey: ["shipments", "report", period.from, search.category ?? "", hub],
    queryFn: () =>
      getShipmentsForReport({
        since: new Date(period.from).toISOString(),
        category: search.category,
        hubId: hub || undefined,
      }),
    enabled: can.viewReports,
  });

  const allInPeriod = useMemo(() => query.data ?? [], [query.data]);
  const routes = useMemo(
    () => [...new Set(allInPeriod.map((s) => `${s.origin} → ${s.destination}`))].sort(),
    [allInPeriod],
  );
  const shipments = useMemo(
    () => (search.route ? allInPeriod.filter((s) => `${s.origin} → ${s.destination}` === search.route) : allInPeriod),
    [allInPeriod, search.route],
  );
  const summary = useMemo(() => buildReport(shipments, period), [shipments, period]);
  const trend = summary.trend
    .filter((point) => point.shipments > 0)
    .map((point) => ({ ...point, label: formatShortDate(new Date(point.start).toISOString()) }));

  if (!can.viewReports) return <Unauthorized what="Reports" />;

  const page = search.page ?? 1;
  const pages = Math.max(1, Math.ceil(shipments.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const rows = shipments.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const anyFilter = !!search.category || !!search.route || !!search.hub;
  const hubLabel = hubs.find((item) => item.id === hub)?.name ?? "All hubs";
  const filtersLabel = [search.category ?? "All products", search.route ?? "All routes", hubLabel].join(" · ");
  const stamp = new Date().toISOString().slice(0, 10);
  const outcomeTotal = Math.max(1, summary.onTime + summary.delayed + summary.atRisk);

  const onPdf = async () => {
    setExporting(true);
    try {
      await exportReportPdf({
        shipments,
        summary,
        periodLabel: range?.label ?? "Last 30 days",
        filters: filtersLabel,
        filename: `coldchain-report-${stamp}.pdf`,
      });
      toast.success("PDF report downloaded");
    } catch {
      toast.error("The PDF could not be created. Try again.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports"
        description="Analyse historical shipment performance and cold-chain compliance."
        actions={
          <>
            <Button
              variant="outline"
              className="h-11 rounded-lg bg-card px-4 text-[15px]"
              disabled={shipments.length === 0}
              onClick={() => {
                exportReportCsv(shipments, `coldchain-report-${stamp}.csv`);
                toast.success("CSV report downloaded");
              }}
            >
              <Download aria-hidden="true" />
              Export CSV
            </Button>
            <Button
              variant="outline"
              className="h-11 rounded-lg bg-card px-4 text-[15px]"
              disabled={shipments.length === 0 || exporting}
              onClick={() => void onPdf()}
            >
              <Download aria-hidden="true" />
              {exporting ? "Preparing…" : "Export PDF"}
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:flex lg:flex-wrap lg:items-center">
        <Select value={range?.value ?? "30d"} onValueChange={(value) => setSearch({ range: value === "30d" ? undefined : value })}>
          <SelectTrigger aria-label="Period" className="h-10 rounded-lg bg-card lg:w-[180px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {RANGES.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <FilterSelect
          label="Product"
          value={search.category ?? ""}
          onChange={(value) => setSearch({ category: value })}
          options={CATEGORIES.map((category) => ({ value: category, label: category }))}
          allLabel="All products"
          className="lg:w-[180px]"
        />
        <FilterSelect
          label="Route"
          value={search.route ?? ""}
          onChange={(value) => setSearch({ route: value })}
          options={routes.map((route) => ({ value: route, label: route }))}
          allLabel="All routes"
          className="lg:w-[230px]"
        />
        <FilterSelect
          label="Hub"
          value={hub}
          onChange={(value) => setSearch({ hub: value || (hubId ? "all" : undefined) })}
          options={hubs.map((item) => ({ value: item.id, label: item.name }))}
          allLabel="All hubs"
          className="lg:w-[190px]"
        />
        {anyFilter ? (
          <button
            type="button"
            onClick={() => setSearch({ category: undefined, route: undefined, hub: undefined })}
            className="cursor-pointer justify-self-start rounded-sm text-sm font-semibold text-primary hover:underline"
          >
            Clear filters
          </button>
        ) : null}
      </div>

      {query.isError ? (
        <ErrorState title="The report could not be loaded" onRetry={() => void query.refetch()} />
      ) : query.data === undefined ? (
        <PageSkeleton />
      ) : shipments.length === 0 ? (
        <div className="panel">
          <EmptyState
            icon={BarChart3}
            title="No shipments in this period"
            description="Choose a longer period or remove a filter to see performance."
          />
        </div>
      ) : (
        <>
          <StatStrip
            label="Report summary"
            items={[
              { label: "Temperature compliance", value: formatPercent(summary.compliance), icon: CircleCheck, tone: summary.compliance >= TARGET ? "success" : "warning", emphasise: true },
              { label: "Shipments monitored", value: summary.monitored, icon: Truck },
              { label: "Temperature excursions", value: summary.excursions, icon: TriangleAlert, tone: "critical", emphasise: true },
              { label: "Average excursion", value: `${summary.avgExcursionMinutes} min`, icon: Clock, tone: "warning", emphasise: true },
            ]}
          />

          <div className="grid gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <section className="panel min-w-0 p-5">
              <h2 className="text-lg font-bold">Temperature compliance</h2>
              <p className="text-sm text-muted-foreground">
                Average share of shipment time within the safe range, against the {TARGET}% target
              </p>
              <div className="mt-3 h-[220px]" role="img" aria-label="Compliance trend over the selected period">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trend} margin={{ top: 12, right: 16, bottom: 0, left: 0 }}>
                    <defs>
                      <linearGradient id="compliance-fill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.22} />
                        <stop offset="100%" stopColor="var(--primary)" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke="var(--border)" />
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={{ stroke: "var(--border)" }} tickMargin={8} />
                    <YAxis
                      domain={[(min: number) => Math.min(90, Math.floor(min - 1)), 100]}
                      tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
                      tickLine={false}
                      axisLine={false}
                      width={44}
                      unit="%"
                      allowDecimals={false}
                    />
                    <ReferenceLine y={TARGET} stroke="var(--success)" strokeDasharray="5 4" />
                    <Tooltip content={<TrendTooltip />} cursor={{ stroke: "var(--muted-foreground)", strokeOpacity: 0.4 }} isAnimationActive={false} />
                    <Area
                      type="monotone"
                      dataKey="compliance"
                      stroke="var(--primary)"
                      strokeWidth={2.25}
                      fill="url(#compliance-fill)"
                      dot={{ r: 4, fill: "var(--card)", stroke: "var(--primary)", strokeWidth: 2 }}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="panel min-w-0 p-5">
              <h2 className="text-lg font-bold">Shipment outcomes</h2>
              <dl className="mt-5 grid grid-cols-3 divide-x text-center">
                <div>
                  <dt className="text-sm text-muted-foreground">On time</dt>
                  <dd className="tabular text-[28px] font-bold text-success">{summary.onTime}</dd>
                </div>
                <div>
                  <dt className="text-sm text-muted-foreground">Delayed</dt>
                  <dd className="tabular text-[28px] font-bold text-warning">{summary.delayed}</dd>
                </div>
                <div>
                  <dt className="text-sm text-muted-foreground">At risk</dt>
                  <dd className="tabular text-[28px] font-bold text-critical">{summary.atRisk}</dd>
                </div>
              </dl>
              <div
                className="mt-5 flex h-3 overflow-hidden rounded-full bg-border"
                role="img"
                aria-label={`${summary.onTime} on time, ${summary.delayed} delayed, ${summary.atRisk} at risk`}
              >
                <span className="bg-success" style={{ width: `${(summary.onTime / outcomeTotal) * 100}%` }} />
                <span className="bg-warning" style={{ width: `${(summary.delayed / outcomeTotal) * 100}%` }} />
                <span className="bg-critical" style={{ width: `${(summary.atRisk / outcomeTotal) * 100}%` }} />
              </div>
              <p className="mt-4 text-sm text-muted-foreground">
                {formatPercent((summary.onTime / outcomeTotal) * 100)} of completed and at-risk shipments arrived on time.
              </p>
            </section>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <BarList title="Compliance by product" groups={summary.byProduct} />
            <BarList title="Compliance by route" groups={summary.byRoute} />
          </div>

          <section aria-labelledby="performance-title" className="panel overflow-hidden">
            <div className="px-5 pb-3 pt-5">
              <h2 id="performance-title" className="text-lg font-bold">
                Shipment performance
              </h2>
              <p className="text-sm text-muted-foreground">Every shipment dispatched in the selected period</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left">
                <thead>
                  <tr className="border-y text-[13px] text-muted-foreground">
                    <th scope="col" className="py-3 pl-5 pr-4 font-semibold">Shipment</th>
                    <th scope="col" className="py-3 pr-4 font-semibold">Product</th>
                    <th scope="col" className="py-3 pr-4 font-semibold">Route</th>
                    <th scope="col" className="py-3 pr-4 font-semibold">Compliance</th>
                    <th scope="col" className="py-3 pr-4 font-semibold">Excursions</th>
                    <th scope="col" className="py-3 pr-4 font-semibold">Average excursion</th>
                    <th scope="col" className="py-3 pr-5 font-semibold">Delivery status</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((shipment) => {
                    const status = deliveryStatusOf(shipment);
                    return (
                      <tr key={shipment.id} className="row-h border-b last:border-b-0">
                        <td className="pl-5 pr-4">
                          <Link to="/shipments" search={{ id: shipment.id }} className="tabular rounded-sm font-bold text-primary hover:underline">
                            {shipment.id}
                          </Link>
                        </td>
                        <td className="pr-4">{shipment.product}</td>
                        <td className="whitespace-nowrap pr-4">
                          {shipment.origin} → {shipment.destination}
                        </td>
                        <td className={cn("tabular pr-4 font-medium", shipment.compliance < TARGET && "text-warning")}>
                          {formatPercent(shipment.compliance)}
                        </td>
                        <td className="tabular pr-4">{shipment.excursions}</td>
                        <td className="tabular pr-4">
                          {shipment.excursions === 0 ? "—" : `${Math.round(shipment.excursionMinutes / shipment.excursions)} min`}
                        </td>
                        <td className="pr-5">
                          <Pill tone={status === "Delivered" ? "success" : status === "Delayed" ? "warning" : status === "Scheduled" ? "neutral" : "primary"}>
                            {status}
                          </Pill>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pager page={current} pageSize={PAGE_SIZE} total={shipments.length} noun="shipments" onPage={(next) => setSearch({ page: next === 1 ? undefined : next })} />
          </section>
        </>
      )}
    </div>
  );
}
