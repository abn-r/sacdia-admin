import {
  SACDIA_DISPLAY_TIMEZONE,
  calendarMonthName,
  formatCalendarDate,
  parseIsoDateParts,
} from "@/lib/format-locale";

const CIVIL_DATE = /^(\d{4})-(\d{2})-(\d{2})/;

/**
 * Formats a civil date ("YYYY-MM-DD", no time zone) without shifting the day.
 * Returns null for empty or unparsable input.
 */
export function formatCivilDate(
  value: string | null | undefined,
  locale: string,
): string | null {
  if (!value) return null;
  const civil = CIVIL_DATE.exec(value);
  const date = civil
    ? new Date(Number(civil[1]), Number(civil[2]) - 1, Number(civil[3]))
    : new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

/**
 * Formats an instant (ISO timestamp) as a calendar date in the fixed SACDIA
 * display zone. It never depends on the host zone or ICU month names, so the
 * server render and the browser hydration produce the same text.
 */
export function formatInstantDate(
  value: string | null | undefined,
  locale: string,
): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: SACDIA_DISPLAY_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return formatCalendarDate(`${get("year")}-${get("month")}-${get("day")}`, locale);
}

type DayLocale = "es" | "en" | "fr" | "pt-BR";

function dayLocale(locale: string): DayLocale {
  if (locale.startsWith("pt")) return "pt-BR";
  if (locale.startsWith("en")) return "en";
  if (locale.startsWith("fr")) return "fr";
  return "es";
}

// Fixed tables, like the month names in `format-locale`: the server render and
// the browser hydration cannot disagree on an ICU weekday abbreviation.
const WEEKDAYS_SHORT: Record<DayLocale, readonly string[]> = {
  es: ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"],
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  fr: ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."],
  "pt-BR": ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"],
};

const WEEKDAYS_LONG: Record<DayLocale, readonly string[]> = {
  es: ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"],
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  fr: ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"],
  "pt-BR": ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"],
};

function dayParts(value: string | null | undefined) {
  const parts = parseIsoDateParts(value);
  if (!parts) return null;
  const weekday = new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay();
  return { ...parts, weekday };
}

function dayText(
  weekdayLabel: string,
  parts: { year: number; month: number; day: number },
  locale: string,
  year: number | null,
): string {
  const month = calendarMonthName(parts.month, locale, "short");
  const base =
    dayLocale(locale) === "en"
      ? `${weekdayLabel} ${month} ${parts.day}`
      : `${weekdayLabel} ${parts.day} ${month}`;
  return year !== null && parts.year !== year ? `${base} ${parts.year}` : base;
}

/**
 * Civil day with its weekday, "sáb 12 dic". The year shows only when it is not
 * `currentYear`. Never shifts the day by a time zone.
 */
export function formatDayShort(
  value: string | null | undefined,
  locale: string,
  currentYear: number | null = null,
): string | null {
  const parts = dayParts(value);
  if (!parts) return null;
  return dayText(WEEKDAYS_SHORT[dayLocale(locale)][parts.weekday], parts, locale, currentYear);
}

/** Same with the weekday spelled out, "domingo 20 dic". */
export function formatDayLong(
  value: string | null | undefined,
  locale: string,
  currentYear: number | null = null,
): string | null {
  const parts = dayParts(value);
  if (!parts) return null;
  return dayText(WEEKDAYS_LONG[dayLocale(locale)][parts.weekday], parts, locale, currentYear);
}

/** "20 dic" (and the year when it is not `currentYear`), no weekday. */
export function formatDayMonth(
  value: string | null | undefined,
  locale: string,
  currentYear: number | null = null,
): string | null {
  const parts = parseIsoDateParts(value);
  if (!parts) return null;
  const month = calendarMonthName(parts.month, locale, "short");
  const base = dayLocale(locale) === "en" ? `${month} ${parts.day}` : `${parts.day} ${month}`;
  return currentYear !== null && parts.year !== currentYear ? `${base} ${parts.year}` : base;
}
