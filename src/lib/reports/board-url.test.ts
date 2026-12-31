import { describe, expect, it } from "vitest";

import { boardHref, parseScopeParam, readBoardState, sectionReportHref, territoryCrumbs } from "./board-url";

describe("board URL", () => {
  it("accepts only the scopes the API accepts", () => {
    expect(parseScopeParam("union:4")).toBe("union:4");
    expect(parseScopeParam("club:12")).toBe("club:12");
    expect(parseScopeParam("all:1")).toBeUndefined();
    expect(parseScopeParam("union:0")).toBeUndefined();
  });

  it("opens «Por atender» when a sheet is open", () => {
    expect(readBoardState({ open: "33", period: "2026-11" })).toEqual({
      period: "2026-11",
      scope: undefined,
      view: "attention",
      open: 33,
      page: undefined,
    });
    expect(readBoardState({ view: "other" }).view).toBe("territory");
  });

  it("writes only what is set", () => {
    expect(boardHref("/dashboard/reports", {})).toBe("/dashboard/reports");
    expect(
      boardHref("/dashboard/reports", { period: "2026-11", scope: "union:4", view: "attention", open: 7, page: 1 }),
    ).toBe("/dashboard/reports?period=2026-11&scope=union%3A4&view=attention&open=7");
    expect(sectionReportHref(7, "quarterly", "4-t1")).toBe("/dashboard/reports/sections/7/quarterly/4-t1");
  });

  it("builds crumbs from the scope path", () => {
    const hrefOf = (scope?: string) => (scope ? `/r?scope=${scope}` : "/r");
    const path = [
      { level: "union" as const, id: 4, name: "Unión Cordillera" },
      { level: "local_field" as const, id: 9, name: "Campo Valle Alto" },
    ];
    expect(territoryCrumbs({ level: "local_field", path }, hrefOf, false)).toEqual([
      { key: "union:4", label: "Unión Cordillera", href: "/r" },
      { key: "local_field:9", label: "Campo Valle Alto", href: undefined },
    ]);
    expect(territoryCrumbs({ level: "all", path: [] }, hrefOf, true)).toEqual([]);
    expect(territoryCrumbs({ level: "union", path: path.slice(0, 1) }, hrefOf, true)[0]).toEqual({
      key: "all",
      label: null,
      href: "/r",
    });
    expect(territoryCrumbs({ level: "coordinator", path: [] }, hrefOf, false)).toEqual([]);
  });
});
