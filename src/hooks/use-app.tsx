import { createContext, useContext } from "react";

import type { Permissions } from "@/lib/permissions";
import type { Hub, Me, OrgSettings, Role, UserPreferences } from "@/types";

export interface AppContextValue {
  me: Me;
  role: Role;
  can: Permissions;
  hubs: Hub[];
  org: OrgSettings;
  prefs: UserPreferences;
  /** "all" or a hub ID, chosen in the top bar. */
  hubChoice: string;
  /** The hub to filter by, or undefined for every hub. */
  hubId: string | undefined;
  setHubChoice: (value: string) => void;
}

export const AppContext = createContext<AppContextValue | null>(null);

/** The signed-in person, their role and the shared settings. Only inside the signed-in app. */
export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) throw new Error("useApp must be used inside the signed-in app");
  return value;
}

export function hubName(hubs: Hub[], id: string | null): string {
  return hubs.find((hub) => hub.id === id)?.name ?? "No hub";
}
