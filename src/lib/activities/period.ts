import { addDaysKey, parseDateKey, toDateKey } from "@/lib/activities/helpers";

/**
 * Period and view of the «Actividades» list, kept in the URL so a link reopens
 * the same screen: `?vista=seccion|calendario|lista&periodo=trimestre|mes|anio&fecha=YYYY-MM-DD&cal=YYYY-MM`.
 * The period governs every view; the calendar month (`cal`) never moves it.
 */

export const VIEW_PARAM = "vista";
export const PERIOD_PARAM = "periodo";
export const DATE_PARAM = "fecha";
export const CALENDAR_MONTH_PARAM = "cal";
/** Remembered view (first visit lands on «Por sección»). Read by the server so there is no flash. */
export const VIEW_COOKIE = "sacdia_admin_activities_view";

export const BOARD_VIEWS = ["seccion", "calendario", "lista"] as const;
export type BoardView = (typeof BOARD_VIEWS)[number];
export const DEFAULT_VIEW: BoardView = "seccion";

export const PERIOD_KINDS = ["trimestre", "mes", "anio"] as const;
export type PeriodKind = (typeof PERIOD_KINDS)[number];

export type Period = {
  kind: PeriodKind;
  /** First day, inclusive. */
  from: string;
  /** Last day, inclusive. */
  to: string;
  /** Year of `from`. */
  year: number;
  /** Month index (0-11) of `from`. */
  month: number;
};

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_KEY = /^\d{4}-\d{2}$/;

type Param = string | string[] | null | undefined;

function first(value: Param): string | undefined {
  return Array.isArray(value) ? value[0] : (value ?? undefined);
}

export function isBoardView(value: unknown): value is BoardView {
  return typeof value === "string" && (BOARD_VIEWS as readonly string[]).includes(value);
}

/** `?vista=` wins; then the remembered choice; a first visit has none and lands on «Por sección». */
export function readBoardView(param: Param, remembered?: string | null): BoardView {
  const raw = first(param);
  if (isBoardView(raw)) return raw;
  return isBoardView(remembered) ? remembered : DEFAULT_VIEW;
}

function isRealDate(value: string | undefined): value is string {
  if (!value || !DATE_KEY.test(value)) return false;
  return toDateKey(parseDateKey(value)) === value;
}

export function periodOf(kind: PeriodKind, anchor: string): Period {
  const date = parseDateKey(anchor);
  const year = date.getFullYear();
  const month = date.getMonth();
  if (kind === "mes") {
    return {
      kind,
      from: toDateKey(new Date(year, month, 1)),
      to: toDateKey(new Date(year, month + 1, 0)),
      year,
      month,
    };
  }
  if (kind === "anio") {
    return { kind, from: `${year}-01-01`, to: `${year}-12-31`, year, month: 0 };
  }
  const quarterStart = Math.floor(month / 3) * 3;
  return {
    kind: "trimestre",
    from: toDateKey(new Date(year, quarterStart, 1)),
    to: toDateKey(new Date(year, quarterStart + 3, 0)),
    year,
    month: quarterStart,
  };
}

/** `?periodo=&fecha=`; an unknown kind is a quarter and an invalid date is today. */
export function readPeriod(kindParam: Param, dateParam: Param, today: string): Period {
  const rawKind = first(kindParam);
  const kind = (PERIOD_KINDS as readonly string[]).includes(rawKind ?? "") ? (rawKind as PeriodKind) : "trimestre";
  const rawDate = first(dateParam);
  return periodOf(kind, isRealDate(rawDate) ? rawDate : today);
}

/** Anchor of the period `delta` steps away (previous = -1). */
export function shiftPeriod(period: Period, delta: number): string {
  if (period.kind === "anio") return `${period.year + delta}-01-01`;
  const step = period.kind === "mes" ? 1 : 3;
  return toDateKey(new Date(period.year, period.month + step * delta, 1));
}

export function periodContains(period: Period, day: string): boolean {
  return period.from <= day && day <= period.to;
}

export function monthKey(day: string): string {
  return day.slice(0, 7);
}

/** `YYYY-MM` of every month the period covers. */
export function periodMonths(period: Period): string[] {
  const months: string[] = [];
  for (let cursor = new Date(period.year, period.month, 1); toDateKey(cursor) <= period.to; cursor.setMonth(cursor.getMonth() + 1)) {
    months.push(monthKey(toDateKey(cursor)));
  }
  return months;
}

/**
 * The one month the calendar shows: the period itself for «Mes»; otherwise
 * `?cal=` when it belongs to the period, else today's month when inside, else the first.
 */
export function calendarMonth(period: Period, calParam: Param, today: string): string {
  const months = periodMonths(period);
  if (period.kind === "mes") return months[0]!;
  const raw = first(calParam);
  if (raw && MONTH_KEY.test(raw) && months.includes(raw)) return raw;
  const current = monthKey(today);
  return months.includes(current) ? current : months[0]!;
}

/**
 * What changing the period kind writes to the URL. Outside the calendar the new
 * period keeps today when the old one held it, else its first day. In the
 * calendar the shown month stays: it becomes the period («Mes») or the
 * quarter/year that contains it keeps it selected.
 */
export function changePeriodKind(
  current: Period,
  nextKind: PeriodKind,
  today: string,
  shownMonth: string | null,
): { fecha: string; cal: string | null } {
  if (shownMonth) {
    return { fecha: `${shownMonth}-01`, cal: nextKind === "mes" ? null : shownMonth };
  }
  return { fecha: periodContains(current, today) ? today : current.from, cal: null };
}

/** Days of the month grid, Monday first, whole weeks (out-of-month days included). */
export function monthGridDays(month: string): string[] {
  const firstDay = `${month}-01`;
  const start = parseDateKey(firstDay);
  const lastDay = toDateKey(new Date(start.getFullYear(), start.getMonth() + 1, 0));
  const isoWeekday = (key: string) => ((parseDateKey(key).getDay() + 6) % 7) + 1;
  const gridStart = addDaysKey(firstDay, 1 - isoWeekday(firstDay));
  const gridEnd = addDaysKey(lastDay, 7 - isoWeekday(lastDay));
  const days: string[] = [];
  for (let day = gridStart; day <= gridEnd; day = addDaysKey(day, 1)) days.push(day);
  return days;
}
