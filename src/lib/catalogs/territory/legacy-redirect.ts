export const TERRITORY_PATH = "/dashboard/catalogs/territory";

/** Old filter parameter of each per-level page -> the territory selection parameter. */
const LEGACY_PARAMS: ReadonlyArray<readonly [legacy: string, current: string]> = [
  ["districtId", "d"],
  ["localFieldId", "lf"],
  ["unionId", "u"],
];

/**
 * Destination of the old `/dashboard/catalogs/{unions,local-fields,districts,churches}`
 * routes. A filter the old page understood (`unionId`, `localFieldId`, `districtId`)
 * becomes the matching selection; the deepest one wins and brings its ancestors.
 */
export function legacyTerritoryHref(
  searchParams: Record<string, string | string[] | undefined> = {},
): string {
  for (const [legacy, current] of LEGACY_PARAMS) {
    const raw = searchParams[legacy];
    const value = Array.isArray(raw) ? raw[0] : raw;
    if (value && /^\d+$/.test(value)) return `${TERRITORY_PATH}?${current}=${value}`;
  }
  return TERRITORY_PATH;
}
