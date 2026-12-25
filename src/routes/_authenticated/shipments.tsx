import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowRight, MapPin, Plus, SlidersHorizontal, Truck } from "lucide-react";
import { useCallback, useState } from "react";

import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { FilterSelect } from "@/components/shared/FilterSelect";
import { Pager } from "@/components/shared/Pager";
import { PanelSkeleton } from "@/components/shared/QueryState";
import { RelativeTime } from "@/components/shared/RelativeTime";
import { SearchInput } from "@/components/shared/SearchInput";
import { HealthBadge, SensorStateBadge } from "@/components/shared/StatusBadge";
import { CreateShipmentDialog } from "@/components/shipments/CreateShipmentDialog";
import { TrackingPanel } from "@/components/shipments/TrackingPanel";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useApp } from "@/hooks/use-app";
import {
  CATEGORIES,
  CITIES,
  SHIPMENT_TABS,
  getSensors,
  getShipment,
  listShipments,
  type ShipmentTab,
} from "@/lib/api";
import { classifyTemperature, formatEta, formatRange, formatTemperature } from "@/lib/formatters";
import { compact, numParam, strParam } from "@/lib/search-params";
import { cn } from "@/lib/utils";
import type { Shipment } from "@/types";

interface ShipmentsSearch {
  id?: string;
  q?: string;
  tab?: string;
  category?: string;
  origin?: string;
  destination?: string;
  date?: string;
  page?: number;
}

