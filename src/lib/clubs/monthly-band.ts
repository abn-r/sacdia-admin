import type { ClubMonthlyReport, ClubMonthlyReports } from "@/lib/api/reports";

/**
 * Monthly reports of a club laid out under its report calendar: per year, one
 * row per section with a chip per month.
 *
 * Clubs never send a monthly report by hand. They fill the data during the
 * month; when the month closes the system generates it and delivers it, with
 * blank fields where the club entered nothing. So a closed month is always
 * delivered, and what matters is whether the club captured its data.
 *
 * - delivered: closed with data the club entered.
 * - deliveredBlank: closed with blank fields, the club entered nothing.
 * - capturing: the month ended and its capture is still open (the system
 *   closes it on the configured day of the next month).
 * - current: the month in course.
 * - missing: a past month the system never closed.
 * - future: a month that has not started.
 * - none: the section did not exist yet.
 */
export type MonthlyChipState =
  | "delivered"
  | "deliveredBlank"
  | "capturing"
  | "current"
  | "missing"
  | "future"
  | "none";

export type MonthlyBandChip = {
  key: string;
  month: number;
  state: MonthlyChipState;
  reportId: string | null;
  /** generated or submitted: a frozen PDF exists. */
  hasPdf: boolean;
};

export type MonthlyBandRow = {
  sectionId: number;
  /** Twelve chips, January to December. */
  months: MonthlyBandChip[];
  /** Closed months so far: delivered + deliveredBlank + missing. */
  expected: number;
  delivered: number;
  blank: number;
  /** Months (1–12) never closed. */
  missingMonths: number[];
  /** Months (1–12) whose capture is still open, the current one excluded. */
  capturingMonths: number[];
};

export type MonthlyBandYear = { year: number; rows: MonthlyBandRow[] };

const pad = (n: number) => String(n).padStart(2, "0");
const monthKey = (year: number, month: number) => `${year}-${pad(month)}`;

function previousMonthKey(today: string): string {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  return month === 1 ? monthKey(year - 1, 12) : monthKey(year, month - 1);
}

function isClosed(report: ClubMonthlyReport): boolean {
  return report.status === "generated" || report.status === "submitted";
}

function chipState(
  key: string,
  report: ClubMonthlyReport | undefined,
  sectionStart: string | null,
  now: string,
  previous: string,
): MonthlyChipState {
  if (report && isClosed(report)) {
    return report.has_club_data ? "delivered" : "deliveredBlank";
  }
  if (key > now) return "future";
  if (key === now) return "current";
  if (!report && sectionStart !== null && key < sectionStart) return "none";
  // A draft, or the month just ended without one: its capture is still open
  // until the system closes it.
  if (report || key === previous) return "capturing";
  return "missing";
}

/**
 * Builds the band for each requested year. `sectionOrder` lists the club's
 * sections in display order; a section gets a row in a year when it is active
 * or has reports that year, and it existed by the end of it.
 */
export function buildMonthlyBand({
  data,
  sectionOrder,
  years,
  today,
}: {
  data: ClubMonthlyReports;
  sectionOrder: number[];
  years: number[];
  /** "YYYY-MM-DD" in the display zone. */
  today: string;
}): MonthlyBandYear[] {
  const now = today.slice(0, 7);
  const previous = previousMonthKey(today);
  const sections = new Map(data.sections.map((section) => [section.club_section_id, section]));
  const reports = new Map<string, ClubMonthlyReport>();
  for (const report of data.reports) {
    reports.set(`${report.club_section_id}:${monthKey(report.year, report.month)}`, report);
  }

  return years.map((year) => {
    const rows: MonthlyBandRow[] = [];
    for (const sectionId of sectionOrder) {
      const section = sections.get(sectionId);
      if (!section) continue;
      const sectionStart = section.created_at ? section.created_at.slice(0, 7) : null;
      const hasReportsThisYear = data.reports.some(
        (report) => report.club_section_id === sectionId && report.year === year,
      );
      if (!hasReportsThisYear) {
        if (!section.active) continue;
        if (sectionStart !== null && sectionStart > monthKey(year, 12)) continue;
      }

      const row: MonthlyBandRow = {
        sectionId,
        months: [],
        expected: 0,
        delivered: 0,
        blank: 0,
        missingMonths: [],
        capturingMonths: [],
      };
      for (let month = 1; month <= 12; month += 1) {
        const key = monthKey(year, month);
        const report = reports.get(`${sectionId}:${key}`);
        const state = chipState(key, report, sectionStart, now, previous);
        row.months.push({
          key: `${sectionId}:${key}`,
          month,
          state,
          reportId: report?.monthly_report_id ?? null,
          hasPdf: report !== undefined && isClosed(report),
        });
        if (state === "delivered" || state === "deliveredBlank") {
          row.expected += 1;
          row.delivered += 1;
          if (state === "deliveredBlank") row.blank += 1;
        } else if (state === "missing") {
          row.expected += 1;
          row.missingMonths.push(month);
        } else if (state === "capturing") {
          row.capturingMonths.push(month);
        }
      }
      rows.push(row);
    }
    return { year, rows };
  });
}
