import { describe, expect, it } from "vitest";

import {
  countByView,
  filterInboxOrders,
  parseOrderInboxView,
  pickNextOrderId,
  viewForStatus,
} from "@/lib/camporee-orders/inbox";
import type { CamporeeOrder, CamporeeOrderStatus } from "@/lib/types/camporee-orders";

function order(
  id: string,
  status: CamporeeOrderStatus,
  extra: Partial<CamporeeOrder> = {},
): CamporeeOrder {
  return {
    camporee_order_id: id,
    folio_reference: `PED-${id}`,
    status,
    local_camporee_id: 1,
    union_camporee_id: null,
    created_at: "2026-12-01T10:00:00.000Z",
    modified_at: "2026-12-01T10:00:00.000Z",
    lines: [],
    ...extra,
  } as CamporeeOrder;
}

describe("order inbox", () => {
  it("maps every status to one view", () => {
    expect(viewForStatus("PROOF_SUBMITTED")).toBe("review");
    expect(viewForStatus("PAID")).toBe("deliver");
    expect(viewForStatus("PROOF_REJECTED")).toBe("rejected");
    expect(viewForStatus("ISSUED")).toBe("waiting");
    for (const s of ["DELIVERED", "CANCELLED", "EXPIRED"] as const) {
      expect(viewForStatus(s)).toBe("closed");
    }
  });

  it("counts per view and falls back to the default view", () => {
    const counts = countByView([
      order("a", "PROOF_SUBMITTED"),
      order("b", "EXPIRED"),
      order("c", "DELIVERED"),
    ]);
    expect(counts).toMatchObject({ review: 1, closed: 2, deliver: 0 });
    expect(parseOrderInboxView("nope")).toBe("review");
    expect(parseOrderInboxView("closed")).toBe("closed");
  });

  it("filters by view, query and camporee; review is oldest first", () => {
    const orders = [
      order("a", "PROOF_SUBMITTED", { modified_at: "2026-12-03T10:00:00.000Z" }),
      order("b", "PROOF_SUBMITTED", {
        modified_at: "2026-12-02T10:00:00.000Z",
        local_camporee_id: null,
        union_camporee_id: 9,
      }),
      order("c", "PAID"),
    ];
    const names = (o: CamporeeOrder) => (o.camporee_order_id === "a" ? "Club Orión" : "Otro");
    const ids = (rows: CamporeeOrder[]) => rows.map((r) => r.camporee_order_id);
    const base = { view: "review" as const, query: "", camporee: null };
    expect(ids(filterInboxOrders(orders, base, names))).toEqual(["b", "a"]);
    expect(ids(filterInboxOrders(orders, { ...base, query: "orion" }, names))).toEqual(["a"]);
    expect(ids(filterInboxOrders(orders, { ...base, camporee: "u:9" }, names))).toEqual(["b"]);
  });

  it("picks the following order, else the previous, else none", () => {
    const rows = [{ camporee_order_id: "a" }, { camporee_order_id: "b" }, { camporee_order_id: "c" }];
    expect(pickNextOrderId(rows, "a")).toBe("b");
    expect(pickNextOrderId(rows, "c")).toBe("b");
    expect(pickNextOrderId([{ camporee_order_id: "a" }], "a")).toBeNull();
  });
});
