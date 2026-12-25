import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { Bell, CircleCheck, TriangleAlert, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { RelativeTime } from "@/components/shared/RelativeTime";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useApp } from "@/hooks/use-app";
import { clearNotifications, getNotifications, markNotificationsRead } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { AppNotification } from "@/types";

const TONE: Record<AppNotification["severity"], string> = {
  critical: "bg-critical-soft",
  warning: "bg-warning-soft",
  info: "bg-muted",
};
const ICON_TONE: Record<AppNotification["severity"], string> = {
  critical: "text-critical",
  warning: "text-warning",
  info: "text-success",
};

export function NotificationsMenu() {
  const { me, prefs } = useApp();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  const query = useQuery({ queryKey: ["notifications"], queryFn: getNotifications, refetchInterval: 60_000 });
  // Alert types switched off in Settings are left out of the list.
  const muted = new Set<string>([
    ...(prefs.alerts.criticalTemperature ? [] : ["critical_temperature"]),
    ...(prefs.alerts.sensorOffline ? [] : ["sensor_offline"]),
    ...(prefs.alerts.lowBattery ? [] : ["battery_low"]),
    ...(prefs.alerts.delayedShipment ? [] : ["shipment_delayed"]),
  ]);
  const items = (query.data ?? []).filter((item) => !muted.has(item.type));
  const unread = items.filter((item) => !item.read);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["notifications"] });
  const markRead = useMutation({
    mutationFn: (ids: string[]) => markNotificationsRead(me.userId, ids),
    onSuccess: refresh,
    onError: () => toast.error("Notifications could not be updated. Try again."),
  });
  const clear = useMutation({
    mutationFn: (ids: string[]) => clearNotifications(me.userId, ids),
    onSuccess: refresh,
    onError: () => toast.error("Notifications could not be cleared. Try again."),
  });

  const openItem = (item: AppNotification) => {
    if (!item.read) markRead.mutate([item.id]);
    setOpen(false);
    if (item.alertId && item.shipmentId && item.type !== "alert_resolved") {
      void navigate({ to: "/alerts", search: { q: item.shipmentId, status: "all" } });
    } else if (item.shipmentId) {
      void navigate({ to: "/shipments", search: { id: item.shipmentId } });
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon-lg"
          className="relative rounded-lg [&_svg]:size-[22px]"
          aria-label={`Notifications, ${unread.length} unread`}
        >
          <Bell className="size-[22px]" strokeWidth={1.75} />
          {unread.length > 0 ? (
            <span aria-hidden="true" className="absolute right-2 top-2 size-2.5 rounded-full bg-critical ring-2 ring-background" />
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(400px,calc(100vw-1.5rem))] p-0">
        <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-4">
          <p className="text-base font-bold">
            Notifications
            {unread.length > 0 ? (
              <span className="tabular ml-2 rounded-full bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary">
                {unread.length} unread
              </span>
            ) : null}
          </p>
          <button
            type="button"
            disabled={unread.length === 0 || markRead.isPending}
            onClick={() => markRead.mutate(unread.map((item) => item.id))}
            className="cursor-pointer rounded-sm text-sm font-medium text-primary hover:underline disabled:cursor-default disabled:text-muted-foreground disabled:no-underline"
          >
            Mark all as read
          </button>
        </div>

        {query.isError ? (
          <p className="px-4 py-8 text-center text-muted-foreground">Notifications could not be loaded.</p>
        ) : query.isPending ? (
          <p className="px-4 py-8 text-center text-muted-foreground">Loading…</p>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center px-4 py-8 text-center">
            <CircleCheck aria-hidden="true" className="size-6 text-success" />
            <p className="mt-2 font-semibold">You're all caught up</p>
            <p className="text-sm text-muted-foreground">New alerts and deliveries will appear here.</p>
          </div>
        ) : (
          <ul className="max-h-[420px] space-y-2 overflow-y-auto px-3 pb-3">
            {items.map((item) => (
              <li key={item.id} className={cn("relative rounded-lg", TONE[item.severity])}>
                <button
                  type="button"
                  onClick={() => openItem(item)}
                  className="grid w-full cursor-pointer grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-lg px-3 py-2.5 pr-9 text-left"
                >
                  {item.severity === "info" ? (
                    <CircleCheck aria-hidden="true" className={cn("mt-0.5 size-5", ICON_TONE[item.severity])} />
                  ) : (
                    <TriangleAlert aria-hidden="true" className={cn("mt-0.5 size-5", ICON_TONE[item.severity])} />
                  )}
                  <span className="min-w-0">
                    <span className="flex items-center gap-2">
                      <span className={cn("truncate text-sm", item.read ? "font-medium" : "font-bold")}>{item.title}</span>
                      {!item.read ? (
                        <span className="size-2 shrink-0 rounded-full bg-primary">
                          <span className="sr-only">Unread</span>
                        </span>
                      ) : null}
                    </span>
                    <span className="block text-[13px] text-foreground/80">{item.message}</span>
                    <RelativeTime iso={item.createdAt} className="text-xs text-muted-foreground" />
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={`Clear notification: ${item.title}`}
                  onClick={() => clear.mutate([item.id])}
                  className="absolute right-2 top-2 flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-card hover:text-foreground"
                >
                  <X aria-hidden="true" className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-center justify-between border-t px-4 py-2.5">
          <Link to="/alerts" onClick={() => setOpen(false)} className="rounded-sm text-sm font-semibold text-primary hover:underline">
            View all alerts
          </Link>
          <button
            type="button"
            disabled={items.length === 0 || clear.isPending}
            onClick={() => clear.mutate(items.map((item) => item.id))}
            className="cursor-pointer rounded-sm text-sm text-muted-foreground hover:text-foreground disabled:cursor-default disabled:opacity-50"
          >
            Clear all
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
