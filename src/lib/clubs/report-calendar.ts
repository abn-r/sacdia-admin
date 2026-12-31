import type { AnnualReport, QuarterlyReport } from "@/lib/api/reports";
import type { ClubDelivery, ClubDeliveryMonth } from "@/lib/api/reports-delivery";
import { formatPeriodParam, quarterMonths, yearSpan, type YearBounds } from "@/lib/reports/period";

/**
 * Report calendar of a club: one row per ecclesiastical year, T1–T4 counted
 * from its `start_date` plus the annual report. A quarter is keyed by
 * `ecclesiastical_year_id + quarter`, never by calendar year. Every period
 * lists one row per club section (each section has its own reports); the
 * period keeps a single state shared by its reports. Gaps are explicit: before
 * the club existed, a period that has not started, or no report.
 */
export type ReportCellState = "closed" | "open" | "beforeClub" | "notStarted" | "missing";

export type CalendarYear = YearBounds & { name?: string | null };

export type YearMonth = { year: number; month: number };

export type ReportCalendarCell = {
  key: string;
  kind: "quarterly" | "annual";
  /** 1–4 for quarters, null for the annual cell. */
  quarter: number | null;
  /** Period of the report page URL: `<yearId>-t<n>` or `<yearId>`. */
  period: string;
  /** First and last day of the period, "YYYY-MM-DD". */
  start: string;
  end: string;
  state: ReportCellState;
  /** Closing date of a closed period (the latest of its reports), when the API sent it. */
  closedAt: string | null;
  /** One row per section the viewer can see, in display order. */
  sections: ReportCalendarSection[];
};

/**
 * A short remark under a section row: it owes only part of the period
 * ("since"/"only" a month) or monthly reports are late ("missing").
 */
export type ReportSectionNote = { kind: "since" | "only" | "missing"; months: number[] };

export type ReportCalendarSection = {
  sectionId: number;
  /** Name from the report row, for sections the club payload does not list. */
  fallbackName: string | null;
  /** report: has one; missing: owed and absent; none: owes no month of the period. */
  state: "report" | "missing" | "none";
  /** Report id when state is "report". */
  id: number | null;
  reportState: "closed" | "open" | null;
  note: ReportSectionNote | null;
};

export type ReportCalendarYear = {
  yearId: number;
  /** "2026" or "2026–2027". */
  label: string;
  start: string;
  end: string;
  /** The year that holds today. */
  current: boolean;
  /** The club was registered during this year. */
  registeredIn: boolean;
  /** The twelve months of the year, from its start. */
  months: YearMonth[];
  cells: ReportCalendarCell[];
};

const pad = (n: number) => String(n).padStart(2, "0");
const monthKey = (value: YearMonth) => `${value.year}-${pad(value.month)}`;
const day = (value: string | null | undefined) => (value ? value.slice(0, 10) : "");

function lastDayOf(value: YearMonth): string {
  const last = new Date(Date.UTC(value.year, value.month, 0)).getUTCDate();
  return `${monthKey(value)}-${pad(last)}`;
}

/** The twelve months of an ecclesiastical year, from its `start_date`. */
export function yearMonthsOf(year: Pick<YearBounds, "start_date">): YearMonth[] {
  return [1, 2, 3, 4].flatMap((quarter) => quarterMonths(year, quarter));
}

function gapState(start: string, end: string, registered: string | null, today: string): ReportCellState {
  if (registered && end < registered) return "beforeClub";
  if (start > today) return "notStarted";
  return "missing";
}

type PeriodReport = {
  club_section_id: number;
  status?: string | null;
  finalized_at?: string | null;
  id: number;
  sectionName: string | null;
};

/**
 * Sections of a club the viewer can know about: the ones in a returned report
 * row or in the club's monthly delivery, both scoped by the API to the
 * sections the viewer holds. A section that owes no month and has no report
 * never shows up.
 */
export function visibleSectionIds({
  order,
  quarterly,
  annual,
  delivery,
}: {
  order: number[];
  quarterly: QuarterlyReport[];
  annual: AnnualReport[];
  delivery: ClubDelivery | null;
}): number[] {
  const seen = new Set<number>();
  for (const report of quarterly) seen.add(report.club_section_id);
  for (const report of annual) seen.add(report.club_section_id);
  for (const year of delivery?.years ?? []) {
    for (const section of year.sections) {
      if (section.months.length > 0) seen.add(section.club_section_id);
    }
  }
  const ordered = order.filter((id) => seen.has(id));
  const extra = [...seen].filter((id) => !order.includes(id)).sort((a, b) => a - b);
  return [...ordered, ...extra];
}

