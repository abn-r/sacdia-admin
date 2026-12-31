import { calendarMonthName, parseIsoDateParts, todayInDisplayZone } from "@/lib/format-locale";
import type { ReportKind } from "@/lib/api/reports-delivery";

/**
 * Report periods as the panel names them in the URL:
 * - monthly `?period=2026-11`
 * - quarterly `?period=<ecclesiasticalYearId>-t<1..4>`
 * - annual `?period=<ecclesiasticalYearId>`
 */
export type MonthlyPeriodRef = { kind: "monthly"; year: number; month: number };
export type QuarterlyPeriodRef = { kind: "quarterly"; yearId: number; quarter: number };
export type AnnualPeriodRef = { kind: "annual"; yearId: number };
export type PeriodRef = MonthlyPeriodRef | QuarterlyPeriodRef | AnnualPeriodRef;

/** What the period math needs from an ecclesiastical year. */
export type YearBounds = { id: number; start_date: string; end_date: string };

type YearMonth = { year: number; month: number };

const QUARTER_PREFIX: Record<string, string> = { es: "T", en: "Q", fr: "T", "pt-BR": "T" };

export function parsePeriodParam(kind: "monthly", raw: string | null | undefined): MonthlyPeriodRef | null;
export function parsePeriodParam(kind: "quarterly", raw: string | null | undefined): QuarterlyPeriodRef | null;
export function parsePeriodParam(kind: "annual", raw: string | null | undefined): AnnualPeriodRef | null;
export function parsePeriodParam(kind: ReportKind, raw: string | null | undefined): PeriodRef | null;
export function parsePeriodParam(kind: ReportKind, raw: string | null | undefined): PeriodRef | null {
  const value = raw?.trim() ?? "";
  if (kind === "monthly") {
    const match = /^(\d{4})-(\d{1,2})$/.exec(value);
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    if (year < 2000 || year > 2100 || month < 1 || month > 12) return null;
    return { kind, year, month };
  }
  if (kind === "quarterly") {
    const match = /^(\d{1,9})-t([1-4])$/i.exec(value);
    if (!match) return null;
    const yearId = Number(match[1]);
    return yearId > 0 ? { kind, yearId, quarter: Number(match[2]) } : null;
  }
  if (!/^\d{1,9}$/.test(value)) return null;
  const yearId = Number(value);
  return yearId > 0 ? { kind, yearId } : null;
}

export function formatPeriodParam(ref: PeriodRef): string {
  if (ref.kind === "monthly") return `${ref.year}-${String(ref.month).padStart(2, "0")}`;
  if (ref.kind === "quarterly") return `${ref.yearId}-t${ref.quarter}`;
  return String(ref.yearId);
}

/** The current calendar month in the display zone. */
export function currentMonth(now: Date = new Date()): YearMonth {
  const parts = parseIsoDateParts(todayInDisplayZone(now));
  return parts ? { year: parts.year, month: parts.month } : { year: now.getUTCFullYear(), month: now.getUTCMonth() + 1 };
}

