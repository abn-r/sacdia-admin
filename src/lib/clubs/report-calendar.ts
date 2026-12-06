import type { AnnualReport, QuarterlyReport } from "@/lib/api/reports";

/**
 * Report calendar of a club: one row per calendar year, T1–T4 plus the
 * annual report whose ecclesiastical year starts that year. Gaps are explicit:
 * before the club existed, a period that has not started, or no report.
 */
export type ReportCellState = "closed" | "open" | "beforeClub" | "notStarted" | "missing";

export type ReportCalendarCell = {
  key: string;
  kind: "quarterly" | "annual";
  /** 1–4 for quarters, null for the annual cell. */
  quarter: number | null;
  /** First and last day of the period, "YYYY-MM-DD"; null when unknown (annual without a report). */
  start: string | null;
  end: string | null;
  state: ReportCellState;
  /** Report id when there is one. */
  id: number | null;
  /** Closing date of a closed report, when the API sent it. */
  closedAt: string | null;
};

export type ReportCalendarYear = { year: number; cells: ReportCalendarCell[] };

const pad = (n: number) => String(n).padStart(2, "0");

function quarterBounds(year: number, quarter: number) {
  const first = (quarter - 1) * 3 + 1;
  const last = first + 2;
  const lastDay = new Date(Date.UTC(year, last, 0)).getUTCDate();
  return { start: `${year}-${pad(first)}-01`, end: `${year}-${pad(last)}-${pad(lastDay)}` };
}

function stateOf(status: string | null | undefined): "closed" | "open" {
  return status === "finalized" ? "closed" : "open";
}

function gapState(start: string | null, end: string | null, registered: string | null, today: string): ReportCellState {
  if (registered && end && end < registered) return "beforeClub";
  if (start && start > today) return "notStarted";
  return "missing";
}

export function buildReportCalendar({
  annual,
  quarterly,
  registeredAt,
  today,
}: {
  annual: AnnualReport[];
  quarterly: QuarterlyReport[];
  /** Club `created_at` (ISO); null when unknown. */
  registeredAt: string | null;
  /** "YYYY-MM-DD" in the display zone. */
  today: string;
}): ReportCalendarYear[] {
  const registered = registeredAt ? registeredAt.slice(0, 10) : null;
  const currentYear = Number(today.slice(0, 4));
  const quarterByKey = new Map<string, QuarterlyReport>();
  for (const report of quarterly) {
    if (report.year != null && report.quarter != null) quarterByKey.set(`${report.year}-${report.quarter}`, report);
  }
  const annualByYear = new Map<number, AnnualReport>();
  for (const report of annual) {
    const startYear = Number(report.ecclesiastical_year?.start_date?.slice(0, 4));
    if (Number.isInteger(startYear)) annualByYear.set(startYear, report);
  }

  const reportYears = [
    ...[...quarterByKey.values()].map((report) => report.year as number),
    ...annualByYear.keys(),
  ];
  const firstYear = Math.min(
    currentYear,
    registered ? Number(registered.slice(0, 4)) : currentYear,
    ...reportYears,
  );
  const lastYear = Math.max(currentYear, ...reportYears);

  const years: ReportCalendarYear[] = [];
  for (let year = lastYear; year >= firstYear; year -= 1) {
    const cells: ReportCalendarCell[] = [1, 2, 3, 4].map((quarter) => {
      const { start, end } = quarterBounds(year, quarter);
      const report = quarterByKey.get(`${year}-${quarter}`);
      return {
        key: `q-${year}-${quarter}`,
        kind: "quarterly",
        quarter,
        start,
        end,
        state: report ? stateOf(report.status) : gapState(start, end, registered, today),
        id: report?.quarterly_report_id ?? null,
        closedAt: report?.finalized_at ?? null,
      };
    });
    const report = annualByYear.get(year);
    const start = report?.ecclesiastical_year?.start_date?.slice(0, 10) ?? null;
    const end = report?.ecclesiastical_year?.end_date?.slice(0, 10) ?? null;
    cells.push({
      key: `a-${year}`,
      kind: "annual",
      quarter: null,
      start,
      end,
      state: report
        ? stateOf(report.status)
        : gapState(null, `${year}-12-31`, registered, today) === "beforeClub"
          ? "beforeClub"
          : year > currentYear
            ? "notStarted"
            : "missing",
      id: report?.annual_report_id ?? null,
      closedAt: report?.finalized_at ?? null,
    });
    years.push({ year, cells });
  }
  return years;
}
