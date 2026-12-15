import { describe, expect, it } from "vitest";
import { buildResourceListParams, toResourcePage, toResourceOverview } from "@/lib/api/resources";
import {
  DEFAULT_RESOURCE_FILTERS,
  RESOURCE_PAGE_SIZE,
  filtersToUrl,
  hasActiveFilters,
  parseResourceFilters,
  parseResourceParam,
  parseResourceView,
  toListQuery,
} from "./resource-query";

describe("URL filters", () => {
  it("parses known values and drops the rest", () => {
    expect(
      parseResourceFilters({
        search: "  himno ",
        type: "audio",
        category: "4",
        scope: "union",
        club_type: "none",
        sort: "size",
      }),
    ).toEqual({ search: "himno", type: "audio", category: 4, scope: "union", clubType: "none", sort: "size" });
    expect(
      parseResourceFilters(new URLSearchParams("type=pdf&category=-1&scope=club&club_type=x&sort=old")),
    ).toEqual(DEFAULT_RESOURCE_FILTERS);
  });

  it("round-trips through the URL without defaults", () => {
    const filters = { ...DEFAULT_RESOURCE_FILTERS, clubType: 2 as const, category: 5 };
    const url = filtersToUrl(filters);
    expect(url).toEqual({ search: null, type: null, category: "5", scope: null, club_type: "2", sort: null });
    const params = new URLSearchParams(Object.entries(url).filter(([, v]) => v !== null) as Array<[string, string]>);
    expect(parseResourceFilters(params)).toEqual(filters);
  });

  it("opens Eliminados only for viewers who may restore", () => {
    expect(parseResourceView({ view: "deleted" }, true)).toBe("deleted");
    expect(parseResourceView({ view: "deleted" }, false)).toBe("published");
  });

  it("accepts UUIDs and numeric ids in ?resource=", () => {
    expect(parseResourceParam("9c7b0cf5-0b0b-4db8-b488-90f2fd2a4d3e")).toBe("9c7b0cf5-0b0b-4db8-b488-90f2fd2a4d3e");
    expect(parseResourceParam("42")).toBe("42");
    expect(parseResourceParam("../x")).toBeNull();
    expect(parseResourceParam(null)).toBeNull();
  });
});

describe("API query", () => {
  it("sends search only, never q (F4)", () => {
    const params = buildResourceListParams(toListQuery({ ...DEFAULT_RESOURCE_FILTERS, search: "manual" }, "published"));
    expect(params.search).toBe("manual");
    expect(params).not.toHaveProperty("q");
  });

  it("maps «Todos los clubes» to no_club_type and a type to club_type_id", () => {
    expect(buildResourceListParams(toListQuery({ ...DEFAULT_RESOURCE_FILTERS, clubType: "none" }, "published"))).toMatchObject({
      no_club_type: true,
    });
    const typed = buildResourceListParams(toListQuery({ ...DEFAULT_RESOURCE_FILTERS, clubType: 3, sort: "name" }, "published"));
    expect(typed).toMatchObject({ club_type_id: 3, sort: "name", limit: RESOURCE_PAGE_SIZE, page: 1 });
    expect(typed).not.toHaveProperty("no_club_type");
  });

  it("filters Eliminados by title only", () => {
    const query = toListQuery({ ...DEFAULT_RESOURCE_FILTERS, search: "x", type: "audio", scope: "system" }, "deleted");
    expect(query).toEqual({ search: "x", page: 1, limit: RESOURCE_PAGE_SIZE });
    expect(hasActiveFilters({ ...DEFAULT_RESOURCE_FILTERS, type: "audio" }, "deleted")).toBe(false);
    expect(hasActiveFilters({ ...DEFAULT_RESOURCE_FILTERS, type: "audio" }, "published")).toBe(true);
  });
});

describe("response envelopes", () => {
  it("reads the list with root-level paging", () => {
    const page = toResourcePage(
      { data: [{ resource_id: "a" }], total: 41, page: 2, limit: 30, totalPages: 2 },
      { page: 1, limit: 30 },
    );
    expect(page.items).toHaveLength(1);
    expect(page.meta).toEqual({ page: 2, limit: 30, total: 41, totalPages: 2 });
  });

  it("reads nested and empty envelopes", () => {
    expect(toResourcePage({ status: "success", data: { data: [], meta: { total: 0, page: 1, limit: 30 } } }, { page: 1, limit: 30 }).meta.total).toBe(0);
    expect(toResourcePage([{ resource_id: "a" }], { page: 1, limit: 30 }).meta.total).toBe(1);
  });

  it("reads the overview flat or with a nested resource", () => {
    expect(toResourceOverview({ resource_id: "a", signed_url: "u" })).toMatchObject({ resource_id: "a", signed_url: "u", reach: null });
    expect(toResourceOverview({ status: "success", data: { resource: { resource_id: "b" }, member_view: null } })).toMatchObject({
      resource_id: "b",
    });
  });
});
