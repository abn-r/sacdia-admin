import type { Activity } from "@/lib/api/activities";
import { localeToBcp47, SACDIA_DISPLAY_TIMEZONE } from "@/lib/format-locale";
import { parseDateKey } from "@/lib/activities/helpers";

/** Calendar date of "now" in the panel zone, so the server and the browser agree on "today". */
export function todayKey(now: Date = new Date(), timeZone: string = SACDIA_DISPLAY_TIMEZONE): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export type ActivityPhase = "past" | "today" | "upcoming";

/** Where an activity sits relative to today: past ones are muted, today's gets the accent. */
export function activityPhase(activity: Pick<Activity, "activity_date" | "activity_end_date">, today: string): ActivityPhase {
  const start = activity.activity_date ?? null;
  if (!start) return "upcoming";
  const end = activity.activity_end_date && activity.activity_end_date >= start ? activity.activity_end_date : start;
  if (end < today) return "past";
  if (start <= today) return "today";
  return "upcoming";
}

function plain(date: Date, locale: string, options: Intl.DateTimeFormatOptions): string {
  return date.toLocaleDateString(localeToBcp47(locale), options).replace(/\./g, "");
}

/** English keeps its own order («Sat, Oct 10»); the others read weekday, day, month («sáb 10 oct»). */
function englishOrder(locale: string): boolean {
  return localeToBcp47(locale).startsWith("en");
}

/** A date as «mié 25 nov» in the panel language, from a `YYYY-MM-DD` key. */
export function formatDayLabel(dateKey: string, locale: string): string {
  const date = parseDateKey(dateKey);
  if (englishOrder(locale)) return plain(date, locale, { weekday: "short", day: "numeric", month: "short" });
  return `${plain(date, locale, { weekday: "short" })} ${date.getDate()} ${plain(date, locale, { month: "short" })}`;
}

/** «28 nov 2026». */
export function formatDateLabel(dateKey: string, locale: string): string {
  const date = parseDateKey(dateKey);
  if (englishOrder(locale)) return plain(date, locale, { day: "numeric", month: "short", year: "numeric" });
  return `${date.getDate()} ${plain(date, locale, { month: "short" })} ${date.getFullYear()}`;
}

/** «sábado 28 nov 2026» (detail «Fecha»). */
export function formatLongDayLabel(dateKey: string, locale: string): string {
  const date = parseDateKey(dateKey);
  if (englishOrder(locale)) return plain(date, locale, { weekday: "long", day: "numeric", month: "short", year: "numeric" });
  return `${plain(date, locale, { weekday: "long" })} ${formatDateLabel(dateKey, locale)}`;
}

/**
 * A multi-day span: «4–7 dic» within one month, «28 nov – 2 dic» across months;
 * `withYear` appends the end year («4–7 dic 2026»).
 */
export function formatRangeLabel(from: string, to: string, locale: string, withYear = false): string {
  const a = parseDateKey(from);
  const b = parseDateKey(to);
  const year = withYear ? ` ${b.getFullYear()}` : "";
  const month = (date: Date) => plain(date, locale, { month: "short" });
  const sameMonth = a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
  if (englishOrder(locale)) {
    const tail = withYear ? `, ${b.getFullYear()}` : "";
    return sameMonth
      ? `${month(a)} ${a.getDate()}–${b.getDate()}${tail}`
      : `${month(a)} ${a.getDate()} – ${month(b)} ${b.getDate()}${tail}`;
  }
  return sameMonth
    ? `${a.getDate()}–${b.getDate()} ${month(b)}${year}`
    : `${a.getDate()} ${month(a)} – ${b.getDate()} ${month(b)}${year}`;
}

/** «sábado». */
export function weekdayLong(dateKey: string, locale: string): string {
  return plain(parseDateKey(dateKey), locale, { weekday: "long" });
}
