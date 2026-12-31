import { describe, expect, it } from "vitest";
import {
  approveBlock,
  cancelConsequence,
  daysSince,
  hasListFilters,
  isLate,
  isUuid,
  legacyInboxParams,
  linesThatFit,
  nextOrdersSearch,
  orderNextStep,
  ordersListQuery,
  parseOrdersListParams,
  shortLines,
} from "./order-state";
import { daysAgo, line, NOW, order } from "./test-fixtures";

describe("Pedidos list URL", () => {
  it("defaults to Te toca, page 1, 20 rows", () => {
    expect(parseOrdersListParams({})).toEqual({
      tab: "todo",
      step: null,
      closed: null,
      field: null,
      club: null,
      entrega: null,
      q: "",
      page: 1,
      pageSize: 20,
    });
  });

  it("keeps step and entrega only in Te toca, closed only in Cerrados", () => {
    const todo = parseOrdersListParams({ tab: "todo", step: "receipt", entrega: "envio", closed: "cancelada" });
    expect(todo).toMatchObject({ step: "receipt", entrega: "envio", closed: null });
    const closed = parseOrdersListParams({ tab: "closed", step: "receipt", entrega: "envio", closed: "cancelada" });
    expect(closed).toMatchObject({ step: null, entrega: null, closed: "cancelada" });
  });

  it("falls back on unknown values", () => {
    expect(
      parseOrdersListParams({ tab: "inbox", step: "pay", page: "-2", pageSize: "37", field: "x", club: "7" }),
    ).toMatchObject({ tab: "todo", step: null, page: 1, pageSize: 20, field: null, club: 7 });
    expect(parseOrdersListParams({ pageSize: "100", page: "3" })).toMatchObject({ pageSize: 100, page: 3 });
  });

  it("maps the state to the O1 query", () => {
    const state = parseOrdersListParams({
      tab: "todo",
      step: "review",
      field: "3",
      club: "7",
      entrega: "recoger",
      q: " SOL2026 ",
      page: "2",
      pageSize: "50",
    });
    expect(ordersListQuery(state)).toEqual({
      queue: "todo",
      step: "review",
      local_field_id: 3,
      club_id: 7,
      entrega: "recoger",
      q: "SOL2026",
      page: 2,
      pageSize: 50,
    });
    expect(ordersListQuery(parseOrdersListParams({ tab: "closed", closed: "entregada" }))).toEqual({
      queue: "closed",
      closed: "entregada",
      page: 1,
      pageSize: 20,
    });
  });

  it("the field select is a scope, not a filter", () => {
    expect(hasListFilters(parseOrdersListParams({ field: "3" }))).toBe(false);
    expect(hasListFilters(parseOrdersListParams({ q: "Orión" }))).toBe(true);
    expect(hasListFilters(parseOrdersListParams({ step: "deliver" }))).toBe(true);
  });

  it("changing a filter drops defaults and resets the page", () => {
    const current = new URLSearchParams("tab=waiting&page=3&q=Orión");
    expect(nextOrdersSearch(current, { club: "7" })).toBe("tab=waiting&q=Ori%C3%B3n&club=7");
    expect(nextOrdersSearch(current, { page: "4" })).toBe("tab=waiting&page=4&q=Ori%C3%B3n");
    expect(nextOrdersSearch(new URLSearchParams("tab=todo&step=review"), { step: "all" })).toBe("");
  });
});

describe("legacy links", () => {
  it("maps the old queue tabs", () => {
    expect(legacyInboxParams("review")).toEqual({ tab: "todo", step: "review" });
    expect(legacyInboxParams("receipts")).toEqual({ tab: "todo", step: "receipt" });
    expect(legacyInboxParams("deliver")).toEqual({ tab: "todo", step: "deliver" });
    expect(legacyInboxParams("closed")).toEqual({ tab: "closed" });
    expect(legacyInboxParams(undefined)).toEqual({});
  });

  it("tells order ids from folios", () => {
    expect(isUuid("0b6f8a52-3c1d-4e7a-9f20-6d1e2a4b8c90")).toBe(true);
    expect(isUuid("SOL20260011")).toBe(false);
  });
});

describe("waiting time", () => {
  it("counts whole days and marks late after 7 days in a Field step", () => {
    expect(daysSince(daysAgo(8), NOW)).toBe(8);
    expect(daysSince(null, NOW)).toBe(0);
    expect(isLate("review", 8)).toBe(true);
    expect(isLate("deliver", 7)).toBe(false);
    expect(isLate("waiting_club", 30)).toBe(false);
  });
});

describe("lines and approval", () => {
  it("offers to mark only the pending lines that fit today's stock", () => {
    const lines = [
      line({ id: "a", qty: 4, stock_today: 10 }),
      line({ id: "b", qty: 12, stock_today: 10 }),
      line({ id: "c", qty: 2, stock_today: 10, disponibilidad: "disponible" }),
    ];
    expect(linesThatFit(lines).map((l) => l.id)).toEqual(["a"]);
  });

  it("flags resolved lines that ask for more than the stock", () => {
    const lines = [
      line({ id: "a", qty: 12, stock_today: 10, disponibilidad: "disponible" }),
      line({ id: "b", qty: 12, qty_disponible: 5, stock_today: 10, disponibilidad: "parcial" }),
    ];
    expect(shortLines(lines).map((l) => l.id)).toEqual(["a"]);
  });

  it("says why approval is unavailable", () => {
    expect(approveBlock(order())).toEqual({ key: "unresolved", count: 1 });
    expect(approveBlock(order({ lines: [line({ disponibilidad: "agotado" })] }))).toEqual({ key: "soldOut" });
    expect(approveBlock(order({ lines: [line({ disponibilidad: "disponible", qty: 20 })] }))).toEqual({ key: "short" });
    expect(
      approveBlock(order({ lines: [line({ disponibilidad: "disponible" })], collection_preview: { account: null, pickup_address: null } })),
    ).toEqual({ key: "noAccount" });
    expect(approveBlock(order({ lines: [line({ disponibilidad: "disponible" })] }))).toBeNull();
    expect(approveBlock(order({ estado: "aprobada", stage: "waiting_club" }))).toBeNull();
  });

  it("names the next step of each state", () => {
    expect(orderNextStep(order())).toEqual({ key: "resolveLines", count: 1 });
    expect(orderNextStep(order({ lines: [line({ disponibilidad: "disponible" })] }))).toEqual({ key: "readyToApprove" });
    expect(orderNextStep(order({ estado: "aprobada", stage: "waiting_club" }))).toEqual({ key: "awaitingReceipt" });
    expect(orderNextStep(order({ estado: "aprobada", stage: "receipt" }))).toEqual({ key: "receiptToConfirm" });
    expect(orderNextStep(order({ estado: "pagada", stage: "deliver", entrega: "envio" }))).toEqual({
      key: "readyToDeliver",
      entrega: "envio",
    });
    expect(orderNextStep(order({ estado: "cancelada", stage: "closed", refund_pending: true }))).toEqual({ key: "refundPending" });
    expect(orderNextStep(order({ estado: "cancelada", stage: "closed", refund_done_at: daysAgo(1) }))).toEqual({ key: "refundDone" });
    expect(orderNextStep(order({ estado: "entregada", stage: "closed" }))).toEqual({ key: "closed" });
  });

  it("knows what cancelling does in each state", () => {
    expect(cancelConsequence("en_revision")).toBe("close");
    expect(cancelConsequence("aprobada")).toBe("restoreStock");
    expect(cancelConsequence("pagada")).toBe("refund");
    expect(cancelConsequence("entregada")).toBeNull();
  });
});
