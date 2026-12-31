import type { AdminChurch } from "@/lib/catalogs/churches/types";
import type { AdminCountry } from "@/lib/catalogs/countries/types";
import type { AdminDistrict } from "@/lib/catalogs/districts/types";
import type { AdminLocalField } from "@/lib/catalogs/local-fields/types";
import type { AdminUnion } from "@/lib/catalogs/unions/types";

/** The four levels, top to bottom: the column order and the index into a selection. */
export const LEVELS = ["unions", "localFields", "districts", "churches"] as const;
export type Level = (typeof LEVELS)[number];

/** URL parameter of each level's selected row. */
export const LEVEL_PARAMS = ["u", "lf", "d", "c"] as const;

/** `catalogs-<slug>` screen id of each level (capabilities are checked there). */
export const LEVEL_SCREENS: Record<Level, string> = {
  unions: "catalogs-unions",
  localFields: "catalogs-local-fields",
  districts: "catalogs-districts",
  churches: "catalogs-churches",
};

export type TerritoryData = {
  unions: AdminUnion[];
  localFields: AdminLocalField[];
  districts: AdminDistrict[];
  churches: AdminChurch[];
  countries: AdminCountry[];
};

export type TerritoryRow = {
  level: Level;
  id: number;
  parentId: number | null;
  name: string;
  abbr: string | null;
  active: boolean;
  /** Union only. */
  countryName?: string;
  /** Local field only. */
  timezone?: string | null;
  /** Active clubs under it (local fields, districts, churches). Undefined when the API did not say. */
  clubs?: number;
  /** Active children one level down; computed from the loaded rows when the list has no count. */
  kids: number | null;
};

export type Territory = {
  rows: Record<Level, TerritoryRow[]>;
  byId: Record<Level, Map<number, TerritoryRow>>;
};

/** A selection: the picked row id per level, null where nothing is picked. */
export type Selection = [number | null, number | null, number | null, number | null];

export const EMPTY_SELECTION: Selection = [null, null, null, null];

export function buildTerritory(data: TerritoryData): Territory {
  const countryNames = new Map(data.countries.map((country) => [country.country_id, country.name]));

  const activeKids = <T extends { active: boolean }>(rows: T[], parentOf: (row: T) => number) => {
    const counts = new Map<number, number>();
    for (const row of rows) {
      if (!row.active) continue;
      const parent = parentOf(row);
      counts.set(parent, (counts.get(parent) ?? 0) + 1);
    }
    return counts;
  };
  const lfPerUnion = activeKids(data.localFields, (row) => row.union_id);
  const districtsPerLf = activeKids(data.districts, (row) => row.local_field_id);
  const churchesPerDistrict = activeKids(data.churches, (row) => row.district_id);

  const unions: TerritoryRow[] = data.unions.map((union) => ({
    level: "unions",
    id: union.union_id,
    parentId: null,
    name: union.name,
    abbr: union.abbreviation,
    active: union.active,
    countryName: countryNames.get(union.country_id) ?? `#${union.country_id}`,
    kids: union.active_local_fields_count ?? lfPerUnion.get(union.union_id) ?? 0,
  }));
  const localFields: TerritoryRow[] = data.localFields.map((field) => ({
    level: "localFields",
    id: field.local_field_id,
    parentId: field.union_id,
    name: field.name,
    abbr: field.abbreviation,
    active: field.active,
    timezone: field.timezone ?? null,
    ...(field.active_clubs_count !== undefined ? { clubs: field.active_clubs_count } : {}),
    kids: field.active_districts_count ?? districtsPerLf.get(field.local_field_id) ?? 0,
  }));
  const districts: TerritoryRow[] = data.districts.map((district) => ({
    level: "districts",
    id: district.district_id,
    parentId: district.local_field_id,
    name: district.name,
    abbr: null,
    active: district.active,
    ...(district.active_clubs_count !== undefined ? { clubs: district.active_clubs_count } : {}),
    kids: district.active_churches_count ?? churchesPerDistrict.get(district.district_id) ?? 0,
  }));
  const churches: TerritoryRow[] = data.churches.map((church) => ({
    level: "churches",
    id: church.church_id,
    parentId: church.district_id,
    name: church.name,
    abbr: null,
    active: church.active,
    ...(church.active_clubs_count !== undefined ? { clubs: church.active_clubs_count } : {}),
    kids: null,
  }));

  const rows = { unions, localFields, districts, churches };
  const byId = Object.fromEntries(
    LEVELS.map((level) => [level, new Map(rows[level].map((row) => [row.id, row]))]),
  ) as Territory["byId"];
  return { rows, byId };
}

