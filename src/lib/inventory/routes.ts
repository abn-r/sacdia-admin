/** Route builders of «Inventario de clubes» (pure, safe for server and client). */
export const INVENTORY_HREF = "/dashboard/inventory";

type Query = Record<string, string | number | null | undefined>;

function withQuery(path: string, query: Query): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === null || value === undefined || value === "") continue;
    search.set(key, String(value));
  }
  const qs = search.toString();
  return qs ? `${path}?${qs}` : path;
}

/** Landing, optionally narrowed to one Local Field. */
export function inventoryLandingHref(localFieldId?: number | null): string {
  return withQuery(INVENTORY_HREF, { field: localFieldId ?? null });
}

export type InventoryClubQuery = {
  section?: number | null;
  item?: number | null;
  q?: string | null;
  condition?: string | null;
  cat?: number | null;
};

/** One club's page; the URL keeps the section to jump to, the filters and the open item. */
export function inventoryClubHref(clubId: number, query: InventoryClubQuery = {}): string {
  return withQuery(`${INVENTORY_HREF}/clubs/${clubId}`, {
    section: query.section,
    item: query.item,
    q: query.q,
    condition: query.condition,
    cat: query.cat,
  });
}

/** «Registrar artículo» modal over the club page. */
export function inventoryNewHref(clubId: number, sectionId: number): string {
  return withQuery(`${INVENTORY_HREF}/new`, { club: clubId, section: sectionId });
}

/** «Editar…» modal over the club page. */
export function inventoryEditHref(itemId: number, clubId: number, sectionId: number): string {
  return withQuery(`${INVENTORY_HREF}/${itemId}/edit`, { club: clubId, section: sectionId });
}

type RawParams = Record<string, string | string[] | undefined>;

export function positiveIntParam(raw: string | string[] | undefined): number | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== "string" || !/^\d+$/.test(value)) return null;
  const n = Number.parseInt(value, 10);
  return n > 0 ? n : null;
}

/**
 * Old club-context links (`/dashboard/inventory?club=&section=`) now open the
 * club page. Null when the query has no club.
 */
export function legacyInventoryHref(raw: RawParams): string | null {
  const club = positiveIntParam(raw.club);
  if (club === null) return null;
  return inventoryClubHref(club, { section: positiveIntParam(raw.section) });
}
