import { describe, expect, it } from "vitest";

import type { PaymentOrderQueueItem } from "@/lib/api/field-payment-orders";
import {
  EXPIRY_MARK_DAYS,
  LONG_WAIT_DAYS,
  SERVER_TAB,
  countLongWaits,
  countsByTab,
  daysUntil,
  isLongWait,
  orderTiming,
  paginate,
  visiblePaymentOrderTabs,
  waitedDays,
} from "./queue";

const NOW = new Date("2026-12-10T12:00:00.000Z").getTime();
const DAY = 86_400_000;

function item(
  status: PaymentOrderQueueItem["status"],
  extra: Partial<PaymentOrderQueueItem> = {},
): PaymentOrderQueueItem {
  return {
    status,
    waiting_days: 0,
    waiting_since: new Date(NOW).toISOString(),
    expires_at: new Date(NOW + 10 * DAY).toISOString(),
    rejected_expires_at: null,
    ...extra,
  } as PaymentOrderQueueItem;
}

describe("payment order queue helpers", () => {
  it("shows the tabs by what the actor can load", () => {
    expect(
      visiblePaymentOrderTabs({ orders: true, reassignments: true }),
    ).toEqual(["review", "waiting", "rejected", "all", "reassignments"]);
    expect(
      visiblePaymentOrderTabs({ orders: false, reassignments: true }),
    ).toEqual(["reassignments"]);
    expect(
      visiblePaymentOrderTabs({ orders: true, reassignments: false }),
    ).toEqual(["review", "waiting", "rejected", "all"]);
  });

  it("maps UI tabs to server tabs and server counts to UI tabs", () => {
    expect(SERVER_TAB).toEqual({
      review: "to_review",
      waiting: "awaiting_payment",
      rejected: "rejected",
      all: "all",
    });
    expect(
      countsByTab({ to_review: 4, awaiting_payment: 3, rejected: 2, all: 20 }),
    ).toEqual({ review: 4, waiting: 3, rejected: 2, all: 20 });
  });

  it("marks a proof as a long wait from LONG_WAIT_DAYS", () => {
    expect(LONG_WAIT_DAYS).toBe(7);
    expect(isLongWait(6)).toBe(false);
    expect(isLongWait(7)).toBe(true);
  });

  it("times a proof under review with the days the server counted", () => {
    expect(orderTiming(item("PROOF_SUBMITTED", { waiting_days: 3 }), NOW)).toEqual({
      kind: "age",
      days: 3,
      late: false,
      slaDays: 7,
    });
    expect(orderTiming(item("PROOF_SUBMITTED", { waiting_days: 9 }), NOW)).toMatchObject({
      kind: "age",
      days: 9,
      late: true,
    });
  });

  it("counts down a rejected order to its expiry and marks it close to expiring", () => {
    const soon = orderTiming(
      item("PROOF_REJECTED", {
        rejected_expires_at: new Date(NOW + 2 * DAY).toISOString(),
      }),
      NOW,
    );
    expect(soon).toMatchObject({ kind: "expiry", days: 2, late: true });
    const later = orderTiming(
      item("PROOF_REJECTED", {
        rejected_expires_at: new Date(NOW + 12 * DAY).toISOString(),
      }),
      NOW,
    );
    expect(later).toMatchObject({ kind: "expiry", days: 12, late: false });
    expect(EXPIRY_MARK_DAYS).toBe(3);
  });

  it("has no timing for a rejected order without its deadline, nor for closed orders", () => {
    expect(orderTiming(item("PROOF_REJECTED"), NOW)).toBeNull();
    expect(orderTiming(item("APPROVED"), NOW)).toBeNull();
    expect(orderTiming(item("EXPIRED"), NOW)).toBeNull();
  });

  it("counts an unpaid order down to its own expiry", () => {
    expect(orderTiming(item("ISSUED"), NOW)).toMatchObject({
      kind: "expiry",
      days: 10,
    });
  });

  it("counts the long waits of a page, only among proofs under review", () => {
    expect(
      countLongWaits([
        item("PROOF_SUBMITTED", { waiting_days: 9 }),
        item("PROOF_SUBMITTED", { waiting_days: 2 }),
        item("ISSUED", { waiting_days: 30 }),
      ]),
    ).toBe(1);
  });

  it("computes whole days until a date and since a date", () => {
    expect(daysUntil(new Date(NOW + 2.2 * DAY).toISOString(), NOW)).toBe(3);
    expect(daysUntil(new Date(NOW - DAY).toISOString(), NOW)).toBe(0);
    expect(daysUntil(null, NOW)).toBeNull();
    expect(daysUntil("nope", NOW)).toBeNull();
    expect(waitedDays(new Date(NOW - 9.5 * DAY).toISOString(), NOW)).toBe(9);
    expect(waitedDays(undefined, NOW)).toBeNull();
  });

  it("paginates a plain list (used by the reassignments history)", () => {
    const view = paginate([1, 2, 3, 4, 5], 2, 2);
    expect(view).toMatchObject({ page: 2, totalPages: 3, total: 5, items: [3, 4] });
    expect(paginate([1], 9, 2).page).toBe(1);
  });
});