export const Route = createFileRoute("/_authenticated/shipments")({
  validateSearch: (search: Record<string, unknown>): ShipmentsSearch =>
    compact({
      id: strParam(search, "id"),
      q: strParam(search, "q"),
      tab: strParam(search, "tab"),
      category: strParam(search, "category"),
      origin: strParam(search, "origin"),
      destination: strParam(search, "destination"),
      date: strParam(search, "date"),
      page: numParam(search, "page"),
    }),
  head: () => ({
    meta: [
      { title: "Shipments · ColdChain Guardian" },
      { name: "description", content: "Track every cold-chain shipment from origin to destination." },
      { property: "og:title", content: "Shipments · ColdChain Guardian" },
      { property: "og:description", content: "Track every cold-chain shipment from origin to destination." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ShipmentsPage,
});

const PAGE_SIZE = 10;
const DATE_OPTIONS = [
  { value: "today", label: "Created today" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
];

function sinceFor(date: string | undefined): string | undefined {
  if (date === "today") {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return start.toISOString();
  }
  const days = date === "7d" ? 7 : date === "30d" ? 30 : 0;
  if (days === 0) return undefined;
  // Rounded to the hour so the list is not re-read on every render.
  const hour = Math.floor(Date.now() / 3_600_000) * 3_600_000;
  return new Date(hour - days * 86_400_000).toISOString();
}

function temperatureTone(shipment: Shipment): string {
  if (shipment.currentTemperature === null) return "text-muted-foreground";
  const status = classifyTemperature(shipment.currentTemperature, shipment.range);
  return status === "critical" ? "text-critical" : status === "warning" ? "text-warning" : "text-success";
}

function ShipmentsPage() {
  const { can, hubId, org } = useApp();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [createOpen, setCreateOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const setSearch = useCallback(
    (patch: { [K in keyof ShipmentsSearch]?: ShipmentsSearch[K] | undefined }) =>
      void navigate({ to: ".", search: (prev) => compact({ ...prev, ...patch }), replace: true }),
    [navigate],
  );
  /** Changing a filter returns to the first page. */
  const setFilter = useCallback(
    (patch: { [K in keyof ShipmentsSearch]?: ShipmentsSearch[K] | undefined }) => setSearch({ ...patch, page: undefined }),
    [setSearch],
  );
  const onSearchText = useCallback((value: string) => setFilter({ q: value }), [setFilter]);

  const tab: ShipmentTab = SHIPMENT_TABS.find((option) => option.value === search.tab)?.value ?? "all";
  const page = search.page ?? 1;
  const since = sinceFor(search.date);

  const listQuery = useQuery({
    queryKey: ["shipments", "list", hubId ?? "all", tab, search.q ?? "", search.category ?? "", search.origin ?? "", search.destination ?? "", since ?? "", page],
    queryFn: () =>
      listShipments({
        hubId,
        tab,
        search: search.q,
        category: search.category,
        origin: search.origin,
        destination: search.destination,
        since,
        page,
        pageSize: PAGE_SIZE,
      }),
    placeholderData: (previous) => previous,
  });
  const sensorsQuery = useQuery({
    queryKey: ["sensors", org.sensorConfig.batteryWarning],
    queryFn: () => getSensors(org.sensorConfig.batteryWarning),
  });
  const sensorState = new Map((sensorsQuery.data ?? []).map((sensor) => [sensor.id, sensor.state]));

  const rows = listQuery.data?.rows ?? [];
  const total = listQuery.data?.total ?? 0;
  const selectedId = search.id ?? rows[0]?.id;
  const inList = rows.find((row) => row.id === selectedId);

  const selectedQuery = useQuery({
    queryKey: ["shipment", selectedId],
    queryFn: () => getShipment(selectedId ?? ""),
    enabled: selectedId !== undefined,
    ...(inList ? { placeholderData: inList } : {}),
  });
  const selected = selectedQuery.data ?? inList;

  const filterCount = [search.category, search.origin, search.destination, search.date].filter(Boolean).length;
  const anyFilter = filterCount > 0 || !!search.q || tab !== "all";
  const clearFilters = () =>
    setSearch({ q: undefined, tab: undefined, category: undefined, origin: undefined, destination: undefined, date: undefined, page: undefined });

  const select = (id: string) => {
    setSearch({ id });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cityOptions = CITIES.map((city) => ({ value: city, label: city }));
  const filterControls = (
    <>
      <FilterSelect
        label="Product"
        value={search.category ?? ""}
        onChange={(value) => setFilter({ category: value })}
        options={CATEGORIES.map((category) => ({ value: category, label: category }))}
        allLabel="All products"
        className="w-full md:w-[150px]"
      />
      <FilterSelect
        label="Source"
        value={search.origin ?? ""}
        onChange={(value) => setFilter({ origin: value })}
        options={cityOptions}
        allLabel="Any source"
        className="w-full md:w-[150px]"
      />
      <FilterSelect
        label="Destination"
        value={search.destination ?? ""}
        onChange={(value) => setFilter({ destination: value })}
        options={cityOptions}
        allLabel="Any destination"
        className="w-full md:w-[170px]"
      />
      <FilterSelect
        label="Date"
        value={search.date ?? ""}
        onChange={(value) => setFilter({ date: value })}
        options={DATE_OPTIONS}
        allLabel="Any date"
        className="w-full md:w-[150px]"
      />
    </>
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Shipments"
        description="Track every cold-chain shipment from origin to destination."
        actions={
          can.createShipment ? (
            <Button onClick={() => setCreateOpen(true)} className="h-11 rounded-lg px-5 text-[15px] font-semibold hover:bg-primary-hover">
              <Plus aria-hidden="true" />
              Create shipment
            </Button>
          ) : null
        }
      />

      {selected ? (
        <TrackingPanel key={selected.id} shipment={selected} onDeleted={() => setSearch({ id: undefined })} />
      ) : selectedQuery.isError ? (
        <ErrorState title="This shipment could not be loaded" onRetry={() => void selectedQuery.refetch()} />
      ) : search.id && selectedQuery.data === null ? (
        <div className="panel">
          <EmptyState
            icon={Truck}
            title={`Shipment ${search.id} was not found`}
            description="It may have been deleted, or it is not assigned to you."
            action={
              <Button variant="outline" onClick={() => setSearch({ id: undefined })}>
                Show the latest shipment
              </Button>
            }
          />
        </div>
      ) : listQuery.isPending || selectedQuery.isLoading ? (
        <Skeleton className="h-[300px] w-full rounded-xl" />
      ) : null}

      <div>
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h2 className="text-[22px] font-bold tracking-tight">All shipments</h2>
          <p className="tabular text-muted-foreground">
            {listQuery.data ? `${total} ${total === 1 ? "shipment" : "shipments"}` : "Loading…"}
          </p>
        </div>

        <div role="tablist" aria-label="Shipment status" className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {SHIPMENT_TABS.map((option) => (
            <button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={tab === option.value}
              onClick={() => setFilter({ tab: option.value === "all" ? undefined : option.value })}
              className={cn(
                "h-9 shrink-0 cursor-pointer rounded-lg border px-4 text-sm font-medium transition-colors",
                tab === option.value
                  ? "border-primary/30 bg-primary-soft font-semibold text-primary"
                  : "bg-card text-foreground hover:bg-accent",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <SearchInput
            value={search.q ?? ""}
            onChange={onSearchText}
            label="Search shipments in the list"
            placeholder="Search by shipment ID, product or route"
            className="min-w-[220px] flex-1"
          />
          <div className="hidden items-center gap-3 md:flex">{filterControls}</div>
          <Button variant="outline" className="h-10 rounded-lg md:hidden" onClick={() => setFiltersOpen(true)}>
            <SlidersHorizontal aria-hidden="true" />
            Filters{filterCount > 0 ? ` (${filterCount})` : ""}
          </Button>
          {anyFilter ? (
            <button type="button" onClick={clearFilters} className="cursor-pointer rounded-sm text-sm font-semibold text-primary hover:underline">
              Clear filters
            </button>
          ) : null}
        </div>
      </div>

      {listQuery.isError ? (
        <ErrorState title="Shipments could not be loaded" onRetry={() => void listQuery.refetch()} />
      ) : listQuery.data === undefined ? (
        <PanelSkeleton rows={6} />
      ) : rows.length === 0 ? (
        <div className="panel">
          <EmptyState
            icon={Truck}
            title={anyFilter ? "No shipments match these filters" : "No shipments yet"}
            description={
              anyFilter
                ? "Try a different status, route or search term."
                : can.createShipment
                  ? "Create the first shipment to start tracking it."
                  : "Shipments assigned to you will appear here."
            }
            action={
              anyFilter ? (
                <Button variant="outline" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <section aria-label="Shipment list" className={cn("panel overflow-hidden", listQuery.isPlaceholderData && "opacity-60")}>
          {/* Table from tablet up */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[1040px] text-left">
              <thead>
                <tr className="border-b text-sm text-muted-foreground">
                  <th scope="col" className="py-3 pl-5 pr-4 font-semibold">Shipment</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">Product</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">Route</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">Temperature</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">Safe range</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">Sensor</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">Last update</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">ETA</th>
                  <th scope="col" className="py-3 pr-5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((shipment) => {
                  const isSelected = shipment.id === selectedId;
                  const state = shipment.status === "delivered" ? undefined : sensorState.get(shipment.sensorId ?? "");
                  return (
                    <tr
                      key={shipment.id}
                      onClick={() => select(shipment.id)}
                      aria-selected={isSelected}
                      className={cn(
                        "row-h cursor-pointer border-b last:border-b-0 hover:bg-accent/60",
                        isSelected && "bg-primary-soft/60 shadow-[inset_3px_0_0_var(--primary)]",
                      )}
                    >
                      <td className="pl-5 pr-4">
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            select(shipment.id);
                          }}
                          className="tabular cursor-pointer rounded-sm text-[15px] font-bold text-primary hover:underline"
                        >
                          {shipment.id}
                        </button>
                      </td>
                      <td className="pr-4">{shipment.product}</td>
                      <td className="pr-4">
                        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                          <MapPin aria-hidden="true" className="size-4 text-muted-foreground" />
                          {shipment.origin}
                          <ArrowRight aria-hidden="true" className="size-3.5 text-muted-foreground" />
                          <span className="sr-only">to</span>
                          {shipment.destination}
                        </span>
                      </td>
                      <td className={cn("tabular whitespace-nowrap pr-4 text-[15px] font-bold", temperatureTone(shipment))}>
                        {formatTemperature(shipment.currentTemperature)}
                      </td>
                      <td className="tabular whitespace-nowrap pr-4">{formatRange(shipment.range)}</td>
                      <td className="pr-4">
                        {state ? (
                          <SensorStateBadge state={state} />
                        ) : (
                          <span className="tabular text-muted-foreground">{shipment.sensorId ?? "—"}</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap pr-4">
                        <RelativeTime iso={shipment.lastReadingAt} />
                      </td>
                      <td className="tabular whitespace-nowrap pr-4">
                        {shipment.status === "delivered" ? "—" : formatEta(shipment.eta, Date.now())}
                      </td>
                      <td className="pr-5">
                        <HealthBadge health={shipment.health} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Cards on phones */}
          <ul className="divide-y md:hidden">
            {rows.map((shipment) => (
              <li key={shipment.id}>
                <button
                  type="button"
                  onClick={() => select(shipment.id)}
                  aria-current={shipment.id === selectedId}
                  className={cn(
                    "grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 px-4 py-3.5 text-left",
                    shipment.id === selectedId && "bg-primary-soft/60 shadow-[inset_3px_0_0_var(--primary)]",
                  )}
                >
                  <span className="tabular text-[15px] font-bold text-primary">{shipment.id}</span>
                  <HealthBadge health={shipment.health} />
                  <span className="min-w-0 truncate">{shipment.product}</span>
                  <span className={cn("tabular text-right font-bold", temperatureTone(shipment))}>
                    {formatTemperature(shipment.currentTemperature)}
                  </span>
                  <span className="col-span-2 truncate text-sm text-muted-foreground">
                    {shipment.origin} → {shipment.destination} · safe range {formatRange(shipment.range)}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <Pager page={page} pageSize={PAGE_SIZE} total={total} noun="shipments" onPage={(next) => setSearch({ page: next === 1 ? undefined : next })} />
        </section>
      )}

      <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
        <SheetContent side="bottom" className="rounded-t-xl">
          <SheetHeader>
            <SheetTitle>Filters</SheetTitle>
            <SheetDescription>Narrow the shipment list.</SheetDescription>
          </SheetHeader>
          <div className="grid gap-3 px-4 pb-2">{filterControls}</div>
          <div className="flex gap-3 p-4">
            <Button variant="outline" className="flex-1" onClick={clearFilters}>
              Clear
            </Button>
            <Button className="flex-1" onClick={() => setFiltersOpen(false)}>
              Show {total} shipments
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      <CreateShipmentDialog open={createOpen} onOpenChange={setCreateOpen} onCreated={(id) => setSearch({ id, page: undefined })} />
    </div>
  );
}
