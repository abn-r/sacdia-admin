import { parseDateKey } from "@/lib/activities/helpers";
import type { Period } from "@/lib/activities/period";
import { localeToBcp47 } from "@/lib/format-locale";

/** Display labels of the «Actividades» list in the panel language. */

function capitalize(text: string, locale: string): string {
  return text ? text.charAt(0).toLocaleUpperCase(localeToBcp47(locale)) + text.slice(1) : text;
}

/** «Noviembre» for `2026-11`. */
export function monthName(month: string, locale: string): string {
  const date = parseDateKey(`${month}-01`);
  return capitalize(date.toLocaleDateString(localeToBcp47(locale), { month: "long" }), locale);
}

/** «nov» for `2026-11-24`. */
export function shortMonth(day: string, locale: string): string {
  return parseDateKey(day)
    .toLocaleDateString(localeToBcp47(locale), { month: "short" })
    .replace(/\./g, "");
}

/** «24 nov» for `2026-11-24`. */
export function shortDate(day: string, locale: string): string {
  return `${parseDateKey(day).getDate()} ${shortMonth(day, locale)}`;
}

/** «mar» for `2026-11-24`. */
export function weekdayShort(day: string, locale: string): string {
  return parseDateKey(day)
    .toLocaleDateString(localeToBcp47(locale), { weekday: "short" })
    .replace(/\./g, "");
}

/** Monday-first weekday names («Lun» … «Dom»). */
export function weekdayHeads(locale: string): string[] {
  // 2026-11-23 is a Monday.
  return Array.from({ length: 7 }, (_, index) =>
    capitalize(weekdayShort(`2026-11-${String(23 + index).padStart(2, "0")}`, locale), locale),
  );
}

export function percent(rate: number): number {
  return Math.round(rate * 100);
}

type Translate = (key: "yearLabel" | "monthLabel" | "quarterLabel" | "range", values: Record<string, string | number>) => string;

/** «Trimestre oct–dic 2026», «Noviembre 2026» or «Año 2026». */
export function periodLabel(period: Period, locale: string, t: Translate): string {
  if (period.kind === "anio") return t("yearLabel", { year: period.year });
  if (period.kind === "mes") {
    return t("monthLabel", { month: monthName(period.from.slice(0, 7), locale), year: period.year });
  }
  return t("quarterLabel", {
    from: shortMonth(period.from, locale),
    to: shortMonth(period.to, locale),
    year: period.year,
  });
}

/** «1 oct – 31 dic». */
export function periodRangeLabel(period: Period, locale: string, t: Translate): string {
  return t("range", { from: shortDate(period.from, locale), to: shortDate(period.to, locale) });
}
