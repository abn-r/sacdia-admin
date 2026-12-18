/**
 * Active/inactive split of a catalog list: which tab the URL asks for and the
 * number of the other one. Used by the server pages of the catalogs that are
 * paginated by the API (`?active=true|false` + `page`/`limit`).
 */
import { extractItems, extractMeta } from "@/lib/phase-e-catalogs/fetch-helpers";

type AnyRecord = Record<string, unknown>;

export type CatalogStatus = "active" | "inactive";
export type StatusCounts = { active: number; inactive: number };

/** `?active=false` is the Inactivos tab; anything else is Activos (the default). */
export function readStatus(raw: Record<string, string | string[] | undefined>): CatalogStatus {
  const value = raw.active;
  const first = Array.isArray(value) ? value[0] : value;
  return first === "false" ? "inactive" : "active";
}

/** Keeps the rows of one status, in case the API did not apply the `active` filter. */
export function filterByStatus<T extends AnyRecord>(items: readonly T[], status: CatalogStatus): T[] {
  return items.filter((item) => (item.active !== false) === (status === "active"));
}

export function statusCounts(status: CatalogStatus, currentTotal: number, otherTotal: number): StatusCounts {
  return status === "active"
    ? { active: currentTotal, inactive: otherTotal }
    : { active: otherTotal, inactive: currentTotal };
}

/**
 * Number of rows of the other tab, with the same search and filters as the
 * list. One extra call: the API reports the total of a paginated answer; an
 * API that answers with the whole catalog is counted from its rows (after the
 * page's own local `filter`). Best effort: a failure counts as zero rather
 * than taking the list down.
 */
export async function otherStatusTotal(args: {
  fetchList: (params: Record<string, string | number | boolean>) => Promise<unknown>;
  params: Record<string, string | number | boolean>;
  status: CatalogStatus;
  filter?: (items: AnyRecord[]) => AnyRecord[];
}): Promise<number> {
  const { fetchList, params, status, filter } = args;
  const other: CatalogStatus = status === "active" ? "inactive" : "active";
  try {
    const payload = await fetchList({ ...params, page: 1, active: other === "active" });
    const rows = extractItems(payload);
    const kept = filterByStatus(filter ? filter(rows) : rows, other);
    const meta = extractMeta(payload, 1, rows.length, kept.length);
    return !filter && meta.total > rows.length ? meta.total : kept.length;
  } catch {
    return 0;
  }
}
