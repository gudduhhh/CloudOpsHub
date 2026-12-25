import { describe, expect, it } from "vitest";

import { navFor, permissionsFor, settingsSectionsFor } from "@/lib/permissions";

describe("role permissions", () => {
  it("gives the Operations Admin full access", () => {
    expect(Object.values(permissionsFor("admin")).every(Boolean)).toBe(true);
    expect(settingsSectionsFor("admin")).toHaveLength(9);
  });

  it("lets the Operations Manager run shipments and alerts but not the team or organization", () => {
    const can = permissionsFor("manager");
    expect(can.createShipment).toBe(true);
    expect(can.editShipment).toBe(true);
    expect(can.resolveAlerts).toBe(true);
    expect(can.viewReports).toBe(true);
    expect(can.deleteShipment).toBe(false);
    expect(can.manageTeam).toBe(false);
    expect(can.manageOrganization).toBe(false);
  });

  it("limits the Field Employee to delivery status, acknowledging alerts and reporting issues", () => {
    const can = permissionsFor("field");
    expect(can.updateDeliveryStatus).toBe(true);
    expect(can.acknowledgeAlerts).toBe(true);
    expect(can.reportIssue).toBe(true);
    expect(can.createShipment).toBe(false);
    expect(can.resolveAlerts).toBe(false);
    expect(can.manageTeam).toBe(false);
    expect(navFor("field")).not.toContain("/reports");
  });

  it("makes the Viewer read-only", () => {
    const { viewReports, ...actions } = permissionsFor("viewer");
    expect(viewReports).toBe(true);
    expect(Object.values(actions).some(Boolean)).toBe(false);
  });

  it("shows everyone except the admin only Profile, Alert preferences and Appearance in Settings", () => {
    for (const role of ["manager", "field", "viewer"] as const) {
      expect(settingsSectionsFor(role)).toEqual(["profile", "alerts", "appearance"]);
    }
  });

  it("gives an account without a role nothing", () => {
    expect(Object.values(permissionsFor(null)).some(Boolean)).toBe(false);
    expect(navFor(null)).toEqual([]);
    expect(settingsSectionsFor(null)).toEqual([]);
  });
});
