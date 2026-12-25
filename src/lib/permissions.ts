import type { Role } from "@/types";

export const ROLES: Role[] = ["admin", "manager", "field", "viewer"];

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Operations Admin",
  manager: "Operations Manager",
  field: "Field Employee",
  viewer: "Viewer",
};

export const ROLE_DESCRIPTION: Record<Role, string> = {
  admin: "Full platform access and administration.",
  manager: "Manage shipments, alerts and operations.",
  field: "Update assigned shipments and handle on-ground tasks.",
  viewer: "View operational data with read-only access.",
};

export type NavPath = "/dashboard" | "/shipments" | "/alerts" | "/sensors" | "/reports" | "/settings";

export type SettingsSection =
  | "profile"
  | "organization"
  | "alerts"
  | "rules"
  | "team"
  | "hubs"
  | "sensors"
  | "appearance"
  | "security";

export interface Permissions {
  createShipment: boolean;
  editShipment: boolean;
  deleteShipment: boolean;
  updateDeliveryStatus: boolean;
  acknowledgeAlerts: boolean;
  resolveAlerts: boolean;
  reportIssue: boolean;
  manageSensors: boolean;
  viewReports: boolean;
  manageTeam: boolean;
  manageOrganization: boolean;
}

const NONE: Permissions = {
  createShipment: false,
  editShipment: false,
  deleteShipment: false,
  updateDeliveryStatus: false,
  acknowledgeAlerts: false,
  resolveAlerts: false,
  reportIssue: false,
  manageSensors: false,
  viewReports: false,
  manageTeam: false,
  manageOrganization: false,
};

/** What each role may do. The database enforces the same rules; this only shapes the screen. */
export function permissionsFor(role: Role | null): Permissions {
  switch (role) {
    case "admin":
      return {
        createShipment: true,
        editShipment: true,
        deleteShipment: true,
        updateDeliveryStatus: true,
        acknowledgeAlerts: true,
        resolveAlerts: true,
        reportIssue: true,
        manageSensors: true,
        viewReports: true,
        manageTeam: true,
        manageOrganization: true,
      };
    case "manager":
      return {
        ...NONE,
        createShipment: true,
        editShipment: true,
        updateDeliveryStatus: true,
        acknowledgeAlerts: true,
        resolveAlerts: true,
        reportIssue: true,
        manageSensors: true,
        viewReports: true,
      };
    case "field":
      return { ...NONE, updateDeliveryStatus: true, acknowledgeAlerts: true, reportIssue: true };
    case "viewer":
      return { ...NONE, viewReports: true };
    default:
      return NONE;
  }
}

export function navFor(role: Role | null): NavPath[] {
  if (!role) return [];
  const all: NavPath[] = ["/dashboard", "/shipments", "/alerts", "/sensors", "/reports", "/settings"];
  return permissionsFor(role).viewReports ? all : all.filter((path) => path !== "/reports");
}

const PERSONAL: SettingsSection[] = ["profile", "alerts", "appearance"];

export function settingsSectionsFor(role: Role | null): SettingsSection[] {
  if (role === "admin") {
    return ["profile", "organization", "alerts", "rules", "team", "hubs", "sensors", "appearance", "security"];
  }
  return role ? PERSONAL : [];
}
