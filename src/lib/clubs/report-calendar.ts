import type { AnnualReport, ClubMonthlyReports, QuarterlyReport } from "@/lib/api/reports";
import { monthsBetween } from "@/lib/periodic-reports/period-months";

/**
 * Report calendar of a club: one row per calendar year, T1–T4 plus the
 * annual report whose ecclesiastical year starts that year. Every period lists
 * one row per club section (each section has its own reports); the period
 * keeps a single state shared by its reports. Gaps are explicit: before the
 * club existed, a period that has not started, or no report.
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
  /** Closing date of a closed period (the latest of its reports), when the API sent it. */
  closedAt: string | null;
  /** One row per section the viewer can see, in display order. */
  sections: ReportCalendarSection[];
};

/**
 * A short remark under a section row: it started in the period ("since"/"only"
 * a month) or monthly reports were never closed ("missing").
 */
export type ReportSectionNote = { kind: "since" | "only" | "missing"; months: number[] };

export type ReportCalendarSection = {
  sectionId: number;
  /** Name from the report row, for sections the club payload does not list. */
  fallbackName: string | null;
  /** report: has one; missing: owed and absent; none: did not exist or not enabled. */
  state: "report" | "missing" | "none";
  /** Report id when state is "report". */
  id: number | null;
  reportState: "closed" | "open" | null;
  note: ReportSectionNote | null;
};

export type ReportCalendarYear = { year: number; cells: ReportCalendarCell[] };

const pad = (n: number) => String(n).padStart(2, "0");

function quarterBounds(year: number, quarter: number) {
  const first = (quarter - 1) * 3 + 1;
  const last = first + 2;
  const lastDay = new Date(Date.UTC(year, last, 0)).getUTCDate();
  return { start: `${year}-${pad(first)}-01`, end: `${year}-${pad(last)}-${pad(lastDay)}` };
}

function gapState(start: string | null, end: string | null, registered: string | null, today: string): ReportCellState {
  if (registered && end && end < registered) return "beforeClub";
  if (start && start > today) return "notStarted";
  return "missing";
}

const monthKey = (year: number, month: number) => `${year}-${pad(month)}`;

function previousMonthKey(today: string): string {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  return month === 1 ? monthKey(year - 1, 12) : monthKey(year, month - 1);
}

type PeriodReport = {
  club_section_id: number;
  status?: string | null;
  finalized_at?: string | null;
  id: number;
  sectionName: string | null;
};

/**
 * Sections of a club the viewer can know about. The club payload lists every
 * section for a club role, but the periodic report rows only carry the
 * sections that role holds. A section is "visible" when it shows up in a
 * returned report row or in the monthly list (scoped by the API), so a gap row
 * never names a section the viewer cannot see.
 */
export function visibleSectionIds({
  order,
  quarterly,
  annual,
  monthly,
}: {
  order: number[];
  quarterly: QuarterlyReport[];
  annual: AnnualReport[];
  monthly: ClubMonthlyReports | null;
}): number[] {
  const seen = new Set<number>();
  for (const report of quarterly) seen.add(report.club_section_id);
  for (const report of annual) seen.add(report.club_section_id);
  for (const section of monthly?.sections ?? []) seen.add(section.club_section_id);
  for (const report of monthly?.reports ?? []) seen.add(report.club_section_id);
  const ordered = order.filter((id) => seen.has(id));
  const extra = [...seen].filter((id) => !order.includes(id)).sort((a, b) => a - b);
  return [...ordered, ...extra];
}

function sectionRow({
  sectionId,
  report,
  start,
  end,
  today,
  monthly,
  registered,
}: {
  sectionId: number;
  report: PeriodReport | undefined;
  start: string | null;
  end: string | null;
  today: string;
  monthly: ClubMonthlyReports | null;
  registered: string | null;
}): ReportCalendarSection {
  const months = monthsBetween(start, end);
  const section = monthly?.sections.find((item) => item.club_section_id === sectionId);
  const created = section?.created_at ? section.created_at.slice(0, 7) : null;
  const reported = new Set(
    (monthly?.reports ?? [])
      .filter((item) => item.club_section_id === sectionId)
      .map((item) => monthKey(item.year, item.month)),
  );
  // Same rule as the monthly band and the backend: a month with a monthly
  // report applies; otherwise it applies from the month the section was created.
  const applicable = months.filter((m) => {
    const key = monthKey(m.year, m.month);
    return reported.has(key) || created === null || key >= created;
  });

  if (report) {
    let note: ReportSectionNote | null = null;
    const first = applicable[0];
    if (months.length > 1 && applicable.length > 0 && applicable.length < months.length && first) {
      note =
        applicable.length === 1
          ? { kind: "only", months: [first.month] }
          : { kind: "since", months: [first.month] };
    }
    const previous = previousMonthKey(today);
    const missingMonths = applicable
      .filter((m) => {
        const key = monthKey(m.year, m.month);
        return key < previous && !reported.has(key);
      })
      .map((m) => m.month);
    // A missing month matters more than where the section started.
    if (missingMonths.length > 0 && monthly) note = { kind: "missing", months: missingMonths };
    return {
      sectionId,
      fallbackName: report.sectionName,
      state: "report",
      id: report.id,
      reportState: report.status === "finalized" ? "closed" : "open",
      note,
    };
  }

  const none = (): ReportCalendarSection => ({
    sectionId,
    fallbackName: null,
    state: "none",
    id: null,
    reportState: null,
    note: null,
  });
  if (start && start > today) return none();
  if (registered && end && end < registered) return none();
  if (months.length > 0) {
    if (applicable.length === 0) return none();
    // A disabled section only owes the periods it worked.
    if (section && !section.active && !months.some((m) => reported.has(monthKey(m.year, m.month)))) {
      return none();
    }
  } else if (created !== null && end && end.slice(0, 7) < created) {
    return none();
  }
  return { sectionId, fallbackName: null, state: "missing", id: null, reportState: null, note: null };
}

