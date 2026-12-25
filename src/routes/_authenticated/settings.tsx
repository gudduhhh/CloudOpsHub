import { Link, createFileRoute } from "@tanstack/react-router";
import {
  Bell,
  Building2,
  MapPin,
  Palette,
  Radio,
  ShieldCheck,
  Thermometer,
  User,
  Users,
  type LucideIcon,
} from "lucide-react";

import { PageHeader } from "@/components/layout/PageHeader";
import { HubsPanel } from "@/components/settings/HubsPanel";
import { OrganizationPanel, SensorConfigPanel, TemperatureRulesPanel } from "@/components/settings/OrganizationPanels";
import { AlertPreferencesPanel, AppearancePanel, ProfilePanel } from "@/components/settings/PersonalPanels";
import { SecurityPanel } from "@/components/settings/SecurityPanel";
import { TeamPanel } from "@/components/settings/TeamPanel";
import { Unauthorized } from "@/components/shared/Unauthorized";
import { useApp } from "@/hooks/use-app";
import { settingsSectionsFor, type SettingsSection } from "@/lib/permissions";
import { compact, strParam } from "@/lib/search-params";

export const Route = createFileRoute("/_authenticated/settings")({
  validateSearch: (search: Record<string, unknown>): { section?: string } =>
    compact({ section: strParam(search, "section") }),
  head: () => ({
    meta: [
      { title: "Settings · ColdChain Guardian" },
      { name: "description", content: "Manage your account, organization and platform preferences." },
      { property: "og:title", content: "Settings · ColdChain Guardian" },
      { property: "og:description", content: "Manage your account, organization and platform preferences." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SettingsPage,
});

const SECTIONS: Record<SettingsSection, { label: string; icon: LucideIcon }> = {
  profile: { label: "Profile", icon: User },
  organization: { label: "Organization", icon: Building2 },
  alerts: { label: "Alert preferences", icon: Bell },
  rules: { label: "Temperature rules", icon: Thermometer },
  team: { label: "Team & roles", icon: Users },
  hubs: { label: "Hubs & locations", icon: MapPin },
  sensors: { label: "Sensors", icon: Radio },
  appearance: { label: "Appearance", icon: Palette },
  security: { label: "Security", icon: ShieldCheck },
};
const ALL_SECTIONS = Object.keys(SECTIONS) as SettingsSection[];

function Panel({ section }: { section: SettingsSection }) {
  switch (section) {
    case "profile":
      return <ProfilePanel />;
    case "organization":
      return <OrganizationPanel />;
    case "alerts":
      return <AlertPreferencesPanel />;
    case "rules":
      return <TemperatureRulesPanel />;
    case "team":
      return <TeamPanel />;
    case "hubs":
      return <HubsPanel />;
    case "sensors":
      return <SensorConfigPanel />;
    case "appearance":
      return <AppearancePanel />;
    case "security":
      return <SecurityPanel />;
  }
}

function SettingsPage() {
  const { role } = useApp();
  const search = Route.useSearch();
  const allowed = settingsSectionsFor(role);
  const requested = ALL_SECTIONS.find((section) => section === search.section);
  const active = requested ?? "profile";
  const permitted = allowed.includes(active);

  return (
    <div className="space-y-5">
      <PageHeader title="Settings" description="Manage your account, organization and platform preferences." />

      <div className="grid min-w-0 gap-5 lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start">
        <nav aria-label="Settings sections" className="panel min-w-0 p-2 lg:p-3">
          <ul className="flex max-w-full gap-1 overflow-x-auto pb-1 lg:block lg:space-y-1 lg:overflow-visible lg:pb-0">
            {allowed.map((section) => {
              const { label, icon: Icon } = SECTIONS[section];
              const current = section === active;
              return (
                <li key={section} className="shrink-0">
                  <Link
                    to="/settings"
                    search={{ section }}
                    replace
                    aria-current={current ? "page" : undefined}
                    className={
                      current
                        ? "flex h-11 items-center gap-3 whitespace-nowrap rounded-lg bg-primary-soft px-3.5 text-[15px] font-semibold text-primary lg:h-12"
                        : "flex h-11 items-center gap-3 whitespace-nowrap rounded-lg px-3.5 text-[15px] font-medium hover:bg-accent lg:h-12"
                    }
                  >
                    <Icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={1.75} />
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {permitted ? <Panel key={active} section={active} /> : <Unauthorized what="this settings section" />}
      </div>
    </div>
  );
}
