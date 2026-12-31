import type {
  YearEndBlockerKey,
  YearEndClosure,
  YearEndPreview,
  YearEndStep,
  YearEndYear,
} from "@/lib/api/year-end";
import { parseIsoDateParts, SACDIA_DISPLAY_TIMEZONE } from "@/lib/format-locale";
import { boardHref, REPORTS_BASE } from "@/lib/reports/board-url";
import { formatPeriodParam } from "@/lib/reports/period";

/**
 * Pure model of the Cierre de año screen. Every date comes from the year's
 * `start_date` / `end_date` and the backend's `closes_at`; nothing assumes a
 * January–December year.
 */

export type ZonedMoment = { date: string; time: string };

const pad = (n: number) => String(n).padStart(2, "0");

/** Calendar date and hh:mm of an instant in the panel's zone (Mexico City). */
export function zonedMoment(iso: string | null | undefined): ZonedMoment | null {
  if (!iso) return null;
  const instant = new Date(iso);
  if (Number.isNaN(instant.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: SACDIA_DISPLAY_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour")}:${get("minute")}` };
}

/**
 * The closing as people read it: the last minute of the year («31 dic, 23:59»)
 * and the instant the process starts («1 ene 2027, 00:00»), both from `closes_at`.
 */
export function closingMoments(closesAt: string | null | undefined): { lastMinute: ZonedMoment; start: ZonedMoment } | null {
  const start = zonedMoment(closesAt);
  if (!start || !closesAt) return null;
  const lastMinute = zonedMoment(new Date(new Date(closesAt).getTime() - 60_000).toISOString());
  return lastMinute ? { lastMinute, start } : null;
}

/** "YYYY-MM-DD" of the day after a calendar date (E + 1). */
export function dayAfter(date: string): string | null {
  const parts = parseIsoDateParts(date);
  if (!parts) return null;
  const next = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + 1));
  return `${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}-${pad(next.getUTCDate())}`;
}

/** The month that holds `end_date`: its monthly report is delivered when the year closes. */
export function closingMonth(year: Pick<YearEndYear, "end_date">): { year: number; month: number } | null {
  const parts = parseIsoDateParts(year.end_date);
  return parts ? { year: parts.year, month: parts.month } : null;
}

/** Closing-month reports the system delivers: every active enrollment's, also the ones nobody opened. */
export function closeMonthTotal(preview: Pick<YearEndPreview, "close_month_reports">): number {
  const c = preview.close_month_reports;
  return c.with_data + c.without_data + c.not_opened + c.generated;
}

export type BlockerTarget = "reports" | "folders" | "investitures" | "enrollments";

const BLOCKER_TARGET: Record<YearEndBlockerKey, BlockerTarget> = {
  not_opened: "reports",
  late: "reports",
  no_data: "reports",
  folders: "folders",
  investitures: "investitures",
  enrollments: "enrollments",
};

/** Where each target is resolved; the page checks access before linking. */
export const BLOCKER_PATHS: Record<BlockerTarget, string> = {
  reports: REPORTS_BASE.monthly,
  folders: "/dashboard/clubs/evidence-folders",
  investitures: "/dashboard/investiture-requests",
  enrollments: "/dashboard/club-enrollments",
};

export function blockerTarget(key: YearEndBlockerKey): BlockerTarget {
  return BLOCKER_TARGET[key];
}

/**
 * Link of a blocker: the monthly ones open «Por atender» of Reportes on the
 * closing month (late ones on the board's default month); the rest, their queue.
 */
export function blockerHref(key: YearEndBlockerKey, closing: { year: number; month: number } | null): string {
  const target = BLOCKER_TARGET[key];
  if (target !== "reports") return BLOCKER_PATHS[target];
  const period =
    key !== "late" && closing ? formatPeriodParam({ kind: "monthly", year: closing.year, month: closing.month }) : undefined;
  return boardHref(REPORTS_BASE.monthly, { period, view: "attention" });
}

/** Failures still recorded and retries made, over every step. */
export function closureHealth(closure: Pick<YearEndClosure, "steps">): { failures: number; retries: number } {
  return closure.steps.reduce(
    (sum, step) => ({
      failures: sum.failures + step.failures.length,
      retries: sum.retries + Math.max(step.attempts - 1, 0),
    }),
    { failures: 0, retries: 0 },
  );
}

export function stepCount(step: Pick<YearEndStep, "counts"> | undefined, key: string): number {
  const value = step?.counts[key];
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

export const YEAR_END_PATH = "/dashboard/year-end";
export const CATALOG_YEARS_PATH = "/dashboard/catalogs/ecclesiastical-years";
