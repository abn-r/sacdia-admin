import { describe, expect, it } from "vitest";

import {
  CONFIGURATION_RAIL_GROUPS,
  buildConfigurationRailGroups,
  firstVisibleConfigurationHref,
} from "./rail-groups";

const build = (
  allowed: (url: string) => boolean,
  counts?: Parameters<typeof buildConfigurationRailGroups>[0]["counts"],
) =>
  buildConfigurationRailGroups({
    canOpen: (e) => allowed(e.url),
    itemLabel: (id) => `i:${id}`,
    groupLabel: (id) => `g:${id}`,
    counts,
  });

describe("buildConfigurationRailGroups", () => {
  it("lists Resumen first, then Investidura, Evaluación and Sistema, in the mockup order", () => {
    const groups = build(() => true);
    expect(groups.map((g) => g.label)).toEqual([
      "g:summary",
      "g:investiture",
      "g:evaluation",
      "g:system",
    ]);
    expect(groups.map((g) => g.items.map((i) => i.label))).toEqual([
      ["i:summary"],
      ["i:investitureWindow", "i:evidenceTemplates"],
      ["i:achievements", "i:scoringCategories", "i:roleRequirements"],
      ["i:variables"],
    ]);
  });

  it("puts the Resumen on the index route", () => {
    expect(build(() => true)[0]?.items[0]?.href).toBe("/dashboard/configuration");
  });

  it("never lists roles, audit, system or notifications", () => {
    const urls = CONFIGURATION_RAIL_GROUPS.flatMap((g) => g.entries.map((e) => e.url));
    for (const url of urls) {
      expect(url).not.toMatch(/\/(roles|permissions|matrix|audit|notifications|system)(\/|$)/);
    }
  });

  it("merges window and pastors into one item with no anchor", () => {
    const items = build(() => true).flatMap((g) => g.items);
    expect(items.find((i) => i.label === "i:investitureWindow")?.href).toBe(
      "/dashboard/configuration/investiture",
    );
    expect(items.some((i) => i.label === "i:districtPastors")).toBe(false);
  });

  it("gates by the screen url, not by the anchor", () => {
    const seen: string[] = [];
    buildConfigurationRailGroups({
      canOpen: (e) => {
        seen.push(e.url);
        return true;
      },
      itemLabel: (id) => id,
      groupLabel: (id) => id,
    });
    expect(seen.some((u) => u.includes("#"))).toBe(false);
  });

  it("drops hidden items and the groups left empty", () => {
    const groups = build((url) => url === "/dashboard/role-requirements");
    expect(groups).toEqual([
      { label: "g:evaluation", items: [{ href: "/dashboard/role-requirements", label: "i:roleRequirements" }] },
    ]);
  });

  it("attaches counts and warn counts to their item", () => {
    const items = build(() => true, {
      achievements: { count: 24 },
      investitureWindow: { count: 2, warn: true },
    }).flatMap((g) => g.items);
    expect(items.find((i) => i.label === "i:achievements")).toMatchObject({ count: 24 });
    expect(items.find((i) => i.label === "i:achievements")?.warn).toBeUndefined();
    expect(items.find((i) => i.label === "i:investitureWindow")).toMatchObject({ count: 2, warn: true });
    expect(items.find((i) => i.label === "i:variables")?.count).toBeUndefined();
  });
});

describe("firstVisibleConfigurationHref", () => {
  it("opens the first visible item after the Resumen", () => {
    expect(firstVisibleConfigurationHref(build(() => true))).toBe(
      "/dashboard/configuration/investiture",
    );
    expect(firstVisibleConfigurationHref(build((u) => u.endsWith("/variables")))).toBe(
      "/dashboard/configuration/variables",
    );
  });

  it("is null without visible items", () => {
    expect(firstVisibleConfigurationHref(build(() => false))).toBeNull();
  });
});
