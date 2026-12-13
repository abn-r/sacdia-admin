/** Route bases of the Materiales module (pure constants, safe for server and client). */
export const MATERIALS_ORDERS_HREF = "/dashboard/materials/orders";
export const MATERIALS_CATALOG_HREF = "/dashboard/materials/catalog";
export const MATERIALS_CATEGORIES_HREF = `${MATERIALS_CATALOG_HREF}/categories`;
/** «Cobro y entrega» (built by package P2). */
export const MATERIALS_COLLECTION_HREF = "/dashboard/materials/collection";

/** Full page of one order. Always the UUID, never the folio. */
export function materialOrderHref(orderId: string): string {
  return `${MATERIALS_ORDERS_HREF}/${encodeURIComponent(orderId)}`;
}

/** «Cobro y entrega», optionally opened on one Local Field. */
export function materialsCollectionHref(localFieldId?: number | null): string {
  return localFieldId != null
    ? `${MATERIALS_COLLECTION_HREF}?field=${localFieldId}`
    : MATERIALS_COLLECTION_HREF;
}

/**
 * Target of the old config routes (`/materials/config`, `/configuration/local-field/*`):
 * «Cobro y entrega», keeping their `local_field_id` as `field`.
 */
export function legacyCollectionHref(raw: Record<string, string | string[] | undefined>): string {
  const value = raw["local_field_id"];
  const id = typeof value === "string" ? Number.parseInt(value, 10) : Number.NaN;
  return materialsCollectionHref(Number.isInteger(id) && id > 0 ? id : null);
}

export type MaterialOrdersListParams = {
  tab?: string;
  step?: string;
  closed?: string;
  q?: string;
};

/** Orders list with the given query (empty values are dropped). */
export function materialOrdersHref(params: MaterialOrdersListParams = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string" && value) search.set(key, value);
  }
  const qs = search.toString();
  return qs ? `${MATERIALS_ORDERS_HREF}?${qs}` : MATERIALS_ORDERS_HREF;
}
