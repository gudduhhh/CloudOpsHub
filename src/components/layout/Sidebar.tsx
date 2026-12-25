import { Link } from "@tanstack/react-router";

import { HubSelect } from "@/components/layout/HubSelect";
import { Logo } from "@/components/layout/Logo";
import { NAV_ITEMS } from "@/components/layout/navigation";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { useApp } from "@/hooks/use-app";
import { ROLE_LABEL, navFor } from "@/lib/permissions";

interface SidebarContentProps {
  openAlerts: number;
  onNavigate?: () => void;
  /** The slide-over menu on phones also carries the hub selector. */
  showHub?: boolean;
}

/** Shared by the fixed desktop sidebar and the mobile slide-over. */
export function SidebarContent({ openAlerts, onNavigate, showHub = false }: SidebarContentProps) {
  const { me, role } = useApp();
  const allowed = navFor(role);

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex h-[76px] shrink-0 items-center px-6">
        <Link to="/dashboard" {...(onNavigate ? { onClick: onNavigate } : {})} className="rounded-md">
          <Logo />
        </Link>
      </div>

      {showHub ? (
        <div className="px-4 pb-3">
          <HubSelect className="w-full" />
        </div>
      ) : null}

      <nav aria-label="Main" className="flex-1 overflow-y-auto px-4 py-3">
        <ul className="space-y-1.5">
          {NAV_ITEMS.filter((item) => allowed.includes(item.to)).map((item) => (
            <li key={item.to}>
              <Link
                to={item.to}
                {...(onNavigate ? { onClick: onNavigate } : {})}
                className="group flex h-11 items-center gap-3.5 rounded-lg px-3.5 text-[15px] font-medium transition-colors hover:bg-sidebar-accent/60 data-[status=active]:bg-sidebar-accent data-[status=active]:font-semibold data-[status=active]:text-sidebar-accent-foreground"
              >
                <item.icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={1.75} />
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                {item.to === "/alerts" && openAlerts > 0 ? (
                  <span className="tabular rounded-full bg-critical-soft px-2 py-0.5 text-xs font-semibold text-critical">
                    {openAlerts}
                    <span className="sr-only"> unresolved alerts</span>
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="shrink-0 border-t border-sidebar-border p-4">
        <div className="flex items-center gap-3">
          <UserAvatar name={me.name} src={me.avatarUrl} className="size-11" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold leading-tight">{me.name}</p>
            <p className="truncate text-xs text-muted-foreground">{ROLE_LABEL[role]}</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
              <span aria-hidden="true" className="size-2 rounded-full bg-success" />
              Online
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
