import { describe, expect, it } from "vitest";
import {
  buildRolesHref,
  legacyMatrixHref,
  legacyPermissionsHref,
  legacyRoleHref,
  legacyUserPermissionsHref,
  resolveRolePane,
  resolveRolesTab,
} from "./roles-view";

describe("resolveRolesTab", () => {
  it("returns the requested tab when the viewer can see it", () => {
    expect(resolveRolesTab("direct", ["roles", "direct"])).toBe("direct");
  });

  it("falls back to the first visible tab for an unknown or hidden tab", () => {
    expect(resolveRolesTab("direct", ["roles", "catalog"])).toBe("roles");
    expect(resolveRolesTab("nope", ["catalog"])).toBe("catalog");
    expect(resolveRolesTab(undefined, ["catalog"])).toBe("catalog");
  });

  it("returns null when no tab is visible (access denied)", () => {
    expect(resolveRolesTab("roles", [])).toBeNull();
  });
});

describe("resolveRolePane", () => {
  it("accepts the three panes and defaults to permissions", () => {
    expect(resolveRolePane("people")).toBe("people");
    expect(resolveRolePane("history")).toBe("history");
    expect(resolveRolePane("nope")).toBe("perms");
    expect(resolveRolePane(undefined)).toBe("perms");
  });
});

describe("buildRolesHref", () => {
  it("omits ?tab= for the default tab", () => {
    expect(buildRolesHref("roles")).toBe("/dashboard/configuration/roles");
    expect(buildRolesHref("catalog", {}, "catalog")).toBe("/dashboard/configuration/roles");
  });

  it("writes the role, pane and compare on the roles tab only", () => {
    expect(buildRolesHref("roles", { role: "r1", pane: "people", compare: "r2" })).toBe(
      "/dashboard/configuration/roles?role=r1&pane=people&compare=r2",
    );
    expect(buildRolesHref("roles", { role: "r1", pane: "perms" })).toBe("/dashboard/configuration/roles?role=r1");
    expect(buildRolesHref("catalog", { role: "r1" })).toBe("/dashboard/configuration/roles?tab=catalog");
  });
});

describe("legacy redirects", () => {
  it("sends the old role editor to the role in the screen", () => {
    expect(legacyRoleHref("abc")).toBe("/dashboard/configuration/roles?role=abc");
  });

  it("sends the matrix to the roles tab keeping the role", () => {
    expect(legacyMatrixHref({})).toBe("/dashboard/configuration/roles?tab=roles");
    expect(legacyMatrixHref({ role: "r9" })).toBe("/dashboard/configuration/roles?tab=roles&role=r9");
  });

  it("sends the permissions catalog to its tab", () => {
    expect(legacyPermissionsHref()).toBe("/dashboard/configuration/roles?tab=catalog");
  });

  it("sends direct user permissions to its tab", () => {
    expect(legacyUserPermissionsHref()).toBe("/dashboard/configuration/roles?tab=direct");
  });
});
