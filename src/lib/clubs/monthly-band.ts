import type { ClubDelivery, ClubDeliveryMonth } from "@/lib/api/reports-delivery";
import { yearMonthsOf, type CalendarYear, type YearMonth } from "@/lib/clubs/report-calendar";

/**
 * Monthly reports of a club laid out under its report calendar: per
 * ecclesiastical year, one row per section with a chip per month, in the
 * year's own order (T1 starts at `start_date`).
 *
 * The states come resolved from the backend (`GET /reports/delivery/club/:id`),
 * computed like the Reportes board, and only for the months a section owes:
 * an enrollment of the year that is active or closed, or a monthly report of
 * the month. The states are the board's:
 *
 * - delivered: delivered with data the club entered.
 * - empty: delivered without club data.
 * - capture: the month in course, or the one that just ended while its
 *   capture is still open.
 * - late: a past month that was not delivered.
 * - closedUndelivered: final state of an enrollment never validated; it does
 *   not count toward compliance.
 * - future: a month that has not started.
 * - none: the section does not owe the month.
 */
export type MonthlyChipState = "delivered" | "empty" | "capture" | "late" | "closedUndelivered" | "future" | "none";

export type MonthlyBandChip = {
  key: string;
  year: number;
  month: number;
  state: MonthlyChipState;
  reportId: string | null;
  /** generated or submitted: a frozen PDF exists. */
  hasPdf: boolean;
};

export type MonthlyBandRow = {
  sectionId: number;
  /** Twelve chips, in the ecclesiastical year's order. */
  months: MonthlyBandChip[];
  /** Months that count: delivered + empty + late. */
  expected: number;
  delivered: number;
  empty: number;
  late: YearMonth[];
  /** Months whose capture is still open, the current one excluded. */
  capturing: YearMonth[];
  closedUndelivered: number;
};

export type MonthlyBandYear = { yearId: number; rows: MonthlyBandRow[] };

const pad = (n: number) => String(n).padStart(2, "0");
const monthKey = (value: YearMonth) => `${value.year}-${pad(value.month)}`;

const CHIP_STATE: Record<ClubDeliveryMonth["state"], MonthlyChipState> = {
  delivered: "delivered",
  empty: "empty",
  capture: "capture",
  late: "late",
  closed_undelivered: "closedUndelivered",
  not_started: "future",
};

/**
 * Builds the band for each year. A section gets a row in a year when it owes
 * at least one month of it; `sectionOrder` lists the club's sections in
 * display order, any other section the API sends goes last.
 */
export function buildMonthlyBand({
  data,
  sectionOrder,
  years,
  today,
}: {
  data: ClubDelivery;
  sectionOrder: number[];
  years: readonly CalendarYear[];
  /** "YYYY-MM-DD" in the display zone. */
  today: string;
}): MonthlyBandYear[] {
  const now = today.slice(0, 7);
  const byYear = new Map(data.years.map((year) => [year.ecclesiastical_year.year_id, year.sections]));

  return years.map((year) => {
    const months = yearMonthsOf(year);
    const sections = byYear.get(year.id) ?? [];
    const order = (id: number) => {
      const index = sectionOrder.indexOf(id);
      return index === -1 ? sectionOrder.length : index;
    };
    const rows: MonthlyBandRow[] = [...sections]
      .filter((section) => section.months.length > 0)
      .sort((a, b) => order(a.club_section_id) - order(b.club_section_id) || a.club_section_id - b.club_section_id)
      .map((section) => {
        const owed = new Map(section.months.map((month) => [monthKey(month), month]));
        const row: MonthlyBandRow = {
          sectionId: section.club_section_id,
          months: [],
          expected: 0,
          delivered: 0,
          empty: 0,
          late: [],
          capturing: [],
          closedUndelivered: 0,
        };
        for (const value of months) {
          const key = monthKey(value);
          const month = owed.get(key);
          const state: MonthlyChipState = month ? CHIP_STATE[month.state] : "none";
          row.months.push({
            key: `${section.club_section_id}:${key}`,
            year: value.year,
            month: value.month,
            state,
            reportId: month?.monthly_report_id ?? null,
            hasPdf: month?.status === "submitted" || month?.status === "generated",
          });
          if (state === "delivered" || state === "empty") {
            row.expected += 1;
            row.delivered += 1;
            if (state === "empty") row.empty += 1;
          } else if (state === "late") {
            row.expected += 1;
            row.late.push(value);
          } else if (state === "capture" && key !== now) {
            row.capturing.push(value);
          } else if (state === "closedUndelivered") {
            row.closedUndelivered += 1;
          }
        }
        return row;
      });
    return { yearId: year.id, rows };
  });
}
