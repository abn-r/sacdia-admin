import { describe, expect, it } from "vitest";
import {
  inventoryClubHref,
  inventoryEditHref,
  inventoryLandingHref,
  inventoryNewHref,
  legacyInventoryHref,
  positiveIntParam,
} from "@/lib/inventory/routes";

describe("inventory routes", () => {
  it("builds the landing, club, new and edit hrefs", () => {
    expect(inventoryLandingHref()).toBe("/dashboard/inventory");
    expect(inventoryLandingHref(3)).toBe("/dashboard/inventory?field=3");
    expect(inventoryClubHref(10)).toBe("/dashboard/inventory/clubs/10");
    expect(inventoryClubHref(10, { q: "linterna", condition: "malo", cat: null, item: 2 })).toBe(
      "/dashboard/inventory/clubs/10?item=2&q=linterna&condition=malo",
    );
    expect(inventoryNewHref(10, 101)).toBe("/dashboard/inventory/new?club=10&section=101");
    expect(inventoryEditHref(2, 10, 101)).toBe("/dashboard/inventory/2/edit?club=10&section=101");
  });

  it("sends old ?club=&section= links to the club page", () => {
    expect(legacyInventoryHref({ club: "10", section: "101" })).toBe("/dashboard/inventory/clubs/10?section=101");
    expect(legacyInventoryHref({ club: "10" })).toBe("/dashboard/inventory/clubs/10");
    expect(legacyInventoryHref({ field: "3" })).toBeNull();
  });

  it("accepts only positive integers", () => {
    expect(positiveIntParam("12")).toBe(12);
    expect(positiveIntParam(["7", "8"])).toBe(7);
    expect(positiveIntParam("0")).toBeNull();
    expect(positiveIntParam("1e3")).toBeNull();
    expect(positiveIntParam(undefined)).toBeNull();
  });
});
