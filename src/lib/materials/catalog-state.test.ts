import { describe, expect, it } from "vitest";
import type { MaterialInventoryProduct } from "@/lib/types/materials";
import {
  catalogFiltered,
  catalogQuery,
  groupCatalogRows,
  nextCatalogSearch,
  parseCatalogParams,
  stockLevel,
  stockPreview,
} from "./catalog-state";

const CAT_A = "11111111-1111-4111-8111-111111111111";
const CAT_B = "22222222-2222-4222-8222-222222222222";

function product(overrides: Partial<MaterialInventoryProduct> = {}): MaterialInventoryProduct {
  return {
    id: "p-1",
    local_field_id: 3,
    sku: "PAN-001",
    title: "Pañoleta Conquistadores",
    description: null,
    cat: { id: CAT_A, slug: "uniformes", label: "Uniformes" },
    programa: { id: 2, label: "Conquistadores" },
    price_centavos: 12000,
    stock: 10,
    active: true,
    stock_state: "disponible",
    local_field: { local_field_id: 3, name: "Campo Orión" },
    variant_count: 0,
    variants: null,
    ...overrides,
  };
}

describe("parseCatalogParams", () => {
  it("defaults to the stock tab, active products and page 1", () => {
    expect(parseCatalogParams({})).toEqual({
      tab: "products",
      field: null,
      cat: null,
      program: null,
      stock: null,
      active: "true",
      q: "",
      page: 1,
    });
  });

  it("reads every filter and drops unknown values", () => {
    expect(
      parseCatalogParams({ tab: "categories", field: "3", cat: CAT_A, program: "2", stock: "pocas", active: "all", q: " paño ", page: "2" }),
    ).toMatchObject({ tab: "categories", field: 3, cat: CAT_A, program: 2, stock: "pocas", active: "all", q: "paño", page: 2 });
    expect(parseCatalogParams({ cat: "nope", program: "9", stock: "x", active: "x", field: "-1" })).toMatchObject({
      cat: null,
      program: null,
      stock: null,
      active: "true",
      field: null,
    });
  });
});

describe("catalogQuery", () => {
  it("asks C1 for the catalog order and the whole field in one page", () => {
    const q = catalogQuery(parseCatalogParams({ field: "3", stock: "agotado", program: "1", q: "gorra" }));
    expect(q).toEqual({
      sort: "catalog",
      active: "true",
      page: 1,
      pageSize: 500,
      local_field_id: 3,
      stock: "agotado",
      club_type_id: 1,
      q: "gorra",
    });
  });

  it("the field is not a filter: «Limpiar filtros» keeps it", () => {
    expect(catalogFiltered(parseCatalogParams({ field: "3" }))).toBe(false);
    expect(catalogFiltered(parseCatalogParams({ field: "3", active: "all" }))).toBe(true);
  });

  it("a filter change goes back to page 1", () => {
    expect(nextCatalogSearch(new URLSearchParams("field=3&page=4"), { stock: "pocas" })).toBe("field=3&stock=pocas");
    expect(nextCatalogSearch(new URLSearchParams("field=3"), { page: "2" })).toBe("field=3&page=2");
  });
});

describe("groupCatalogRows", () => {
  it("groups in the API order and takes the counts from counts.by_category", () => {
    const rows = [
      product({ id: "a1", stock: 0 }),
      product({ id: "a2", stock: 3 }),
      product({ id: "b1", cat: { id: CAT_B, slug: "insignias", label: "Insignias" } }),
    ];
    const groups = groupCatalogRows(rows, [
      { id: CAT_A, label: "Uniformes", slug: "uniformes", sort_order: 1, products: 7, agotados: 2, pocas: 1 },
      { id: CAT_B, label: "Insignias", slug: "insignias", sort_order: 2, products: 1, agotados: 0, pocas: 0 },
    ]);
    expect(groups.map((g) => [g.label, g.products.map((p) => p.id), g.count])).toEqual([
      ["Uniformes", ["a1", "a2"], { products: 7, agotados: 2, pocas: 1 }],
      ["Insignias", ["b1"], { products: 1, agotados: 0, pocas: 0 }],
    ]);
  });

  it("falls back to the rows when a category has no count", () => {
    const groups = groupCatalogRows([product({ stock: 0 }), product({ id: "x", stock: 4 }), product({ id: "y", stock: 0, active: false })], []);
    expect(groups[0]!.count).toEqual({ products: 3, agotados: 1, pocas: 1 });
  });
});

describe("stock", () => {
  it("0 is Agotado, 1..5 Pocas", () => {
    expect([0, 1, 5, 6].map(stockLevel)).toEqual(["agotado", "pocas", "pocas", "disponible"]);
  });

  it("previews Sumar, Restar and Fijar", () => {
    expect(stockPreview(4, "add", "6")).toEqual({ kind: "ok", result: 10 });
    expect(stockPreview(4, "subtract", "3")).toEqual({ kind: "ok", result: 1 });
    expect(stockPreview(4, "set", "12")).toEqual({ kind: "ok", result: 12 });
    expect(stockPreview(4, "add", "")).toEqual({ kind: "ok", result: 4 });
  });

  it("refuses a negative result and anything but a whole number", () => {
    expect(stockPreview(4, "subtract", "5")).toEqual({ kind: "negative", result: -1 });
    expect(stockPreview(4, "add", "2.5")).toEqual({ kind: "integer" });
    expect(stockPreview(4, "add", "-2")).toEqual({ kind: "integer" });
  });
});