function periodState(
  reports: PeriodReport[],
  gap: ReportCellState,
): { state: ReportCellState; closedAt: string | null } {
  if (reports.length === 0) return { state: gap, closedAt: null };
  if (reports.some((report) => report.status !== "finalized")) return { state: "open", closedAt: null };
  const dates = reports.map((report) => report.finalized_at).filter((date): date is string => !!date);
  return { state: "closed", closedAt: dates.sort().at(-1) ?? null };
}

/** Shared state of a period plus its rows: a period outside the club's life owes nothing. */
function settled(
  reports: PeriodReport[],
  gap: ReportCellState,
  rows: ReportCalendarSection[],
): { state: ReportCellState; closedAt: string | null; sections: ReportCalendarSection[] } {
  const period = periodState(reports, gap);
  const outside = period.state === "beforeClub" || period.state === "notStarted";
  return {
    ...period,
    sections: outside
      ? rows.map((row) => (row.state === "missing" ? { ...row, state: "none" as const } : row))
      : rows,
  };
}

export function buildReportCalendar({
  annual,
  quarterly,
  sections: sectionOrder = [],
  monthly = null,
  registeredAt,
  today,
}: {
  annual: AnnualReport[];
  quarterly: QuarterlyReport[];
  /** The club's sections in display order (ids). */
  sections?: number[];
  /** Monthly reports of the club (already scoped by the API); null when not loaded. */
  monthly?: ClubMonthlyReports | null;
  /** Club `created_at` (ISO); null when unknown. */
  registeredAt: string | null;
  /** "YYYY-MM-DD" in the display zone. */
  today: string;
}): ReportCalendarYear[] {
  const registered = registeredAt ? registeredAt.slice(0, 10) : null;
  const currentYear = Number(today.slice(0, 4));
  const quartersByKey = new Map<string, PeriodReport[]>();
  const quarterYears: number[] = [];
  for (const report of quarterly) {
    if (report.year == null || report.quarter == null) continue;
    const key = `${report.year}-${report.quarter}`;
    quartersByKey.set(key, [
      ...(quartersByKey.get(key) ?? []),
      {
        club_section_id: report.club_section_id,
        status: report.status,
        finalized_at: report.finalized_at,
        id: report.quarterly_report_id,
        sectionName: report.club_section?.club_type?.name ?? null,
      },
    ]);
    quarterYears.push(report.year);
  }
  const annualByYear = new Map<number, { reports: PeriodReport[]; start: string | null; end: string | null }>();
  for (const report of annual) {
    const startDate = report.ecclesiastical_year?.start_date;
    const startYear = Number(startDate?.slice(0, 4));
    if (!Number.isInteger(startYear)) continue;
    const entry = annualByYear.get(startYear) ?? {
      reports: [],
      start: startDate?.slice(0, 10) ?? null,
      end: report.ecclesiastical_year?.end_date?.slice(0, 10) ?? null,
    };
    entry.reports.push({
      club_section_id: report.club_section_id,
      status: report.status,
      finalized_at: report.finalized_at,
      id: report.annual_report_id,
      sectionName: report.club_section?.club_type?.name ?? null,
    });
    annualByYear.set(startYear, entry);
  }

  const visible = visibleSectionIds({ order: sectionOrder, quarterly, annual, monthly });
  const rowsFor = (
    reports: PeriodReport[],
    start: string | null,
    end: string | null,
  ): ReportCalendarSection[] =>
    visible.map((sectionId) =>
      sectionRow({
        sectionId,
        report: reports.find((report) => report.club_section_id === sectionId),
        start,
        end,
        today,
        monthly,
        registered,
      }),
    );

  const reportYears = [...quarterYears, ...annualByYear.keys()];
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
      const reports = quartersByKey.get(`${year}-${quarter}`) ?? [];
      return {
        key: `q-${year}-${quarter}`,
        kind: "quarterly",
        quarter,
        start,
        end,
        ...settled(reports, gapState(start, end, registered, today), rowsFor(reports, start, end)),
      };
    });
    const entry = annualByYear.get(year);
    const reports = entry?.reports ?? [];
    const start = entry?.start ?? null;
    const end = entry?.end ?? null;
    const gap: ReportCellState =
      gapState(null, `${year}-12-31`, registered, today) === "beforeClub"
        ? "beforeClub"
        : year > currentYear
          ? "notStarted"
          : "missing";
    cells.push({
      key: `a-${year}`,
      kind: "annual",
      quarter: null,
      start,
      end,
      ...settled(reports, gap, rowsFor(reports, start, end)),
    });
    years.push({ year, cells });
  }
  return years;
}