export function levelIndex(level: Level): number {
  return LEVELS.indexOf(level);
}

/** Active rows first, then by name. */
export function compareRows(collator: Intl.Collator) {
  return (a: TerritoryRow, b: TerritoryRow) =>
    Number(b.active) - Number(a.active) || collator.compare(a.name, b.name);
}

/** The rows of a level under the picked parent (all unions at the top). Nothing when the parent is not picked. */
export function rowsUnder(territory: Territory, index: number, selection: Selection): TerritoryRow[] {
  const level = LEVELS[index]!;
  if (index === 0) return territory.rows.unions;
  const parent = selection[index - 1];
  if (parent == null) return [];
  return territory.rows[level].filter((row) => row.parentId === parent);
}

/** Select a row and every ancestor above it; clear what is below. */
export function pathTo(territory: Territory, level: Level, id: number): Selection {
  const selection: Selection = [null, null, null, null];
  let currentLevel: Level = level;
  let currentId: number | null = id;
  for (let index = levelIndex(level); index >= 0 && currentId != null; index--) {
    const row = territory.byId[currentLevel].get(currentId);
    if (!row) break;
    selection[index] = currentId;
    currentId = row.parentId;
    currentLevel = LEVELS[index - 1] ?? currentLevel;
  }
  return selection;
}

/** The selection a URL asks for: the deepest id present wins and brings its ancestors. */
export function selectionFromParams(
  territory: Territory,
  params: { get(name: string): string | null },
): Selection | null {
  for (let index = LEVELS.length - 1; index >= 0; index--) {
    const raw = params.get(LEVEL_PARAMS[index]!);
    const id = raw ? Number(raw) : NaN;
    if (Number.isInteger(id) && id > 0 && territory.byId[LEVELS[index]!].has(id)) {
      return pathTo(territory, LEVELS[index]!, id);
    }
  }
  return null;
}

export function hasSelectionParams(params: { get(name: string): string | null }): boolean {
  return LEVEL_PARAMS.some((name) => params.get(name) !== null);
}

/**
 * Keeps a selection that is still listed: every level must exist under the
 * picked parent, and an inactive row only counts while its level shows inactive
 * rows. The first level that fails clears itself and everything below.
 */
export function resolveSelection(
  territory: Territory,
  selection: Selection,
  showInactive: readonly boolean[],
): Selection {
  const result: Selection = [null, null, null, null];
  for (let index = 0; index < LEVELS.length; index++) {
    const id = selection[index];
    if (id == null) break;
    const row = territory.byId[LEVELS[index]!].get(id);
    if (!row) break;
    if (index > 0 && row.parentId !== result[index - 1]) break;
    if (!row.active && !showInactive[index]) break;
    result[index] = id;
  }
  return result;
}

export function deepestIndex(selection: Selection): number {
  let deepest = -1;
  selection.forEach((id, index) => {
    if (id != null) deepest = index;
  });
  return deepest;
}

export function selectionQuery(selection: Selection): string {
  const params = new URLSearchParams();
  selection.forEach((id, index) => {
    if (id != null) params.set(LEVEL_PARAMS[index]!, String(id));
  });
  return params.toString();
}

export function sameSelection(a: Selection, b: Selection): boolean {
  return a.every((id, index) => id === b[index]);
}

/** Active rows directly under a row (what blocks deactivating it). */
export function activeChildren(territory: Territory, row: TerritoryRow): TerritoryRow[] {
  const next = LEVELS[levelIndex(row.level) + 1];
  if (!next) return [];
  return territory.rows[next].filter((child) => child.parentId === row.id && child.active);
}

/**
 * `useTranslations` typed loosely: the territory messages are addressed by a
 * level key built at runtime (`levels.${level}.blocked`), and next-intl's
 * literal key types blow up the compiler on a union of that size.
 */
export type TerritoryTranslator = (key: string, values?: Record<string, string | number>) => string;