function sectionRow({
  sectionId,
  report,
  months,
  start,
  today,
  owed,
  registered,
}: {
  sectionId: number;
  report: PeriodReport | undefined;
  months: YearMonth[];
  start: string;
  today: string;
  /** Months of the year the section owes, from the delivery; null when not loaded. */
  owed: ClubDeliveryMonth[] | null;
  registered: string | null;
}): ReportCalendarSection {
  const end = months.length > 0 ? lastDayOf(months[months.length - 1]) : "";
  const owedByMonth = new Map((owed ?? []).map((month) => [monthKey(month), month]));
  // Same universe as the Reportes board: the months the backend says the
  // section owes. Without the delivery, every month of the period counts.
  const applicable = owed ? months.filter((m) => owedByMonth.has(monthKey(m))) : months;

  if (report) {
    let note: ReportSectionNote | null = null;
    const first = applicable[0];
    if (applicable.length > 0 && applicable.length < months.length && first) {
      note = applicable.length === 1 ? { kind: "only", months: [first.month] } : { kind: "since", months: [first.month] };
    }
    const lateMonths = applicable.filter((m) => owedByMonth.get(monthKey(m))?.state === "late").map((m) => m.month);
    // A late month matters more than where the section started.
    if (lateMonths.length > 0) note = { kind: "missing", months: lateMonths };
    return {
      sectionId,
      fallbackName: report.sectionName,
      state: "report",
      id: report.id,
      reportState: report.status === "finalized" ? "closed" : "open",
      note,
    };
  }

  if (start > today || (registered && end && end < registered) || applicable.length === 0) {
    return { sectionId, fallbackName: null, state: "none", id: null, reportState: null, note: null };
  }
  return { sectionId, fallbackName: null, state: "missing", id: null, reportState: null, note: null };
}

function periodState(reports: PeriodReport[], gap: ReportCellState): { state: ReportCellState; closedAt: string | null } {
  if (reports.length === 0) return { state: gap, closedAt: null };
  if (reports.some((report) => report.status !== "finalized")) return { state: "open", closedAt: null };
  const dates = reports.map((report) => report.finalized_at).filter((date): date is string => !!date);
  return { state: "closed", closedAt: dates.sort().at(-1) ?? null };
}

/** Shared state of a period plus its rows: a period outside the club's life owes nothing. */
function settle(
  reports: PeriodReport[],
  gap: ReportCellState,
  rows: ReportCalendarSection[],
): { state: ReportCellState; closedAt: string | null; sections: ReportCalendarSection[] } {
  const period = periodState(reports, gap);
  const outside = period.state === "beforeClub" || period.state === "notStarted";
  return {
    ...period,
    sections: outside ? rows.map((row) => (row.state === "missing" ? { ...row, state: "none" as const } : row)) : rows,
  };
}

/**
 * The years on screen: the catalog's plus any a report carries (so the tab
 * still works when the catalog failed), only those already started and not
 * ended before the club existed (unless they hold a report). Newest first.
 */
function yearsOnScreen(
  catalog: readonly CalendarYear[],
  quarterly: QuarterlyReport[],
  annual: AnnualReport[],
  registered: string | null,
  today: string,
): CalendarYear[] {
  const byId = new Map<number, CalendarYear>();
  for (const year of catalog) byId.set(year.id, { ...year, start_date: day(year.start_date), end_date: day(year.end_date) });
  for (const report of [...quarterly, ...annual]) {
    const embedded = report.ecclesiastical_year;
    if (!embedded?.start_date || !embedded.end_date || byId.has(embedded.year_id)) continue;
    byId.set(embedded.year_id, { id: embedded.year_id, start_date: day(embedded.start_date), end_date: day(embedded.end_date) });
  }
  const withReports = new Set<number>([
    ...quarterly.map((report) => report.ecclesiastical_year_id ?? 0),
    ...annual.map((report) => report.ecclesiastical_year_id),
  ]);
  return [...byId.values()]
    .filter((year) => {
      if (withReports.has(year.id)) return true;
      if (year.start_date > today) return false;
      return !(registered && year.end_date < registered);
    })
    .sort((a, b) => b.start_date.localeCompare(a.start_date));
}

