import { describe, expect, it } from "vitest";

import type { AnnualRankingConfig, RankingTier } from "@/lib/api/annual-rankings";

import {
  appliedBudgetForField,
  bandsFromThresholds,
  closeToNextWithin,
  configModalHref,
  configReturnHref,
  parseProgressQuery,
  progressHref,
  resolveProgressNode,
  sectionScoreState,
  sectionsNeedUnion,
  summaryQueryForNode,
  tierThresholds,
  visibleProgressTabs,
} from "./progress-scope";

const config = (over: Partial<AnnualRankingConfig>): AnnualRankingConfig => ({
  annual_ranking_config_id: "c",
  union_id: null,
  local_field_id: null,
  ecclesiastical_year_id: 2026,
  club_type_id: 2,
  max_points: 1000,
  active: true,
  created_by: null,
  updated_by: null,
  created_at: "",
  updated_at: "",
  components: [],
  ...over,
});

const tier = (slug: string, name: string, band: number, order: number): RankingTier => ({
  ranking_tier_id: slug,
  name,
  slug,
  band_percentage: band,
  color: null,
  icon: null,
  sort_order: order,
  active: true,
});

describe("resolveProgressNode", () => {
  it("never goes above the actor's own territory", () => {
    const query = parseProgressQuery({ union_id: "9", division_id: "4" });
    expect(resolveProgressNode({ level: "local_field", localFieldId: 3, unionId: 1 }, query)).toEqual({
      level: "local_field",
      localFieldId: 3,
      unionId: 1,
      divisionId: undefined,
    });
    expect(resolveProgressNode({ level: "union", unionId: 1 }, parseProgressQuery({}))).toMatchObject({
      level: "union",
      unionId: 1,
    });
  });

  it("drills a super-admin down to the deepest id in the query", () => {
    expect(resolveProgressNode({ level: "all" }, parseProgressQuery({ division_id: "4" }))).toEqual({
      level: "division",
      divisionId: 4,
    });
    expect(
      resolveProgressNode({ level: "all" }, parseProgressQuery({ division_id: "4", union_id: "9", local_field_id: "3" })),
    ).toEqual({ level: "local_field", divisionId: 4, unionId: 9, localFieldId: 3 });
  });

  it("defaults to the Clubes tab and page 1 on bad input", () => {
    expect(parseProgressQuery({ tab: "ranking", page: "-2", union_id: "x" })).toMatchObject({
      tab: "clubs",
      page: 1,
      unionId: undefined,
    });
  });
});

describe("summaryQueryForNode", () => {
  const filters = { clubTypeId: 2, yearId: 2026 };

  it("never combines scope=all or local_field_id with another territory id", () => {
    expect(summaryQueryForNode({ level: "all" }, "all", filters)).toEqual({ ...filters, scopeAll: true });
    expect(summaryQueryForNode({ level: "division", divisionId: 4 }, "all", filters)).toEqual({
      ...filters,
      scopeAll: true,
    });
    expect(
      summaryQueryForNode({ level: "local_field", unionId: 9, localFieldId: 3 }, "union", filters),
    ).toEqual({ ...filters, localFieldId: 3 });
  });

  it("sends no territory for the actor's own division or union", () => {
    expect(summaryQueryForNode({ level: "division", divisionId: 4 }, "division", filters)).toEqual(filters);
    expect(summaryQueryForNode({ level: "union", unionId: 9 }, "union", filters)).toEqual(filters);
    expect(summaryQueryForNode({ level: "union", unionId: 9 }, "division", filters)).toEqual({
      ...filters,
      unionId: 9,
    });
  });
});

describe("visibleProgressTabs", () => {
  it("always shows Clubes and the rest by screen access", () => {
    expect(visibleProgressTabs({ sections: false, config: false })).toEqual(["clubs"]);
    expect(visibleProgressTabs({ sections: true, config: false })).toEqual(["clubs", "sections"]);
    expect(visibleProgressTabs({ sections: true, config: true })).toEqual(["clubs", "sections", "config"]);
  });
});

describe("appliedBudgetForField", () => {
  const filters = { localFieldId: 3, unionId: 9, clubTypeId: 2, yearId: 2026 };

  it("uses the union budget over the field's own", () => {
    const union = config({ annual_ranking_config_id: "u", union_id: 9, max_points: 1200 });
    const own = config({ annual_ranking_config_id: "f", local_field_id: 3, max_points: 800 });
    expect(appliedBudgetForField([own, union], filters)).toEqual({ config: union, source: "union" });
  });

  it("falls back to the field budget and ignores inactive ones", () => {
    const own = config({ annual_ranking_config_id: "f", local_field_id: 3 });
    const inactiveUnion = config({ annual_ranking_config_id: "u", union_id: 9, active: false });
    expect(appliedBudgetForField([inactiveUnion, own], filters)).toEqual({ config: own, source: "local_field" });
    expect(appliedBudgetForField([inactiveUnion], filters)).toBeNull();
  });
});

