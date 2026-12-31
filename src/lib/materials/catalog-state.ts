import type { ListInventoryV2Query } from "@/lib/api/materials";
import type {
  MaterialCatalogCategoryCount,
  MaterialInventoryProduct,
  MaterialStockMode,
} from "@/lib/types/materials";
import { MATERIALS_LOW_STOCK_MAX } from "@/lib/materials/order-state";

// ─── Catalog URL (contract §5.1) ─────────────────────────────────────────────
// /dashboard/materials/catalog?tab=products|categories&field=&cat=&program=&stock=&active=&q=&page=

export type CatalogTab = "products" | "categories";
export type CatalogStockFilter = "agotado" | "pocas";
export type CatalogActiveFilter = "true" | "false" | "all";

export type CatalogState = {
  tab: CatalogTab;
  field: number | null;
  cat: string | null;
  program: number | null;
  stock: CatalogStockFilter | null;
  /** Default «Activos». */
  active: CatalogActiveFilter;
  q: string;
  page: number;
};

/** C1 allows 500 rows when the reach is one field (100 otherwise): one page covers a field's catalog. */
export const CATALOG_PAGE_SIZE = 500;
export const CATALOG_PROGRAM_IDS = [1, 2, 3] as const;

type RawParams = Record<string, string | string[] | undefined>;

function first(raw: string | string[] | undefined): string | undefined {
  return Array.isArray(raw) ? raw[0] : raw;
}

function positiveInt(raw: string | undefined): number | null {
  if (!raw || !/^\d+$/.test(raw)) return null;
  const n = Number.parseInt(raw, 10);
  return n >= 1 ? n : null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Reads the catalog URL; unknown values fall back to the defaults. */
export function parseCatalogParams(raw: RawParams): CatalogState {
  const stock = first(raw.stock);
  const active = first(raw.active);
  const cat = first(raw.cat)?.trim() ?? "";
  const program = positiveInt(first(raw.program));
  return {
    tab: first(raw.tab) === "categories" ? "categories" : "products",
    field: positiveInt(first(raw.field)),
    cat: UUID.test(cat) ? cat : null,
    program: program !== null && (CATALOG_PROGRAM_IDS as readonly number[]).includes(program) ? program : null,
    stock: stock === "agotado" || stock === "pocas" ? stock : null,
    active: active === "false" || active === "all" ? active : "true",
    q: (first(raw.q) ?? "").trim(),
    page: positiveInt(first(raw.page)) ?? 1,
  };
}

/** Any filter of the products tab away from its default (the field is not a filter). */
export function catalogFiltered(state: CatalogState): boolean {
  return Boolean(state.cat || state.program !== null || state.stock || state.active !== "true" || state.q);
}

/** C1 query of the products tab: grouped by category, agotados and pocas first. */
export function catalogQuery(state: CatalogState): ListInventoryV2Query {
  return {
    sort: "catalog",
    active: state.active,
    page: state.page,
    pageSize: CATALOG_PAGE_SIZE,
    ...(state.field !== null ? { local_field_id: state.field } : {}),
    ...(state.cat ? { cat: state.cat } : {}),
    ...(state.program !== null ? { club_type_id: state.program } : {}),
    ...(state.stock ? { stock: state.stock } : {}),
    ...(state.q ? { q: state.q } : {}),
  };
}

/** Next search string after a filter change; any change but the page goes back to page 1. */
export function nextCatalogSearch(current: URLSearchParams, changes: Record<string, string | null>): string {
  const next = new URLSearchParams(current.toString());
  for (const [key, value] of Object.entries(changes)) {
    if (value === null || value === "") next.delete(key);
    else next.set(key, value);
  }
  if (!("page" in changes)) next.delete("page");
  return next.toString();
}

// ─── Grouping ────────────────────────────────────────────────────────────────

export type CatalogGroup = {
  id: string;
  label: string;
  products: MaterialInventoryProduct[];
  /** From `counts.by_category` (the whole filtered set, not only this page). */
  count: { products: number; agotados: number; pocas: number };
};

/** Rows of C1 (`sort=catalog`) grouped by category, in the order the API sends them. */
export function groupCatalogRows(
  rows: readonly MaterialInventoryProduct[],
  byCategory: readonly MaterialCatalogCategoryCount[],
): CatalogGroup[] {
  const counts = new Map(byCategory.map((c) => [c.id, c]));
  const groups = new Map<string, CatalogGroup>();
  for (const row of rows) {
    let group = groups.get(row.cat.id);
    if (!group) {
      const c = counts.get(row.cat.id);
      group = {
        id: row.cat.id,
        label: row.cat.label,
        products: [],
        count: c
          ? { products: c.products, agotados: c.agotados, pocas: c.pocas }
          : { products: 0, agotados: 0, pocas: 0 },
      };
      groups.set(row.cat.id, group);
    }
    group.products.push(row);
  }
  // A category missing from the counts still reads right with what this page holds.
  for (const group of groups.values()) {
    if (!counts.has(group.id)) {
      group.count = {
        products: group.products.length,
        agotados: group.products.filter((p) => p.active && stockLevel(p.stock) === "agotado").length,
        pocas: group.products.filter((p) => p.active && stockLevel(p.stock) === "pocas").length,
      };
    }
  }
  return [...groups.values()];
}

// ─── Stock ───────────────────────────────────────────────────────────────────

export function stockLevel(stock: number): "agotado" | "pocas" | "disponible" {
  if (stock <= 0) return "agotado";
  if (stock <= MATERIALS_LOW_STOCK_MAX) return "pocas";
  return "disponible";
}

/**
 * What the stock popover shows while typing: the result, «Escribe un número entero»
 * or «No puede quedar en negativo». An empty field counts as 0 (nothing to save yet).
 */
export function stockPreview(
  current: number,
  mode: MaterialStockMode,
  raw: string,
): { kind: "ok"; result: number } | { kind: "integer" } | { kind: "negative"; result: number } {
  const text = raw.trim();
  if (text !== "" && !/^\d+$/.test(text)) return { kind: "integer" };
  const qty = text === "" ? 0 : Number.parseInt(text, 10);
  const result = mode === "add" ? current + qty : mode === "subtract" ? current - qty : qty;
  return result < 0 ? { kind: "negative", result } : { kind: "ok", result };
}
