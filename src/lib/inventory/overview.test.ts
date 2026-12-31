import { describe, expect, it } from "vitest";
import { orionOverview, overviewItem, summaryClub } from "@/lib/inventory/__fixtures__/inventory";
import {
  categoryOptions,
  conditionCounts,
  countFilteredItems,
  filterItems,
  filterSummaryClubs,
  findOverviewItem,
  groupByCategory,
  hasClubFilters,
  itemValue,
  parseClubParams,
  parseDecimal,
  sortSummaryClubs,
  summaryFields,
} from "@/lib/inventory/overview";

describe("landing helpers", () => {
  it("sorts by items in Regular or Malo, then by items, then by name", () => {
    const clubs = [
      summaryClub({ club_id: 1, name: "Club Beta", regular: 0, bad: 0, items: 30 }),
      summaryClub({ club_id: 2, name: "Club Alfa", regular: 2, bad: 1, items: 5 }),
      summaryClub({ club_id: 3, name: "Club Ámbar", regular: 0, bad: 0, items: 30 }),
    ];
    expect(sortSummaryClubs(clubs).map((c) => c.club_id)).toEqual([2, 3, 1]);
  });

  it("searches club names ignoring accents and case", () => {
    const clubs = [summaryClub({ name: "Club Orión" }), summaryClub({ club_id: 2, name: "Club Vega" })];
    expect(filterSummaryClubs(clubs, "ORION").map((c) => c.name)).toEqual(["Club Orión"]);
    expect(filterSummaryClubs(clubs, "  ")).toHaveLength(2);
  });

  it("lists each Local Field once, by name", () => {
    const clubs = [
      summaryClub({ local_field: { local_field_id: 4, name: "Campo Vega" } }),
      summaryClub({ club_id: 2 }),
      summaryClub({ club_id: 3 }),
    ];
    expect(summaryFields(clubs)).toEqual([
      { local_field_id: 3, name: "Campo Orión" },
      { local_field_id: 4, name: "Campo Vega" },
    ]);
  });

  it("parses decimal strings and tolerates junk", () => {
    expect(parseDecimal("1250.50")).toBe(1250.5);
    expect(parseDecimal(null)).toBe(0);
    expect(parseDecimal("abc")).toBe(0);
  });
});

describe("club page helpers", () => {
  it("parses only valid params", () => {
    expect(parseClubParams({ section: "101", item: "x", q: "  linterna ", condition: "malo", cat: "0" })).toEqual({
      section: 101,
      item: null,
      q: "linterna",
      condition: "malo",
      cat: null,
    });
    expect(parseClubParams({ condition: "roto" }).condition).toBeNull();
    expect(hasClubFilters({ q: "", condition: null, cat: null })).toBe(false);
    expect(hasClubFilters({ q: "", condition: "bueno", cat: null })).toBe(true);
  });

  it("values a record as value per piece × amount, null without a value", () => {
    expect(itemValue({ estimated_value: 1500, amount: 4 })).toBe(6000);
    expect(itemValue({ estimated_value: null, amount: 4 })).toBeNull();
  });

  it("filters by name, serial, location or person, condition and category", () => {
    const items = orionOverview().sections[0]!.items;
    expect(filterItems(items, { q: "lt-778", condition: null, cat: null }).map((i) => i.inventory_id)).toEqual([2]);
    expect(filterItems(items, { q: "mateo", condition: null, cat: null })).toHaveLength(2);
    expect(filterItems(items, { q: "", condition: "regular", cat: null }).map((i) => i.inventory_id)).toEqual([3]);
    expect(filterItems(items, { q: "", condition: null, cat: 6 }).map((i) => i.inventory_id)).toEqual([2]);
  });

  it("counts conditions after search and category, never after the condition itself", () => {
    const { sections } = orionOverview();
    expect(conditionCounts(sections, { q: "", cat: null })).toEqual({ all: 3, bueno: 1, regular: 1, malo: 1 });
    expect(conditionCounts(sections, { q: "", cat: 5 })).toEqual({ all: 2, bueno: 1, regular: 1, malo: 0 });
    expect(countFilteredItems(sections, { q: "", condition: "malo", cat: null })).toBe(1);
  });

  it("groups by category name and orders Malo → Regular → Bueno inside", () => {
    const groups = groupByCategory([
      overviewItem({ inventory_id: 1, name: "B", condition: "bueno" }),
      overviewItem({ inventory_id: 2, name: "A", condition: "regular" }),
      overviewItem({ inventory_id: 3, name: "C", condition: "malo" }),
      overviewItem({ inventory_id: 4, inventory_category_id: 7, category: null }),
    ]);
    expect(groups.map((g) => g.name)).toEqual([null, "Campamento"]);
    expect(groups[1]!.items.map((i) => i.inventory_id)).toEqual([3, 2, 1]);
    expect(groups[1]!.counts).toEqual({ items: 3, bad: 1, regular: 1 });
  });

  it("lists the categories in use and finds an item with its section", () => {
    const overview = orionOverview();
    expect(categoryOptions(overview.sections)).toEqual([
      { id: 5, name: "Campamento" },
      { id: 6, name: "Iluminación" },
    ]);
    expect(findOverviewItem(overview, 2)?.section.club_type_name).toBe("Conquistadores");
    expect(findOverviewItem(overview, 99)).toBeNull();
    expect(findOverviewItem(overview, null)).toBeNull();
  });
});
