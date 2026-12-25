import { useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

import { SidebarContent } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { countUnresolvedAlerts } from "@/lib/api";

export function AppShell({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { data: openAlerts = 0 } = useQuery({
    queryKey: ["alerts", "unresolved-count"],
    queryFn: countUnresolvedAlerts,
    refetchInterval: 60_000,
  });

  return (
    <div className="min-h-screen bg-background">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2 focus:shadow-overlay"
      >
        Skip to content
      </a>

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[224px] border-r border-sidebar-border lg:block">
        <SidebarContent openAlerts={openAlerts} />
      </aside>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="w-[264px] p-0 sm:max-w-[264px]">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">Move between sections of the app</SheetDescription>
          <SidebarContent openAlerts={openAlerts} onNavigate={() => setMenuOpen(false)} showHub />
        </SheetContent>
      </Sheet>

      <div className="lg:pl-[224px]">
        <Topbar onOpenMenu={() => setMenuOpen(true)} />
        <main id="main-content" className="mx-auto w-full max-w-[1480px] px-4 pb-10 pt-2 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}
