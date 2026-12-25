import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { HealthBadge } from "@/components/shared/StatusBadge";
import { searchShipments } from "@/lib/api";

/** Finds a shipment by tracking ID, product or city. Press "/" anywhere to focus it. */
export function GlobalSearch() {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [term, setTerm] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  // Wait for a pause in typing before asking the database.
  useEffect(() => {
    const timer = window.setTimeout(() => setTerm(query.trim()), 220);
    return () => window.clearTimeout(timer);
  }, [query]);

  const { data: results = [], isFetching } = useQuery({
    queryKey: ["shipment-search", term],
    queryFn: () => searchShipments(term),
    enabled: term.length >= 2,
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable === true;
      if (event.key === "/" && !typing) {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const goTo = (id: string) => {
    setOpen(false);
    setQuery("");
    inputRef.current?.blur();
    void navigate({ to: "/shipments", search: { id } });
  };

  const showPanel = open && term.length >= 2 && term === query.trim();

  return (
    <div className="relative w-full max-w-[860px]">
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground"
      />
      <input
        ref={inputRef}
        type="search"
        role="combobox"
        aria-label="Search shipments"
        aria-expanded={showPanel}
        aria-controls="global-search-results"
        aria-autocomplete="list"
        placeholder="Search shipment, product or city"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setActiveIndex(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setOpen(false);
            inputRef.current?.blur();
          } else if (event.key === "ArrowDown") {
            event.preventDefault();
            setActiveIndex((i) => Math.min(i + 1, Math.max(results.length - 1, 0)));
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setActiveIndex((i) => Math.max(i - 1, 0));
          } else if (event.key === "Enter") {
            const match = results[activeIndex];
            if (match) goTo(match.id);
          }
        }}
        className="h-11 w-full rounded-lg border border-input bg-card pl-11 pr-4 text-[15px] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring/20"
      />

      {showPanel ? (
        <div
          id="global-search-results"
          role="listbox"
          aria-label="Matching shipments"
          className="absolute left-0 right-0 top-full z-40 mt-1.5 overflow-hidden rounded-lg border bg-popover py-1.5 shadow-overlay"
        >
          {results.length === 0 ? (
            <p className="px-4 py-3 text-muted-foreground">
              {isFetching ? "Searching…" : `No shipments match “${term}”.`}
            </p>
          ) : (
            results.map((shipment, index) => (
              <div
                key={shipment.id}
                role="option"
                aria-selected={index === activeIndex}
                // onMouseDown runs before the input's blur closes the panel.
                onMouseDown={(event) => {
                  event.preventDefault();
                  goTo(shipment.id);
                }}
                onMouseEnter={() => setActiveIndex(index)}
                className="grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-2 aria-selected:bg-accent"
              >
                <div className="min-w-0">
                  <p className="tabular truncate font-semibold text-primary">{shipment.id}</p>
                  <p className="truncate text-[13px] text-muted-foreground">
                    {shipment.product} · {shipment.origin} to {shipment.destination}
                  </p>
                </div>
                <HealthBadge health={shipment.health} />
              </div>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}