describe("tier thresholds", () => {
  const tiers = [tier("oro", "Oro", 10, 2), tier("diamante", "Diamante", 5, 1), tier("plata", "Plata", 15, 3)];

  it("turns bands into lower bounds, best first", () => {
    expect(tierThresholds(tiers, 1000)).toEqual([
      { slug: "diamante", name: "Diamante", fromPct: 95, fromPoints: 950 },
      { slug: "oro", name: "Oro", fromPct: 85, fromPoints: 850 },
      { slug: "plata", name: "Plata", fromPct: 70, fromPoints: 700 },
    ]);
  });

  it("goes back to bands from the «desde %» values", () => {
    expect(bandsFromThresholds([95, 85, 70])).toEqual([5, 10, 15]);
  });
});

describe("progressHref", () => {
  it("leaves the defaults out of the URL", () => {
    expect(progressHref({ tab: "clubs", page: 1 })).toBe("/dashboard/annual-folders/rankings");
    expect(progressHref({ tab: "sections", unionId: 9, clubTypeId: 2, page: 2 })).toBe(
      "/dashboard/annual-folders/rankings?tab=sections&union_id=9&club_type_id=2&page=2",
    );
  });
});

describe("closeToNextWithin", () => {
  const item = (sectionId: number, clubName: string, pointsToReach: number) => ({
    clubId: sectionId,
    clubName,
    sectionId,
    fieldName: "Campo Norte",
    nextTierSlug: "oro",
    nextTierName: "Oro",
    pointsToReach,
  });

  it("keeps only sections 30 pts or less away, closest first", () => {
    const result = closeToNextWithin([
      item(1, "Club Orión", 12),
      item(2, "Club Vega", 31),
      item(3, "Club Atlas", 30),
      item(4, "Club Lira", 1),
      item(5, "Club Sirio", 1333),
    ]);
    expect(result.map((entry) => entry.sectionId)).toEqual([4, 1, 3]);
  });

  it("caps the list", () => {
    const items = [5, 4, 3, 2, 1].map((points) => item(points, `Club ${points}`, points));
    expect(closeToNextWithin(items, 2).map((entry) => entry.pointsToReach)).toEqual([1, 2]);
  });
});

describe("sectionScoreState", () => {
  it("tells a calculated section without counted members from one never calculated", () => {
    expect(
      sectionScoreState({ composite_score_pct: 64.2, composite_calculated_at: "2026-10-30T10:00:00Z", active_enrollment_count: 12 }),
    ).toBe("scored");
    expect(
      sectionScoreState({ composite_score_pct: null, composite_calculated_at: "2026-10-30T10:00:00Z", active_enrollment_count: 0 }),
    ).toBe("noMembers");
    expect(sectionScoreState({ composite_score_pct: null, composite_calculated_at: null, active_enrollment_count: 0 })).toBe(
      "notCalculated",
    );
  });
});

describe("sectionsNeedUnion", () => {
  it("asks only the super admin to pick a union, at «Todo» or at a division", () => {
    expect(sectionsNeedUnion("all", "all")).toBe(true);
    expect(sectionsNeedUnion("division", "all")).toBe(true);
    expect(sectionsNeedUnion("union", "all")).toBe(false);
  });

  it("lists the whole division for a division actor at its own division", () => {
    expect(sectionsNeedUnion("division", "division")).toBe(false);
    expect(sectionsNeedUnion("union", "division")).toBe(false);
    expect(sectionsNeedUnion("union", "union")).toBe(false);
    expect(sectionsNeedUnion("local_field", "local_field")).toBe(false);
  });
});

describe("Configuración modal hrefs", () => {
  const TIERS = "/dashboard/annual-folders/ranking-config/tiers";

  it("carry tab=config and the level and filters, so the tab stays selected behind the modal", () => {
    const href = configModalHref(TIERS, { level: "union", divisionId: 1, unionId: 9 }, { clubTypeId: 2, yearId: 2026 });
    expect(href).toBe(`${TIERS}?tab=config&division_id=1&union_id=9&club_type_id=2&year_id=2026`);
    expect(new URLSearchParams(href.split("?")[1]).get("tab")).toBe("config");
    expect(configModalHref("/dashboard/annual-folders/ranking-config/new", { level: "all" }, { clubTypeId: 2, yearId: 2026 })).toBe(
      "/dashboard/annual-folders/ranking-config/new?tab=config&club_type_id=2&year_id=2026",
    );
  });

  it("return a direct load to Configuración with the same level and filters", () => {
    const href = configModalHref(TIERS, { level: "local_field", divisionId: 1, unionId: 9, localFieldId: 3 }, { clubTypeId: 2, yearId: 2026 });
    const back = "/dashboard/annual-folders/rankings?tab=config&division_id=1&union_id=9&local_field_id=3&club_type_id=2&year_id=2026";
    expect(configReturnHref(new URLSearchParams(href.split("?")[1]))).toBe(back);
    expect(configReturnHref({ division_id: "1", union_id: "9", local_field_id: "3", club_type_id: "2", year_id: "2026" })).toBe(back);
    expect(configReturnHref(null)).toBe("/dashboard/annual-folders/rankings?tab=config");
  });
});
