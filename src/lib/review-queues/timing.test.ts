import { describe, expect, it } from "vitest";

import { countLate, queueTiming, sortQueueRows, type QueueTiming } from "./timing";

const NOW = new Date("2026-12-07T12:00:00Z").getTime();
const daysAgo = (days: number) => new Date(NOW - days * 86_400_000).toISOString();
const inDays = (days: number) => new Date(NOW + days * 86_400_000).toISOString();

describe("queueTiming", () => {
  it("counts whole days since the item was sent", () => {
    expect(queueTiming({ sentAt: daysAgo(3) }, { now: NOW })).toEqual({ kind: "age", days: 3, late: false, slaDays: null });
  });

  it("is late from the queue's deadline on", () => {
    expect(queueTiming({ sentAt: daysAgo(13) }, { slaDays: 14, now: NOW })).toMatchObject({ late: false });
    expect(queueTiming({ sentAt: daysAgo(14) }, { slaDays: 14, now: NOW })).toMatchObject({ late: true, days: 14 });
  });

  it("never marks a queue without a deadline as late", () => {
    expect(queueTiming({ sentAt: daysAgo(90) }, { now: NOW })).toMatchObject({ late: false });
  });

  it("uses the expiry when the item expires on its own", () => {
    expect(queueTiming({ sentAt: daysAgo(1), expiresAt: inDays(5) }, { now: NOW })).toMatchObject({ kind: "expiry", days: 5, late: false });
    expect(queueTiming({ sentAt: daysAgo(1), expiresAt: inDays(2) }, { now: NOW })).toMatchObject({ kind: "expiry", days: 2, late: true });
  });

  it("reports an unknown date instead of inventing one", () => {
    expect(queueTiming({ sentAt: "not a date" }, { now: NOW })).toEqual({ kind: "unknown", late: false });
    expect(queueTiming({ sentAt: null }, { now: NOW })).toEqual({ kind: "unknown", late: false });
  });
});

describe("sortQueueRows", () => {
  const rows = [
    { id: "a", sentAt: daysAgo(2) },
    { id: "b", sentAt: daysAgo(20) },
    { id: "c", sentAt: daysAgo(9) },
  ];
  const timingOf = (row: { sentAt: string }): QueueTiming => queueTiming(row, { slaDays: 7, now: NOW });

  it("puts the longest waiting first by default", () => {
    expect(sortQueueRows(rows, "old", timingOf).map((r) => r.id)).toEqual(["b", "c", "a"]);
  });

  it("puts the most recent first", () => {
    expect(sortQueueRows(rows, "new", timingOf).map((r) => r.id)).toEqual(["a", "c", "b"]);
  });

  it("puts late items first", () => {
    const mixed = [{ id: "x", sentAt: daysAgo(3) }, { id: "y", sentAt: daysAgo(8) }];
    expect(sortQueueRows(mixed, "due", timingOf).map((r) => r.id)).toEqual(["y", "x"]);
  });

  it("does not mutate the input and counts late rows", () => {
    const copy = [...rows];
    sortQueueRows(rows, "new", timingOf);
    expect(rows).toEqual(copy);
    expect(countLate(rows, timingOf)).toBe(2);
  });
});
