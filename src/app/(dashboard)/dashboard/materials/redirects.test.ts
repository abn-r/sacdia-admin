import { beforeEach, describe, expect, it, vi } from "vitest";

const { redirect } = vi.hoisted(() => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));
vi.mock("next/navigation", () => ({ redirect }));

const { listOrdersV2 } = vi.hoisted(() => ({ listOrdersV2: vi.fn() }));
vi.mock("@/lib/api/materials", () => ({ listOrdersV2 }));

import CategoriesRedirect from "./categories/page";
import ConfigRedirect from "./config/page";
import DeliveryRedirect from "../configuration/local-field/delivery/page";
import PaymentMethodsRedirect from "../configuration/local-field/payment-methods/page";
import InboxRedirect from "./inbox/page";
import InventoryRedirect from "./inventory/page";
import MaterialsIndex from "./page";
import ReceiptsRedirect from "./receipts/page";
import ReceiptDetailRedirect from "./receipts/[folio]/page";
import RequestRedirect from "./request/[folio]/page";

const ORDER_ID = "0b6f8a52-3c1d-4e7a-9f20-6d1e2a4b8c90";
const OTHER_ID = "5d2c9e14-7a3b-4f60-8e11-2b9c4d6a7f03";

async function target(run: () => unknown): Promise<string> {
  try {
    await run();
  } catch (error) {
    return (error as Error).message.replace("NEXT_REDIRECT:", "");
  }
  throw new Error("expected a redirect");
}

beforeEach(() => {
  redirect.mockClear();
  listOrdersV2.mockReset();
});

function hits(...rows: Array<{ id: string; folio: string }>) {
  return {
    data: rows.map((r) => ({ id: r.id, folio_referencia: r.folio })),
    total: rows.length,
    page: 1,
    pageSize: 2,
  };
}

describe("Materiales legacy routes", () => {
  it("Materiales opens Pedidos", async () => {
    expect(await target(() => MaterialsIndex())).toBe("/dashboard/materials/orders");
  });

  it.each([
    [{}, "/dashboard/materials/orders"],
    [{ tab: "review" }, "/dashboard/materials/orders?tab=todo&step=review"],
    [{ tab: "receipts" }, "/dashboard/materials/orders?tab=todo&step=receipt"],
    [{ tab: "deliver" }, "/dashboard/materials/orders?tab=todo&step=deliver"],
    [{ tab: "closed" }, "/dashboard/materials/orders?tab=closed"],
    [{ tab: "closed", closed: "cancelada" }, "/dashboard/materials/orders?tab=closed&closed=cancelada"],
    [{ tab: "review", q: "Orión" }, "/dashboard/materials/orders?tab=todo&step=review&q=Ori%C3%B3n"],
    [{ tab: "nope" }, "/dashboard/materials/orders"],
  ])("the old queue %o lands on %s", async (params, href) => {
    expect(await target(() => InboxRedirect({ searchParams: Promise.resolve(params) }))).toBe(href);
  });

  it("Comprobantes is the «Confirmar comprobante» step of Te toca", async () => {
    expect(await target(() => ReceiptsRedirect({ searchParams: Promise.resolve({}) }))).toBe(
      "/dashboard/materials/orders?tab=todo&step=receipt",
    );
    expect(await target(() => ReceiptsRedirect({ searchParams: Promise.resolve({ q: "SOL2026" }) }))).toBe(
      "/dashboard/materials/orders?tab=todo&step=receipt&q=SOL2026",
    );
  });

  it("an order id opens the order without searching", async () => {
    expect(await target(() => RequestRedirect({ params: Promise.resolve({ folio: ORDER_ID }) }))).toBe(
      `/dashboard/materials/orders/${ORDER_ID}`,
    );
    expect(await target(() => ReceiptDetailRedirect({ params: Promise.resolve({ folio: ORDER_ID }) }))).toBe(
      `/dashboard/materials/orders/${ORDER_ID}`,
    );
    expect(listOrdersV2).not.toHaveBeenCalled();
  });

  it("a folio with exactly one hit in the reach opens that order", async () => {
    listOrdersV2.mockResolvedValue(hits({ id: ORDER_ID, folio: "SOL20260011" }));
    expect(await target(() => RequestRedirect({ params: Promise.resolve({ folio: "SOL20260011" }) }))).toBe(
      `/dashboard/materials/orders/${ORDER_ID}`,
    );
    expect(listOrdersV2).toHaveBeenCalledWith({ q: "SOL20260011", page: 1, pageSize: 2 });
  });

  it("a folio found in two fields, or none, lands on Cerrados with the search", async () => {
    listOrdersV2.mockResolvedValue(
      hits({ id: ORDER_ID, folio: "SOL20260011" }, { id: OTHER_ID, folio: "SOL20260011" }),
    );
    expect(await target(() => ReceiptDetailRedirect({ params: Promise.resolve({ folio: "SOL20260011" }) }))).toBe(
      "/dashboard/materials/orders?tab=closed&q=SOL20260011",
    );
    listOrdersV2.mockResolvedValue(hits());
    expect(await target(() => RequestRedirect({ params: Promise.resolve({ folio: "SOL20269999" }) }))).toBe(
      "/dashboard/materials/orders?tab=closed&q=SOL20269999",
    );
  });

  it("a failed folio lookup still lands on the list with the search", async () => {
    listOrdersV2.mockRejectedValue(new Error("offline"));
    expect(await target(() => RequestRedirect({ params: Promise.resolve({ folio: "SOL20260011" }) }))).toBe(
      "/dashboard/materials/orders?tab=closed&q=SOL20260011",
    );
  });

  it("Inventario and Categorías join Catálogo", async () => {
    expect(await target(() => InventoryRedirect({ searchParams: Promise.resolve({}) }))).toBe(
      "/dashboard/materials/catalog",
    );
    expect(
      await target(() => InventoryRedirect({ searchParams: Promise.resolve({ q: "pañoleta", cat: "uniforme" }) })),
    ).toBe("/dashboard/materials/catalog?q=pa%C3%B1oleta&cat=uniforme");
    expect(await target(() => CategoriesRedirect())).toBe("/dashboard/materials/catalog?tab=categories");
  });

  it("Inventario keeps its local_field_id as the catalog field", async () => {
    expect(
      await target(() => InventoryRedirect({ searchParams: Promise.resolve({ local_field_id: "3", q: "pañoleta" }) })),
    ).toBe("/dashboard/materials/catalog?q=pa%C3%B1oleta&field=3");
  });

  it.each([
    ["Configuración de materiales", ConfigRedirect],
    ["Campo local · Métodos de pago", PaymentMethodsRedirect],
    ["Campo local · Entrega", DeliveryRedirect],
  ])("%s lands on Cobro y entrega, keeping the field", async (_name, Page) => {
    expect(await target(() => Page({ searchParams: Promise.resolve({}) }))).toBe("/dashboard/materials/collection");
    expect(await target(() => Page({ searchParams: Promise.resolve({ local_field_id: "3" }) }))).toBe(
      "/dashboard/materials/collection?field=3",
    );
    expect(await target(() => Page({ searchParams: Promise.resolve({ local_field_id: "nope" }) }))).toBe(
      "/dashboard/materials/collection",
    );
  });
});
