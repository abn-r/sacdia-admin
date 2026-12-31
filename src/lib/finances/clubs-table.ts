import type { FinanceOverviewRow } from "@/lib/api/finances";

export type ClubsSortKey =
  | "club"
  | "field"
  | "income"
  | "expenses"
  | "net"
  | "balance"
  | "movements"
  | "missed"
  | "last";

export type ClubsSortDirection = "asc" | "desc";

export type ClubsSort = { key: ClubsSortKey; dir: ClubsSortDirection };

export const DEFAULT_CLUBS_SORT: ClubsSort = { key: "club", dir: "asc" };

/** Lowercase without accents, for forgiving name searches. */
export function foldText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

export function filterClubRows(
  rows: ReadonlyArray<FinanceOverviewRow>,
  search: string,
): FinanceOverviewRow[] {
  const needle = foldText(search);
  if (!needle) return [...rows];
  return rows.filter((row) => foldText(row.club_name).includes(needle));
}

function sortValue(row: FinanceOverviewRow, key: ClubsSortKey): string | number {
  switch (key) {
    case "club":
      return foldText(row.club_name);
    case "field":
      return foldText(row.local_field?.name ?? "");
    case "missed":
      return row.months_without_movements;
    case "last":
      return row.last_movement_at ?? "";
    case "income":
      return row.income;
    case "expenses":
      return row.expenses;
    case "net":
      return row.net;
    case "balance":
      return row.balance;
    case "movements":
      return row.movements;
  }
}

/** Stable sort; the loaded page only (the backend pages by club name). */
export function sortClubRows(
  rows: ReadonlyArray<FinanceOverviewRow>,
  sort: ClubsSort,
): FinanceOverviewRow[] {
  const sign = sort.dir === "asc" ? 1 : -1;
  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => {
      const va = sortValue(a.row, sort.key);
      const vb = sortValue(b.row, sort.key);
      if (va < vb) return -1 * sign;
      if (va > vb) return 1 * sign;
      return a.index - b.index;
    })
    .map(({ row }) => row);
}

/** First click on a text column sorts ascending, on a figure column descending. */
export function defaultDirectionFor(key: ClubsSortKey): ClubsSortDirection {
  return key === "club" || key === "field" ? "asc" : "desc";
}

export type PeriodClosure =
  | { kind: "open" }
  | { kind: "closed" }
  | { kind: "mixed"; closed: number; total: number }
  | { kind: "unknown" };

/** How many clubs of the page have the selected month closed (needs a month). */
export function summarizePeriodClosure(
  rows: ReadonlyArray<FinanceOverviewRow>,
  month: number | undefined,
): PeriodClosure {
  if (!month) return { kind: "unknown" };
  const known = rows.filter((row) => row.period_closed !== null);
  if (known.length === 0) return { kind: "unknown" };
  const closed = known.filter((row) => row.period_closed === true).length;
  if (closed === 0) return { kind: "open" };
  if (closed === known.length) return { kind: "closed" };
  return { kind: "mixed", closed, total: known.length };
}
