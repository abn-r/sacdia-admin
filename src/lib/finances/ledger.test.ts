import { describe, expect, it } from "vitest";
import type { Finance, FinanceByCategory } from "@/lib/api/finances";
import { countByType, mergeAfterClosing, openingBalance, pageSlice, sumLive } from "./ledger";

const row = (id: number, date: string, amount = 100, type: 0 | 1 = 0, deleted = false) =>
  ({ finance_id: id, finance_date: date, amount, deleted, finances_categories: { name: "x", type } }) as unknown as Finance;

describe("ledger helpers", () => {
  it("derives the opening balance as balance minus net", () => {
    expect(openingBalance({ balance: 14250, net: 9150 })).toBe(5100);
  });

  it("counts movements by type from the breakdown", () => {
    const data = {
      income: [{ category_id: 1, name: "a", total: 1, count: 2 }, { category_id: 2, name: "b", total: 1, count: 3 }],
      expenses: [{ category_id: 3, name: "c", total: 1, count: 4 }],
    } as unknown as FinanceByCategory;
    expect(countByType(data)).toEqual({ income: 5, expense: 4 });
    expect(countByType(null)).toBeNull();
  });

  it("merges changed and deleted newest first", () => {
    const merged = mergeAfterClosing([row(1, "2026-11-02")], [row(2, "2026-11-09"), row(3, "2026-11-02")]);
    expect(merged.map((r) => r.finance_id)).toEqual([2, 3, 1]);
  });

  it("slices pages", () => {
    expect(pageSlice([1, 2, 3, 4, 5], 2, 2)).toEqual([3, 4]);
  });

  it("never adds deleted movements to a sum", () => {
    const rows = [row(1, "2026-11-01", 500, 0), row(2, "2026-11-02", 200, 1), row(3, "2026-11-03", 900, 0, true)];
    expect(sumLive(rows, (r) => r.finances_categories?.type === 0)).toBe(300);
  });
});
