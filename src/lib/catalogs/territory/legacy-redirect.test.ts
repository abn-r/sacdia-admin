import { describe, expect, it } from "vitest";

import { legacyTerritoryHref } from "./legacy-redirect";

describe("legacyTerritoryHref", () => {
  it("sends the old routes to the territory page", () => {
    expect(legacyTerritoryHref({})).toBe("/dashboard/catalogs/territory");
    expect(legacyTerritoryHref()).toBe("/dashboard/catalogs/territory");
  });

  it("maps the old filter parameters to the selection", () => {
    expect(legacyTerritoryHref({ unionId: "20" })).toBe("/dashboard/catalogs/territory?u=20");
    expect(legacyTerritoryHref({ localFieldId: "4" })).toBe("/dashboard/catalogs/territory?lf=4");
    expect(legacyTerritoryHref({ districtId: ["9"] })).toBe("/dashboard/catalogs/territory?d=9");
  });

  it("lets the deepest level win and ignores junk", () => {
    expect(legacyTerritoryHref({ unionId: "20", districtId: "9" })).toBe("/dashboard/catalogs/territory?d=9");
    expect(legacyTerritoryHref({ unionId: "abc" })).toBe("/dashboard/catalogs/territory");
  });
});
