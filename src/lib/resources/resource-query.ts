import {
  RESOURCE_SORTS,
  RESOURCE_TYPES,
  SCOPE_LEVELS,
  type ResourceListQuery,
  type ResourceSort,
  type ResourceType,
  type ScopeLevel,
} from "@/lib/api/resources";

/*
 * Filters, view and open sheet of Recursos live in the URL (contract §5.1):
 * `?view=deleted`, `?resource=<id>`, `?sheet=categories`, and the filters
 * `search`, `type`, `category`, `scope`, `club_type`, `sort`.
 */

export const RESOURCE_PAGE_SIZE = 30;
export const SEARCH_MAX = 100;

export type ResourceView = "published" | "deleted";
export type ClubTypeFilter = "any" | "none" | number;

export type ResourceFilters = {
  search: string;
  type: ResourceType | null;
  category: number | null;
  scope: ScopeLevel | null;
  clubType: ClubTypeFilter;
  sort: ResourceSort;
};

export const DEFAULT_RESOURCE_FILTERS: ResourceFilters = {
  search: "",
  type: null,
  category: null,
  scope: null,
  clubType: "any",
  sort: "recent",
};

type RawParams = Record<string, string | string[] | undefined> | URLSearchParams;

function read(raw: RawParams, key: string): string | undefined {
  if (raw instanceof URLSearchParams) return raw.get(key) ?? undefined;
  const value = raw[key];
  return Array.isArray(value) ? value[0] : value;
}

function positiveInt(value: string | undefined): number | null {
  if (!value || !/^\d{1,9}$/.test(value)) return null;
  const parsed = Number(value);
  return parsed > 0 ? parsed : null;
}

function oneOf<T extends string>(list: readonly T[], value: string | undefined): T | null {
  return value && (list as readonly string[]).includes(value) ? (value as T) : null;
}

export function parseResourceFilters(raw: RawParams): ResourceFilters {
  const clubRaw = read(raw, "club_type");
  return {
    search: (read(raw, "search") ?? "").trim().slice(0, SEARCH_MAX),
    type: oneOf(RESOURCE_TYPES, read(raw, "type")),
    category: positiveInt(read(raw, "category")),
    scope: oneOf(SCOPE_LEVELS, read(raw, "scope")),
    clubType: clubRaw === "none" ? "none" : (positiveInt(clubRaw) ?? "any"),
    sort: oneOf(RESOURCE_SORTS, read(raw, "sort")) ?? "recent",
  };
}

/** «Eliminados» only for viewers who may delete (and so restore). */
export function parseResourceView(raw: RawParams, canSeeTrash: boolean): ResourceView {
  return canSeeTrash && read(raw, "view") === "deleted" ? "deleted" : "published";
}

/** `?resource=` value: a UUID or a numeric id, nothing else. */
export function parseResourceParam(value: string | null | undefined): string | null {
  if (!value) return null;
  return /^[0-9a-f-]{1,64}$/i.test(value) ? value : null;
}

/** URL entries for the filters; defaults are removed. */
export function filtersToUrl(filters: ResourceFilters): Record<string, string | null> {
  return {
    search: filters.search || null,
    type: filters.type,
    category: filters.category ? String(filters.category) : null,
    scope: filters.scope,
    club_type: filters.clubType === "any" ? null : String(filters.clubType),
    sort: filters.sort === "recent" ? null : filters.sort,
  };
}

/** API query of a page. Eliminados filters by title only. */
export function toListQuery(filters: ResourceFilters, view: ResourceView, page = 1): ResourceListQuery {
  const base = { search: filters.search || undefined, page, limit: RESOURCE_PAGE_SIZE };
  if (view === "deleted") return base;
  return {
    ...base,
    resource_type: filters.type ?? undefined,
    resource_category_id: filters.category ?? undefined,
    scope_level: filters.scope ?? undefined,
    club_type_id: typeof filters.clubType === "number" ? filters.clubType : undefined,
    no_club_type: filters.clubType === "none" || undefined,
    sort: filters.sort,
  };
}

export function filtersKey(filters: ResourceFilters, view: ResourceView): string {
  return JSON.stringify([view, toListQuery(filters, view)]);
}

export function hasActiveFilters(filters: ResourceFilters, view: ResourceView): boolean {
  if (view === "deleted") return Boolean(filters.search);
  return Boolean(
    filters.search || filters.type || filters.category || filters.scope || filters.clubType !== "any",
  );
}
