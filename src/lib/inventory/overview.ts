// Pure rules of «Inventario de clubes» (landing and club page).

import {
  INVENTORY_CONDITIONS,
  type InventoryClubOverview,
  type InventoryCondition,
  type InventoryOverviewItem,
  type InventoryOverviewSection,
  type InventorySummaryClub,
} from "@/lib/api/inventory";
import { positiveIntParam } from "@/lib/inventory/routes";

/** Rows shown in «Piden atención» before «Ver todos». */
export const INVENTORY_ATTENTION_PREVIEW = 5;
/** Clubs per page of «Todos los clubes» (client pagination). */
export const INVENTORY_CLUBS_PAGE_SIZE = 50;

export function foldText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

/** `value_estimated` arrives as a decimal string ("1250.50"). */
export function parseDecimal(value: string | number | null | undefined): number {
  if (value === null || value === undefined || value === "") return 0;
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

/** Items in Regular or Malo. */
export function attentionItems(counts: { regular: number; bad: number }): number {
  return counts.regular + counts.bad;
}

/** First the clubs with items in Regular or Malo, then the larger inventories, then by name. */
export function sortSummaryClubs(clubs: readonly InventorySummaryClub[]): InventorySummaryClub[] {
  return [...clubs].sort(
    (a, b) =>
      attentionItems(b) - attentionItems(a) || b.items - a.items || a.name.localeCompare(b.name, "es"),
  );
}

export function filterSummaryClubs(
  clubs: readonly InventorySummaryClub[],
  q: string,
): InventorySummaryClub[] {
  const needle = foldText(q);
  if (!needle) return [...clubs];
  return clubs.filter((club) => foldText(club.name).includes(needle));
}

/** Local Fields present in the summary, by name (the field select of multi-field readers). */
export function summaryFields(
  clubs: readonly InventorySummaryClub[],
): Array<{ local_field_id: number; name: string }> {
  const byId = new Map<number, string>();
  for (const club of clubs) byId.set(club.local_field.local_field_id, club.local_field.name);
  return [...byId.entries()]
    .map(([local_field_id, name]) => ({ local_field_id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
}

// ─── Club page ────────────────────────────────────────────────────────────────

export type InventoryClubParams = {
  /** Section to jump to on load. */
  section: number | null;
  /** Item whose sheet is open. */
  item: number | null;
  q: string;
  condition: InventoryCondition | null;
  cat: number | null;
};

type RawParams = Record<string, string | string[] | undefined>;

export function parseClubParams(raw: RawParams): InventoryClubParams {
  const q = Array.isArray(raw.q) ? raw.q[0] : raw.q;
  const condition = Array.isArray(raw.condition) ? raw.condition[0] : raw.condition;
  return {
    section: positiveIntParam(raw.section),
    item: positiveIntParam(raw.item),
    q: typeof q === "string" ? q.trim().slice(0, 100) : "",
    condition: INVENTORY_CONDITIONS.includes(condition as InventoryCondition)
      ? (condition as InventoryCondition)
      : null,
    cat: positiveIntParam(raw.cat),
  };
}

export function hasClubFilters(params: Pick<InventoryClubParams, "q" | "condition" | "cat">): boolean {
  return params.q !== "" || params.condition !== null || params.cat !== null;
}

/** Value of a record: the API stores the value of one piece. Null when it has none. */
export function itemValue(item: Pick<InventoryOverviewItem, "estimated_value" | "amount">): number | null {
  if (item.estimated_value === null || item.estimated_value === undefined) return null;
  return Number(item.estimated_value) * item.amount;
}

const CONDITION_RANK: Record<InventoryCondition, number> = { malo: 0, regular: 1, bueno: 2 };

/** Malo first, then Regular, then Bueno; by name inside each. */
export function sortItems(items: readonly InventoryOverviewItem[]): InventoryOverviewItem[] {
  return [...items].sort(
    (a, b) => CONDITION_RANK[a.condition] - CONDITION_RANK[b.condition] || a.name.localeCompare(b.name, "es"),
  );
}

function matchesQuery(item: InventoryOverviewItem, needle: string): boolean {
  if (!needle) return true;
  return foldText([item.name, item.serial_number, item.location, item.assigned_to].filter(Boolean).join(" ")).includes(
    needle,
  );
}

export function filterItems(
  items: readonly InventoryOverviewItem[],
  params: Pick<InventoryClubParams, "q" | "condition" | "cat">,
): InventoryOverviewItem[] {
  const needle = foldText(params.q);
  return items.filter(
    (item) =>
      matchesQuery(item, needle) &&
      (params.condition === null || item.condition === params.condition) &&
      (params.cat === null || item.inventory_category_id === params.cat),
  );
}

export type ConditionCounts = Record<"all" | InventoryCondition, number>;

/** Counts of the condition segment: they follow search and category, never the condition itself. */
export function conditionCounts(
  sections: readonly InventoryOverviewSection[],
  params: Pick<InventoryClubParams, "q" | "cat">,
): ConditionCounts {
  const counts: ConditionCounts = { all: 0, bueno: 0, regular: 0, malo: 0 };
  for (const section of sections) {
    for (const item of filterItems(section.items, { ...params, condition: null })) {
      counts.all += 1;
      counts[item.condition] += 1;
    }
  }
  return counts;
}

export type CategoryOption = { id: number; name: string };

/** Categories used by the club's items, by name. */
export function categoryOptions(sections: readonly InventoryOverviewSection[]): CategoryOption[] {
  const byId = new Map<number, string>();
  for (const section of sections) {
    for (const item of section.items) {
      if (item.inventory_category_id > 0) {
        byId.set(item.inventory_category_id, item.category?.name ?? "");
      }
    }
  }
  return [...byId.entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
}

export type CategoryGroup = {
  id: number;
  /** Null when the API did not send the category name. */
  name: string | null;
  items: InventoryOverviewItem[];
  counts: { items: number; bad: number; regular: number };
};

/** Rows of a section block: one group per category (by name), items Malo → Regular → Bueno. */
export function groupByCategory(items: readonly InventoryOverviewItem[]): CategoryGroup[] {
  const groups = new Map<number, CategoryGroup>();
  for (const item of items) {
    const id = item.inventory_category_id;
    let group = groups.get(id);
    if (!group) {
      group = { id, name: item.category?.name ?? null, items: [], counts: { items: 0, bad: 0, regular: 0 } };
      groups.set(id, group);
    }
    group.items.push(item);
    group.counts.items += 1;
    if (item.condition === "malo") group.counts.bad += 1;
    if (item.condition === "regular") group.counts.regular += 1;
  }
  return [...groups.values()]
    .map((group) => ({ ...group, items: sortItems(group.items) }))
    .sort((a, b) => (a.name ?? "").localeCompare(b.name ?? "", "es"));
}

export function countFilteredItems(
  sections: readonly InventoryOverviewSection[],
  params: Pick<InventoryClubParams, "q" | "condition" | "cat">,
): number {
  return sections.reduce((sum, section) => sum + filterItems(section.items, params).length, 0);
}

export function findOverviewItem(
  overview: InventoryClubOverview,
  itemId: number | null,
): { item: InventoryOverviewItem; section: InventoryOverviewSection } | null {
  if (itemId === null) return null;
  for (const section of overview.sections) {
    const item = section.items.find((candidate) => candidate.inventory_id === itemId);
    if (item) return { item, section };
  }
  return null;
}
