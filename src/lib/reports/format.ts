import { formatCalendarDate, todayInDisplayZone } from "@/lib/format-locale";

/** A bare `YYYY-MM-DD` is already a calendar day: never shift it through a time zone. */
const CALENDAR_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Calendar day of an instant in the display zone («5 dic 2026»), or "—". */
export function formatInstantDay(iso: string | null | undefined, locale: string): string {
  if (!iso) return "—";
  if (CALENDAR_DAY.test(iso)) return formatCalendarDate(iso, locale, "short");
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return formatCalendarDate(todayInDisplayZone(date), locale, "short");
}

/** «5 de diciembre de 2026» for an instant in the display zone. */
export function formatInstantDayLong(iso: string | null | undefined, locale: string): string {
  if (!iso) return "—";
  if (CALENDAR_DAY.test(iso)) return formatCalendarDate(iso, locale, "long");
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return formatCalendarDate(todayInDisplayZone(date), locale, "long");
}

/** Whole days from now until an instant (0 when it already passed). */
export function daysUntil(iso: string | null | undefined, now: Date = new Date()): number {
  if (!iso) return 0;
  const target = new Date(iso).getTime();
  if (Number.isNaN(target)) return 0;
  return Math.max(0, Math.ceil((target - now.getTime()) / 86_400_000));
}

/** «noviembre, diciembre y enero» with the locale's list words. */
export function joinWords(words: readonly string[], locale: string): string {
  if (words.length <= 1) return words.join("");
  return new Intl.ListFormat(locale === "pt-BR" ? "pt-BR" : locale, { style: "long", type: "conjunction" }).format(
    words,
  );
}
