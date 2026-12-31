import { describe, expect, it } from "vitest";

import {
  activeInCategory,
  dependentsOf,
  filterAchievements,
  groupByCategory,
  moveCategoryUp,
  readMemberCounts,
  summarizeAchievements,
  toAchievementRow,
  toAchievementRows,
  toCategoryRows,
  type AchievementRow,
  type CategoryRow,
} from "./admin-list";

function row(overrides: Partial<AchievementRow>): AchievementRow {
  return {
    id: 1,
    name: "Primer Paso",
    description: "",
    type: "THRESHOLD",
    tier: "BRONZE",
    points: 10,
    secret: false,
    active: true,
    categoryId: 1,
    prerequisiteId: null,
    prerequisiteName: null,
    criteria: null,
    badgeImageUrl: null,
    earnedCount: 0,
    inProgressCount: 0,
    scope: "GLOBAL",
    repeatable: false,
    maxRepeats: null,
    ...overrides,
  };
}

const cat = (id: number, order = id): CategoryRow => ({
  id,
  name: `Cat ${id}`,
  description: "",
  icon: null,
  order,
  active: true,
});

describe("toAchievementRow", () => {
  it("maps the admin list item including the member counts", () => {
    const mapped = toAchievementRow({
      achievement_id: 12,
      name: "Coleccionista",
      description: "Valida 15 especialidades.",
      type: "THRESHOLD",
      tier: "SILVER",
      points: 25,
      category_id: 2,
      prerequisite_id: 11,
      prerequisite: { achievement_id: 11, name: "Primera Especialidad" },
      criteria: { event: "honor.validated", operator: "gte", target: 15 },
      earned_count: 58,
      in_progress_count: 190,
      active: true,
    });
    expect(mapped).toMatchObject({
      id: 12,
      categoryId: 2,
      prerequisiteId: 11,
      prerequisiteName: "Primera Especialidad",
      earnedCount: 58,
      inProgressCount: 190,
      secret: false,
    });
  });

  it("returns null without an id and treats a missing active flag as on", () => {
    expect(toAchievementRow({ name: "x" })).toBeNull();
    expect(toAchievementRow({ id: 3, name: "x" })?.active).toBe(true);
    expect(toAchievementRow({ id: 3, name: "x", active: false })?.active).toBe(false);
  });

  it("keeps the counts mapping in one place", () => {
    expect(readMemberCounts({ earned_count: 4 })).toEqual({ earned: 4, inProgress: 0 });
    expect(readMemberCounts({ earnedCount: 5, inProgressCount: 2 })).toEqual({ earned: 5, inProgress: 2 });
    expect(readMemberCounts({})).toEqual({ earned: 0, inProgress: 0 });
  });
});

describe("list payloads", () => {
  it("reads the wrapped list and orders categories", () => {
    const rows = toAchievementRows({ data: { data: [{ achievement_id: 1, name: "a" }] } });
    expect(rows).toHaveLength(1);
    const cats = toCategoryRows({
      data: [
        { achievement_category_id: 2, name: "B", display_order: 2 },
        { achievement_category_id: 1, name: "A", display_order: 1 },
      ],
    });
    expect(cats.map((c) => c.name)).toEqual(["A", "B"]);
  });
});

describe("views", () => {
  const rows = [
    row({ id: 1, name: "Primer Paso", categoryId: 1 }),
    row({ id: 2, name: "Coleccionista", categoryId: 2, prerequisiteId: 1 }),
    row({ id: 3, name: "Apagado", categoryId: 2, active: false }),
    row({ id: 4, name: "Huérfano", categoryId: 99 }),
  ];

  it("filters by tab and search", () => {
    expect(filterAchievements(rows, { show: "on", query: "" }).map((r) => r.id)).toEqual([1, 2, 4]);
    expect(filterAchievements(rows, { show: "off", query: "" }).map((r) => r.id)).toEqual([3]);
    expect(filterAchievements(rows, { show: "on", query: "cole" }).map((r) => r.id)).toEqual([2]);
  });

  it("groups by category in order and appends the ones without a known category", () => {
    const sections = groupByCategory(rows.filter((r) => r.active), [cat(1), cat(2), cat(3)], "Sin categoría");
    expect(sections.map((s) => [s.category.id, s.rows.map((r) => r.id)])).toEqual([
      [1, [1]],
      [2, [2]],
      [0, [4]],
    ]);
  });

  it("finds active dependents", () => {
    expect(dependentsOf(rows, 1).map((r) => r.id)).toEqual([2]);
    expect(dependentsOf([...rows, row({ id: 5, prerequisiteId: 1, active: false })], 1)).toHaveLength(1);
  });

  it("summarises for the Resumen", () => {
    const summary = summarizeAchievements([
      row({ id: 1, earnedCount: 10 }),
      row({ id: 2, name: "Top", earnedCount: 400 }),
      row({ id: 3, active: false, earnedCount: 900 }),
    ]);
    expect(summary).toEqual({ active: 2, inactive: 1, mostEarned: { name: "Top", count: 400 } });
    expect(summarizeAchievements([row({})]).mostEarned).toBeNull();
  });

  it("counts active achievements per category (blocks deleting it)", () => {
    expect(activeInCategory(rows, 2)).toBe(1);
    expect(activeInCategory(rows, 3)).toBe(0);
  });

  it("moves a category up one place", () => {
    expect(moveCategoryUp([cat(1), cat(2), cat(3)], 3).map((c) => c.id)).toEqual([1, 3, 2]);
    expect(moveCategoryUp([cat(1), cat(2)], 1).map((c) => c.id)).toEqual([1, 2]);
  });
});
