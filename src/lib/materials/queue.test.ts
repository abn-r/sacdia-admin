import { describe, expect, it } from "vitest";
import { clubOptions, fieldsWithoutAccount, queueFinding, rowWait, todoRowDetail } from "./queue";
import { counts, daysAgo, NOW, summary } from "./test-fixtures";

describe("Pedidos queue rules", () => {
  it("says what decides each row", () => {
    expect(todoRowDetail(summary())).toEqual({ key: "unresolved", count: 1, total: 3 });
    expect(todoRowDetail(summary({ unresolved_lines: 0, pieces: 0 }))).toEqual({ key: "soldOut" });
    expect(todoRowDetail(summary({ unresolved_lines: 0 }))).toEqual({ key: "ready" });
    expect(todoRowDetail(summary({ stage: "receipt", receipts: { pending: 1, rejected: 1 } }))).toEqual({
      key: "receiptNth",
      count: 2,
    });
    expect(todoRowDetail(summary({ stage: "receipt", receipts: { pending: 1, rejected: 0 } }))).toEqual({ key: "receiptNew" });
    expect(todoRowDetail(summary({ stage: "deliver", entrega: "envio" }))).toEqual({ key: "envio" });
  });

  it("flags a shortage in review and a receipt that does not match the total", () => {
    expect(todoRowDetail(summary({ unresolved_lines: 0, shortage: true }))).toEqual({ key: "shortage" });
    // Unresolved lines still come first: the shortage is only known once every line is resolved.
    expect(todoRowDetail(summary({ shortage: true }))).toEqual({ key: "unresolved", count: 1, total: 3 });
    expect(
      todoRowDetail(summary({ stage: "receipt", receipts: { pending: 1, rejected: 0, mismatch: true } })),
    ).toStrictEqual({ key: "receiptNew", mismatch: true });
    expect(
      todoRowDetail(summary({ stage: "receipt", receipts: { pending: 1, rejected: 2, mismatch: true } })),
    ).toStrictEqual({ key: "receiptNth", count: 3, mismatch: true });
    expect(
      todoRowDetail(summary({ stage: "receipt", receipts: { pending: 1, rejected: 0, mismatch: false } })),
    ).toStrictEqual({ key: "receiptNew" });
  });

  it("marks the wait late after 7 days", () => {
    expect(rowWait(summary({ step_since: daysAgo(9) }), NOW)).toEqual({ days: 9, late: true });
    expect(rowWait(summary({ step_since: daysAgo(3) }), NOW)).toEqual({ days: 3, late: false });
  });

  it("lists the clubs of the tab by name, keeping the chosen one", () => {
    const rows = [summary({ club: { club_id: 9, name: "Club Vega" } }), summary(), summary()];
    expect(clubOptions(rows, { club_id: 4, name: "Club Altair" })).toEqual([
      { club_id: 4, name: "Club Altair" },
      { club_id: 7, name: "Club Orión" },
      { club_id: 9, name: "Club Vega" },
    ]);
  });

  it("operators read the finding from O2", () => {
    expect(queueFinding(counts(), [], NOW)).toEqual({
      kind: "operate",
      total: 4,
      late: 1,
      oldestDays: 8,
      oldestStep: "review",
    });
  });

  it("supervisors also get the fields and the field furthest behind", () => {
    const rows = [
      summary({ step_since: daysAgo(10), local_field: { local_field_id: 5, name: "Campo Sierra Norte", abbreviation: "CSN" } }),
      summary({ id: "b" }),
    ];
    const f = queueFinding(counts({}, { mode: "supervise", can_operate: false, multi_field: true }), rows, NOW);
    expect(f).toMatchObject({
      kind: "supervise",
      fields: 2,
      oldest: { days: 10, folio: "SOL20260011", step: "review", fieldName: "Campo Sierra Norte" },
    });
  });

  it("an empty queue mentions the orders waiting for the club", () => {
    const empty = counts({ todo: { total: 0, review: 0, receipt: 0, deliver: 0, late: 0, oldest: null } });
    expect(queueFinding(empty, [], NOW)).toEqual({ kind: "noneOperate", waiting: 2 });
  });

  it("D9: names the fields without an account, narrowed by the field filter", () => {
    const c = counts({}, {
      multi_field: true,
      fields: [
        { local_field_id: 3, name: "Campo Valle Central", has_account: false },
        { local_field_id: 5, name: "Campo Sierra Norte", has_account: true },
      ],
    });
    expect(fieldsWithoutAccount(c, null)).toEqual([{ local_field_id: 3, name: "Campo Valle Central" }]);
    expect(fieldsWithoutAccount(c, 5)).toEqual([]);
  });
});
