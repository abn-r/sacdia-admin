import { SACDIA_DISPLAY_TIMEZONE, localeToBcp47 } from "@/lib/format-locale";

const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: SACDIA_DISPLAY_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Calendar day (`YYYY-MM-DD`) of an instant in the display zone. */
export function displayDay(date: Date): string {
  return dayFormat.format(date);
}

function dayNumber(day: string): number {
  return Math.round(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
}

/** Whole days from `now` to `date` in the display zone: -1 yesterday, 0 today, 1 tomorrow. */
export function dayDistance(date: Date, now: Date): number {
  return dayNumber(displayDay(date)) - dayNumber(displayDay(now));
}

/** `HH:MM` (24 h) in the display zone. */
export function formatClock(date: Date, locale: string): string {
  return new Intl.DateTimeFormat(localeToBcp47(locale), {
    timeZone: SACDIA_DISPLAY_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

/**
 * «hoy 10:31», «ayer 21:20», «mañana 02:00», «15 dic 18:20» (with the year when
 * it is not this one), always in the display zone. The words for today, yesterday
 * and tomorrow and the month abbreviation come from Intl for the locale.
 * Returns "—" for a missing or unreadable date.
 */
export function formatWhen(
  iso: string | null | undefined,
  locale: string,
  now: Date,
  { time = true }: { time?: boolean } = {},
): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const bcp47 = localeToBcp47(locale);
  const distance = dayDistance(date, now);
  let day: string;
  if (Math.abs(distance) <= 1) {
    day = new Intl.RelativeTimeFormat(bcp47, { numeric: "auto" }).format(distance, "day");
  } else {
    const sameYear = displayDay(date).slice(0, 4) === displayDay(now).slice(0, 4);
    day = new Intl.DateTimeFormat(bcp47, {
      timeZone: SACDIA_DISPLAY_TIMEZONE,
      day: "numeric",
      month: "short",
      ...(sameYear ? {} : { year: "numeric" }),
    }).format(date);
  }
  return time ? `${day} ${formatClock(date, locale)}` : day;
}

export function capitalizeFirst(text: string): string {
  return text.charAt(0).toLocaleUpperCase() + text.slice(1);
}

/** «en 2 h», «hace 15 min», «dentro de 3 días» from `now`, in whole minutes, hours or days. */
export function formatRelative(iso: string | null | undefined, locale: string, now: Date): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const minutes = Math.round((date.getTime() - now.getTime()) / 60_000);
  const abs = Math.abs(minutes);
  const rtf = new Intl.RelativeTimeFormat(localeToBcp47(locale), { numeric: "auto" });
  if (abs < 60) return rtf.format(minutes, "minute");
  if (abs < 1440) return rtf.format(Math.round(minutes / 60), "hour");
  return rtf.format(Math.round(minutes / 1440), "day");
}