export function shiftMonth(year: number, month: number, delta: number): YearMonth {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

const monthIndex = (value: YearMonth) => value.year * 12 + value.month - 1;

/** The month that was cut last: the previous calendar month. */
export function defaultMonthlyPeriod(now: Date = new Date()): MonthlyPeriodRef {
  const current = currentMonth(now);
  const previous = shiftMonth(current.year, current.month, -1);
  return { kind: "monthly", ...previous };
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "Noviembre 2026". */
export function monthTitle(year: number, month: number, locale: string): string {
  return `${capitalize(calendarMonthName(month, locale, "long"))} ${year}`;
}

/** "noviembre" inside a sentence (English keeps its capital). */
export function monthInSentence(month: number, locale: string): string {
  return calendarMonthName(month, locale, "long");
}

function startOf(year: Pick<YearBounds, "start_date">): YearMonth | null {
  const parts = parseIsoDateParts(year.start_date);
  return parts ? { year: parts.year, month: parts.month } : null;
}

/** The three months of a quarter of an ecclesiastical year: T1 starts at its start date. */
export function quarterMonths(year: Pick<YearBounds, "start_date">, quarter: number): YearMonth[] {
  const start = startOf(year);
  if (!start) return [];
  return [0, 1, 2].map((offset) => shiftMonth(start.year, start.month, (quarter - 1) * 3 + offset));
}

/** "2026" or "2026–2027" when the ecclesiastical year spans two calendar years. */
export function yearSpan(year: Pick<YearBounds, "start_date" | "end_date">): string {
  const start = parseIsoDateParts(year.start_date);
  const end = parseIsoDateParts(year.end_date);
  if (!start || !end) return "";
  return start.year === end.year ? String(start.year) : `${start.year}–${end.year}`;
}

/** "T1 2026 · ene – mar", or "T1 2026–2027 · oct – dic". English writes "Q1". */
export function quarterLabel(
  year: Pick<YearBounds, "start_date" | "end_date">,
  quarter: number,
  locale: string,
): string {
  const months = quarterMonths(year, quarter);
  const prefix = QUARTER_PREFIX[locale] ?? "T";
  const span = yearSpan(year);
  if (months.length === 0) return `${prefix}${quarter} ${span}`;
  const first = calendarMonthName(months[0].month, locale, "short");
  const last = calendarMonthName(months[2].month, locale, "short");
  return `${prefix}${quarter} ${span} · ${first} – ${last}`;
}

/** "T1 2026" without the months (crumbs, tight places). */
export function quarterShortLabel(
  year: Pick<YearBounds, "start_date" | "end_date">,
  quarter: number,
  locale: string,
): string {
  return `${QUARTER_PREFIX[locale] ?? "T"}${quarter} ${yearSpan(year)}`;
}

function sortedYears(years: readonly YearBounds[]): YearBounds[] {
  return [...years].sort((a, b) => a.start_date.localeCompare(b.start_date));
}

function quarterStarted(year: YearBounds, quarter: number, today: YearMonth): boolean {
  const first = quarterMonths(year, quarter)[0];
  return Boolean(first) && monthIndex(first) <= monthIndex(today);
}

/**
 * The period before (`delta = -1`) or after (`+1`), or null at the edges:
 * nothing before the first ecclesiastical year and nothing that has not
 * started yet (the current month or quarter is the last one).
 */
export function stepPeriod(
  ref: PeriodRef,
  delta: -1 | 1,
  years: readonly YearBounds[],
  now: Date = new Date(),
): PeriodRef | null {
  const today = currentMonth(now);
  const ordered = sortedYears(years);

  if (ref.kind === "monthly") {
    const target = shiftMonth(ref.year, ref.month, delta);
    if (monthIndex(target) > monthIndex(today)) return null;
    const first = ordered[0] ? startOf(ordered[0]) : null;
    if (first && monthIndex(target) < monthIndex(first)) return null;
    return { kind: "monthly", ...target };
  }

  const position = ordered.findIndex((year) => year.id === ref.yearId);
  if (position < 0) return null;

  if (ref.kind === "annual") {
    const target = ordered[position + delta];
    if (!target) return null;
    const start = startOf(target);
    if (!start || monthIndex(start) > monthIndex(today)) return null;
    return { kind: "annual", yearId: target.id };
  }

  let yearIndex = position;
  let quarter = ref.quarter + delta;
  if (quarter < 1) {
    yearIndex -= 1;
    quarter = 4;
  } else if (quarter > 4) {
    yearIndex += 1;
    quarter = 1;
  }
  const target = ordered[yearIndex];
  if (!target || !quarterStarted(target, quarter, today)) return null;
  return { kind: "quarterly", yearId: target.id, quarter };
}

/** Same section, another kind: the period of `kind` that holds `ref`'s first month. */
export function periodOfKind(
  ref: PeriodRef,
  kind: ReportKind,
  years: readonly YearBounds[],
  now: Date = new Date(),
): PeriodRef | null {
  if (ref.kind === kind) return ref;
  const ordered = sortedYears(years);
  const today = currentMonth(now);

  if (ref.kind === "monthly") {
    const year = ordered.find((y) => {
      const start = startOf(y);
      const end = parseIsoDateParts(y.end_date);
      if (!start || !end) return false;
      const index = monthIndex(ref);
      return index >= monthIndex(start) && index <= monthIndex({ year: end.year, month: end.month });
    });
    if (!year) return null;
    if (kind === "annual") return { kind, yearId: year.id };
    const start = startOf(year)!;
    return { kind: "quarterly", yearId: year.id, quarter: Math.floor((monthIndex(ref) - monthIndex(start)) / 3) + 1 };
  }

  const year = ordered.find((y) => y.id === ref.yearId);
  if (!year) return null;
  if (kind === "annual") return { kind, yearId: ref.yearId };
  if (kind === "quarterly") {
    let quarter = 4;
    while (quarter > 1 && !quarterStarted(year, quarter, today)) quarter -= 1;
    return { kind, yearId: ref.yearId, quarter };
  }
  const months = ref.kind === "quarterly" ? quarterMonths(year, ref.quarter) : quarterMonths(year, 1).concat(
    quarterMonths(year, 2),
    quarterMonths(year, 3),
    quarterMonths(year, 4),
  );
  const passed = months.filter((m) => monthIndex(m) < monthIndex(today));
  const pick = passed.at(-1) ?? months[0];
  return pick ? { kind: "monthly", ...pick } : null;
}
