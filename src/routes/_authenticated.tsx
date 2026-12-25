import { useQuery } from "@tanstack/react-query";
import { Outlet, createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { Clock } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/layout/AppShell";
import { LogoMark } from "@/components/layout/Logo";
import { ErrorState } from "@/components/shared/ErrorState";
import { Button } from "@/components/ui/button";
import { AppContext, type AppContextValue } from "@/hooks/use-app";
import { applyDensity, applyTheme } from "@/hooks/use-theme";
import { getCurrentUser, logoutLocal, type LocalUser } from "@/lib/local-auth";
import { getHubs, getMe, getOrgSettings, getPreferences } from "@/lib/api";
import { setDisplay } from "@/lib/display";
import { permissionsFor } from "@/lib/permissions";

export const Route = createFileRoute("/_authenticated")({
  beforeLoad: () => ({}),
  component: AuthenticatedLayout,
});

const HUB_KEY = "ccg-hub";

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-screen items-center justify-center bg-background px-4">{children}</div>;
}

function SignOut({ label }: { label: string }) {
  const router = useRouter();

  return (
    <Button
      variant="outline"
      onClick={() => {
        logoutLocal();
        void router.navigate({ to: "/login" });
      }}
    >
      {label}
    </Button>
  );
}

function AuthenticatedLayout() {
  const initial = Route.useRouteContext().session;
  const [user, setUser] = useState<LocalUser | null>(initial?.user ?? null);

  useEffect(() => {
    void getCurrentUser().then(setUser);
  }, []);

  const userId = user?.id;

  const meQuery = useQuery({
    queryKey: ["me", userId],
    queryFn: () => getMe({ id: userId ?? "", email: user?.email, name: user?.name }),
    enabled: !!userId,
  });
  const role = meQuery.data?.role ?? null;
  const hubsQuery = useQuery({ queryKey: ["hubs"], queryFn: getHubs, enabled: !!role });
  const orgQuery = useQuery({ queryKey: ["org"], queryFn: getOrgSettings, enabled: !!role });
  const prefsQuery = useQuery({
    queryKey: ["prefs", userId],
    queryFn: () => getPreferences(userId ?? ""),
    enabled: !!role && !!userId,
  });

  const [hubChoice, setHubChoiceState] = useState("all");
  useEffect(() => {
    const saved = window.localStorage.getItem(HUB_KEY);
    if (saved) setHubChoiceState(saved);
  }, []);
  const setHubChoice = useCallback((value: string) => {
    setHubChoiceState(value);
    window.localStorage.setItem(HUB_KEY, value);
  }, []);

  const org = orgQuery.data;
  const prefs = prefsQuery.data;
  const hubs = hubsQuery.data;

  // Formatters read these settings, so they are set before the pages render.
  const displayKey = useMemo(() => {
    if (!org || !prefs) return "";
    setDisplay({
      unit: org.temperatureUnit,
      timeZone: org.timeZone,
      warningThreshold: org.rules.warningThreshold,
      criticalThreshold: org.rules.criticalThreshold,
      dateFormat: prefs.appearance.dateFormat,
      timeFormat: prefs.appearance.timeFormat,
    });
    return [
      org.temperatureUnit,
      org.timeZone,
      org.rules.warningThreshold,
      org.rules.criticalThreshold,
      prefs.appearance.dateFormat,
      prefs.appearance.timeFormat,
    ].join("|");
  }, [org, prefs]);

  useEffect(() => {
    if (!prefs) return;
    applyTheme(prefs.appearance.theme);
    applyDensity(prefs.appearance.density);
  }, [prefs]);

  const value = useMemo<AppContextValue | null>(() => {
    const me = meQuery.data;
    if (!me || !me.role || !org || !prefs || !hubs) return null;
    const validHub = hubChoice === "all" || hubs.some((hub) => hub.id === hubChoice);
    return {
      me,
      role: me.role,
      can: permissionsFor(me.role),
      hubs,
      org,
      prefs,
      hubChoice: validHub ? hubChoice : "all",
      hubId: validHub && hubChoice !== "all" ? hubChoice : undefined,
      setHubChoice,
    };
  }, [meQuery.data, org, prefs, hubs, hubChoice, setHubChoice]);

  const failed = meQuery.isError || hubsQuery.isError || orgQuery.isError || prefsQuery.isError;
  if (failed) {
    return (
      <Centered>
        <div className="w-full max-w-md space-y-3">
          <ErrorState
            title="Your workspace could not be loaded"
            onRetry={() => {
              void meQuery.refetch();
              void hubsQuery.refetch();
              void orgQuery.refetch();
              void prefsQuery.refetch();
            }}
          />
          <div className="flex justify-center">
            <SignOut label="Log out" />
          </div>
        </div>
      </Centered>
    );
  }

  if (meQuery.data && !meQuery.data.role) {
    return (
      <Centered>
        <main className="panel w-full max-w-md px-8 py-10 text-center shadow-overlay">
          <span className="mx-auto flex size-12 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <Clock aria-hidden="true" className="size-6" />
          </span>
          <h1 className="mt-4 text-xl font-bold">Your access is pending</h1>
          <p className="mt-2 text-muted-foreground">
            {meQuery.data.email || "Your account"} is signed in but has no role yet. Ask an Operations Admin to give
            you access in Settings, under Team &amp; roles, then reload this page.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Button onClick={() => void meQuery.refetch()}>Check again</Button>
            <SignOut label="Log out" />
          </div>
        </main>
      </Centered>
    );
  }

  if (!value) {
    return (
      <Centered>
        <div role="status" className="flex flex-col items-center gap-3 text-muted-foreground">
          <LogoMark className="size-10 animate-pulse" />
          <p>Loading your workspace…</p>
        </div>
      </Centered>
    );
  }

  return (
    <AppContext.Provider value={value}>
      <AppShell>
        {/* Remounts the page when the unit or date format changes so every value is re-formatted. */}
        <div key={displayKey}>
          <Outlet />
        </div>
      </AppShell>
    </AppContext.Provider>
  );
}