export function buildReportCalendar({
  years: catalog,
  annual,
  quarterly,
  sections: sectionOrder = [],
  delivery = null,
  registeredAt,
  today,
}: {
  /** Ecclesiastical years of the catalog. */
  years: readonly CalendarYear[];
  annual: AnnualReport[];
  quarterly: QuarterlyReport[];
  /** The club's sections in display order (ids). */
  sections?: number[];
  /** Monthly delivery of the club (already scoped by the API); null when not loaded. */
  delivery?: ClubDelivery | null;
  /** Club `created_at` (ISO); null when unknown. */
  registeredAt: string | null;
  /** "YYYY-MM-DD" in the display zone. */
  today: string;
}): ReportCalendarYear[] {
  const registered = registeredAt ? registeredAt.slice(0, 10) : null;
  const toPeriod = (report: QuarterlyReport | AnnualReport, id: number): PeriodReport => ({
    club_section_id: report.club_section_id,
    status: report.status,
    finalized_at: report.finalized_at,
    id,
    sectionName: report.club_section?.club_type?.name ?? null,
  });
  const quarters = new Map<string, PeriodReport[]>();
  for (const report of quarterly) {
    if (report.ecclesiastical_year_id == null || report.quarter == null) continue;
    const key = `${report.ecclesiastical_year_id}-${report.quarter}`;
    quarters.set(key, [...(quarters.get(key) ?? []), toPeriod(report, report.quarterly_report_id)]);
  }
  const annuals = new Map<number, PeriodReport[]>();
  for (const report of annual) {
    const id = report.ecclesiastical_year_id;
    annuals.set(id, [...(annuals.get(id) ?? []), toPeriod(report, report.annual_report_id)]);
  }

  const visible = visibleSectionIds({ order: sectionOrder, quarterly, annual, delivery });
  const owedBy = new Map<string, ClubDeliveryMonth[]>();
  for (const year of delivery?.years ?? []) {
    for (const section of year.sections) {
      owedBy.set(`${year.ecclesiastical_year.year_id}:${section.club_section_id}`, section.months);
    }
  }
  const rowsFor = (yearId: number, reports: PeriodReport[], months: YearMonth[], start: string) =>
    visible.map((sectionId) =>
      sectionRow({
        sectionId,
        report: reports.find((report) => report.club_section_id === sectionId),
        months,
        start,
        today,
        owed: delivery ? (owedBy.get(`${yearId}:${sectionId}`) ?? []) : null,
        registered,
      }),
    );

  return yearsOnScreen(catalog, quarterly, annual, registered, today).map((year) => {
    const months = yearMonthsOf(year);
    const cells: ReportCalendarCell[] = [1, 2, 3, 4].map((quarter) => {
      const quarterly3 = months.slice((quarter - 1) * 3, quarter * 3);
      const start = quarterly3[0] ? `${monthKey(quarterly3[0])}-01` : year.start_date;
      const end = quarterly3[2] ? lastDayOf(quarterly3[2]) : year.end_date;
      const reports = quarters.get(`${year.id}-${quarter}`) ?? [];
      return {
        key: `q-${year.id}-${quarter}`,
        kind: "quarterly",
        quarter,
        period: formatPeriodParam({ kind: "quarterly", yearId: year.id, quarter }),
        start,
        end,
        ...settle(reports, gapState(start, end, registered, today), rowsFor(year.id, reports, quarterly3, start)),
      };
    });
    const reports = annuals.get(year.id) ?? [];
    cells.push({
      key: `a-${year.id}`,
      kind: "annual",
      quarter: null,
      period: formatPeriodParam({ kind: "annual", yearId: year.id }),
      start: year.start_date,
      end: year.end_date,
      ...settle(
        reports,
        gapState(year.start_date, year.end_date, registered, today),
        rowsFor(year.id, reports, months, year.start_date),
      ),
    });
    return {
      yearId: year.id,
      label: yearSpan(year),
      start: year.start_date,
      end: year.end_date,
      current: year.start_date <= today && today <= year.end_date,
      registeredIn: Boolean(registered && year.start_date <= registered && registered <= year.end_date),
      months,
      cells,
    };
  });
}
