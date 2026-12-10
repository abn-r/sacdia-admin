import { describe, expect, it } from "vitest";
import type { FinanceOverviewRow } from "@/lib/api/finances";
import {
  defaultDirectionFor,
  filterClubRows,
  sortClubRows,
  summarizePeriodClosure,
} from "./clubs-table";

function row(over: Partial<FinanceOverviewRow>): FinanceOverviewRow {
  return {
    club_id: 1,
    club_name: "Club Orión",
    local_field: { local_field_id: 1, name: "Campo Sierra Norte" },
    income: 0,
    expenses: 0,
    net: 0,
    balance: 0,
    movements: 0,
    months_without_movements: 0,
    missed_months: [],
    last_movement_at: null,
    sections: [],
    period_closed: null,
    period_closed_at: null,
    closed_months: [],
    ...over,
  };
}

const ROWS = [
  row({ club_id: 1, club_name: "Club Orión", balance: 500, last_movement_at: "2026-12-09T10:00:00Z" }),
  row({ club_id: 2, club_name: "Club Álamo", balance: -40, last_movement_at: null }),
  row({ club_id: 3, club_name: "Club Zafiro", balance: 900, last_movement_at: "2026-11-01T10:00:00Z" }),
];

describe("filterClubRows", () => {
  it("ignores case and accents", () => {
    expect(filterClubRows(ROWS, "  alamo ").map((r) => r.club_id)).toEqual([2]);
    expect(filterClubRows(ROWS, "ORION").map((r) => r.club_id)).toEqual([1]);
  });

  it("returns every row for an empty search", () => {
    expect(filterClubRows(ROWS, "")).toHaveLength(3);
  });
});

describe("sortClubRows", () => {
  it("sorts by name without accent surprises and does not mutate the input", () => {
    const sorted = sortClubRows(ROWS, { key: "club", dir: "asc" });
    expect(sorted.map((r) => r.club_id)).toEqual([2, 1, 3]);
    expect(ROWS.map((r) => r.club_id)).toEqual([1, 2, 3]);
  });

  it("sorts figures descending and puts clubs with no movement last on «last» descending-first", () => {
    expect(sortClubRows(ROWS, { key: "balance", dir: "desc" }).map((r) => r.club_id)).toEqual([3, 1, 2]);
    expect(sortClubRows(ROWS, { key: "last", dir: "desc" }).map((r) => r.club_id)).toEqual([1, 3, 2]);
  });

  it("starts text columns ascending and figure columns descending", () => {
    expect(defaultDirectionFor("club")).toBe("asc");
    expect(defaultDirectionFor("balance")).toBe("desc");
  });
});

describe("summarizePeriodClosure", () => {
  it("needs a month and rows that know their closing state", () => {
    expect(summarizePeriodClosure(ROWS, undefined)).toEqual({ kind: "unknown" });
    expect(summarizePeriodClosure(ROWS, 12)).toEqual({ kind: "unknown" });
  });

  it("tells open, closed and mixed apart", () => {
    const open = [row({ period_closed: false }), row({ period_closed: false })];
    const closed = [row({ period_closed: true }), row({ period_closed: true })];
    const mixed = [row({ period_closed: true }), row({ period_closed: false }), row({ period_closed: null })];

    expect(summarizePeriodClosure(open, 12)).toEqual({ kind: "open" });
    expect(summarizePeriodClosure(closed, 11)).toEqual({ kind: "closed" });
    expect(summarizePeriodClosure(mixed, 11)).toEqual({ kind: "mixed", closed: 1, total: 2 });
  });
});
