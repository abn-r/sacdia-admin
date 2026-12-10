import type {
  Finance,
  FinanceSummary,
  FinanceByCategory,
} from "@/lib/api/finances";

/**
 * Opening balance of the period. The backend does not send it: the cumulative
 * balance is "everything up to the end of the period", so the opening balance
 * is that balance minus the period's own net (exact, not a sum of loaded rows).
 */
export function openingBalance(summary: Pick<FinanceSummary, "balance" | "net">): number {
  return summary.balance - summary.net;
}

/** Movements of one type (income/expenses) of the period, from the by-category breakdown. */
export function countByType(data: FinanceByCategory | null): {
  income: number;
  expense: number;
} | null {
  if (!data) return null;
  return {
    income: data.income.reduce((sum, item) => sum + item.count, 0),
    expense: data.expenses.reduce((sum, item) => sum + item.count, 0),
  };
}

/**
 * «Tras el cierre» lists changed (active) and deleted movements together: two
 * backend lists, merged newest first.
 */
export function mergeAfterClosing(changed: Finance[], deleted: Finance[]): Finance[] {
  return [...changed, ...deleted].sort((a, b) => {
    const byDate = b.finance_date.localeCompare(a.finance_date);
    return byDate !== 0 ? byDate : b.finance_id - a.finance_id;
  });
}

/** Rows of one page of a client-side list. */
export function pageSlice<T>(items: readonly T[], page: number, limit: number): T[] {
  const start = (Math.max(1, page) - 1) * limit;
  return items.slice(start, start + limit);
}

/** Active rows add up; deleted ones never do. */
export function sumLive(rows: readonly Finance[], isIncome: (row: Finance) => boolean): number {
  return rows.reduce((sum, row) => {
    if (row.deleted) return sum;
    return sum + (isIncome(row) ? Math.abs(row.amount) : -Math.abs(row.amount));
  }, 0);
}
