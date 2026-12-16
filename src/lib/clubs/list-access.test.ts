import { describe, expect, it } from "vitest";

import { resolveClubsListAccess } from "./list-access";

const base = { coveredSections: false, pastorOnly: false };

describe("resolveClubsListAccess", () => {
  it("lets whoever holds clubs:create act", () => {
    expect(
      resolveClubsListAccess({ ...base, canCreate: true, canBulkImport: true, territoryLevel: "union" }),
    ).toEqual({ create: "enabled", bulkImport: "enabled", readOnly: null });
  });

  it("shows the local field both buttons disabled", () => {
    expect(
      resolveClubsListAccess({ ...base, canCreate: false, canBulkImport: false, territoryLevel: "local_field" }),
    ).toEqual({ create: "locked", bulkImport: "locked", readOnly: null });
  });

  it("hides them from the read-only roles and names which one", () => {
    const none = { canCreate: false, canBulkImport: false };
    expect(resolveClubsListAccess({ ...base, ...none, territoryLevel: "union" }).readOnly).toBe("union");
    expect(resolveClubsListAccess({ ...base, ...none, territoryLevel: "division" }).readOnly).toBe("division");
    expect(
      resolveClubsListAccess({ ...base, ...none, territoryLevel: "all", coveredSections: true }),
    ).toEqual({ create: "hidden", bulkImport: "hidden", readOnly: "coordinator" });
    expect(
      resolveClubsListAccess({ ...base, ...none, territoryLevel: "all", pastorOnly: true }).readOnly,
    ).toBe("pastor");
  });

  it("gives a pastor whose sections come `covered` the pastor note, not the coordinator one", () => {
    const access = resolveClubsListAccess({
      ...base,
      canCreate: false,
      canBulkImport: false,
      territoryLevel: "all",
      pastorOnly: true,
      coveredSections: true,
    });
    expect(access.readOnly).toBe("pastor");
  });

  it("gives a coordinator with covered sections the coordinator note even with an empty list", () => {
    const access = resolveClubsListAccess({
      ...base,
      canCreate: false,
      canBulkImport: false,
      territoryLevel: "all",
      coveredSections: true,
    });
    expect(access.readOnly).toBe("coordinator");
  });
});
