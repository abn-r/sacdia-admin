import type { ReportYearMonth } from "@/lib/api/reports";

/**
 * Monthly reports of a periodic report's months: sent (covered), missing (the
 * month is over and none arrived), running (current month) or future. A month
 * the section did not exist in is notApplicable: it is neither owed nor counted.
 */
export type PeriodMonthState = "sent" | "missing" | "running" | "future" | "notApplicable";

export type PeriodMonth = ReportYearMonth & { state: PeriodMonthState };

const monthKey = (year: number, month: number) => `${year}-${String(month).padStart(2, "0")}`;

/** The three months of a calendar quarter. */
export function quarterMonths(year: number, quarter: number): ReportYearMonth[] {
  const first = (quarter - 1) * 3 + 1;
  return [0, 1, 2].map((offset) => ({ year, month: first + offset }));
}

/** Every month from the start date's month to the end date's month ("YYYY-MM-DD"). */
export function monthsBetween(start: string | null | undefined, end: string | null | undefined): ReportYearMonth[] {
  if (!start || !end) return [];
  let year = Number(start.slice(0, 4));
  let month = Number(start.slice(5, 7));
  const endYear = Number(end.slice(0, 4));
  const endMonth = Number(end.slice(5, 7));
  if (![year, month, endYear, endMonth].every(Number.isInteger)) return [];
  const months: ReportYearMonth[] = [];
  while ((year < endYear || (year === endYear && month <= endMonth)) && months.length < 24) {
    months.push({ year, month });
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return months;
}

/** State of each month against the covered months and today ("YYYY-MM-DD" in the display zone). */
export function periodMonthStates(
  months: ReportYearMonth[],
  covered: ReportYearMonth[] | null | undefined,
  today: string,
  /** Months that apply to the section; null/empty (old reports) = every month applies. */
  applicable?: ReportYearMonth[] | null,
): PeriodMonth[] {
  const sent = new Set((covered ?? []).map((item) => monthKey(item.year, item.month)));
  const applies =
    applicable && applicable.length > 0
      ? new Set(applicable.map((item) => monthKey(item.year, item.month)))
      : null;
  const current = today.slice(0, 7);
  return months.map((item) => {
    const key = monthKey(item.year, item.month);
    const state: PeriodMonthState = applies && !applies.has(key)
      ? "notApplicable"
      : sent.has(key)
      ? "sent"
      : key < current
        ? "missing"
        : key === current
          ? "running"
          : "future";
    return { ...item, state };
  });
}
