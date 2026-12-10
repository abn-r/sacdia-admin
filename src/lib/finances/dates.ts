import { useMemo } from "react";
import { useLocale } from "next-intl";
import {
  SACDIA_DISPLAY_TIMEZONE,
  calendarMonthName,
  formatCalendarDate,
  formatDateTime,
  parseIsoDateParts,
} from "@/lib/format-locale";

export type FinanceDates = {
  /** "14 nov": a calendar date without the year (rows of the ledger). */
  dayMonth: (value: string | null | undefined) => string;
  /** "14 nov 2026": a calendar date. Closing instants are read as UTC dates, like the backend stores them. */
  day: (value: string | null | undefined) => string;
  /** "5 dic 2026, 16:20": an instant, in the display zone. */
  timestamp: (value: string | null | undefined) => string;
  /** "noviembre 2026" for a month of a year. */
  monthYear: (year: number, month: number) => string;
  /** "noviembre" (lowercase, as it reads inside a sentence). */
  monthName: (month: number) => string;
};

export function useFinanceDates(): FinanceDates {
  const locale = useLocale();
  return useMemo(
    () => ({
      dayMonth: (value) => {
        const parts = parseIsoDateParts(value);
        return parts ? `${parts.day} ${calendarMonthName(parts.month, locale, "short")}` : "—";
      },
      day: (value) => formatCalendarDate(value, locale, "short"),
      timestamp: (value) => {
        if (!value) return "—";
        return formatDateTime(value, locale, {
          day: "numeric",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          hourCycle: "h23",
          timeZone: SACDIA_DISPLAY_TIMEZONE,
        });
      },
      monthYear: (year, month) => `${calendarMonthName(month, locale, "long")} ${year}`,
      monthName: (month) => calendarMonthName(month, locale, "long"),
    }),
    [locale],
  );
}
